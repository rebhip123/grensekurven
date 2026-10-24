import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Plus, Minus, Trash2, ShoppingBasket, Scale } from "lucide-react";
import {
  priceInfo,
  comparePair,
  formatKr,
  packageText,
  toBaseUnit,
  packagesNeeded,
  PRICE_TYPE_LABELS,
} from "@/lib/pricing";
import useStorePrefs from "@/lib/useStorePrefs";
import StorePicker from "@/components/StorePicker";

const UNIT_OPTIONS = ["kg", "g", "l", "ml", "stk"];

export default function ShoppingList() {
  const [lists, setLists] = useState([]);
  const [list, setList] = useState(null);
  const [items, setItems] = useState([]);
  const [productsById, setProductsById] = useState({});
  const [obsByProduct, setObsByProduct] = useState({});
  const [matchByProduct, setMatchByProduct] = useState({});
  const [rate, setRate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const { prefs, stores, setStore } = useStorePrefs();

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        const listItems = (await base44.entities.ShoppingLists.filter({ created_by_id: me.id }, { limit: 20 })).items || [];
        setLists(listItems);
        const current = listItems[0] || null;
        setList(current);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!list) {
      setItems([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const its = (await base44.entities.ShoppingListItems.filter({ list_id: list.id }, { limit: 200 })).items || [];
      const ids = its.map((i) => i.product_id);
      const prods = ids.length ? (await base44.entities.Products.filter({ id: { $in: ids } }, { limit: 200 })).items || [] : [];
      const allIds = prods.map((p) => p.id);
      const matches = allIds.length
        ? (await base44.entities.ProductMatches.filter(
            { $or: [{ no_product_id: { $in: allIds } }, { se_product_id: { $in: allIds } }], status: "approved" },
            { limit: 100 }
          )).items || []
        : [];
      const relatedIds = [
        ...new Set(
          matches
            .map((m) => (allIds.includes(m.no_product_id) ? m.se_product_id : m.no_product_id))
            .filter(Boolean)
        ),
      ];
      const related = relatedIds.length
        ? (await base44.entities.Products.filter({ id: { $in: relatedIds } }, { limit: 100 })).items || []
        : [];
      const allProductIds = [...allIds, ...relatedIds];
      const obs = allProductIds.length
        ? (await base44.entities.PriceObservations.filter({ product_id: { $in: allProductIds }, is_current: true }, { limit: 400 })).items || []
        : [];
      if (cancelled) return;
      const grouped = {};
      for (const o of obs) (grouped[o.product_id] ||= []).push(o);
      const matchByProduct = {};
      for (const m of matches) {
        matchByProduct[m.no_product_id] = m;
        matchByProduct[m.se_product_id] = m;
      }
      setItems(its);
      setProductsById(Object.fromEntries([...prods, ...related].map((p) => [p.id, p])));
      setObsByProduct(grouped);
      setMatchByProduct(matchByProduct);
    })();
    return () => {
      cancelled = true;
    };
  }, [list]);

  useEffect(() => {
    base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 }).then((r) => setRate(r.items?.[0] || null)).catch(() => {});
  }, []);

  const createList = async () => {
    const created = await base44.entities.ShoppingLists.create({ name: "Min handleliste", destination_country: "SE" });
    setLists((prev) => [created, ...prev]);
    setList(created);
  };

  const updateItem = async (id, patch) => {
    await base44.entities.ShoppingListItems.update(id, patch);
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };

  const updateQty = (item, delta) => {
    const next = Math.max(1, Math.min(99, item.quantity + delta));
    updateItem(item.id, { quantity: next });
  };

  const setMode = (item, mode) => {
    const product = productsById[item.product_id];
    if (mode === "amount") {
      updateItem(item.id, {
        desired_quantity: item.desired_quantity ?? item.quantity,
        desired_unit: product?.unit || "stk",
      });
    } else {
      updateItem(item.id, { desired_quantity: null, desired_unit: null });
    }
  };

  const commitAmount = (item) => {
    const raw = drafts[item.id];
    if (raw == null) return;
    const v = parseFloat(String(raw).replace(",", "."));
    if (!isFinite(v) || v <= 0) return;
    setDrafts((prev) => ({ ...prev, [item.id]: undefined }));
    updateItem(item.id, { desired_quantity: v });
  };

  const removeItem = async (item) => {
    await base44.entities.ShoppingListItems.delete(item.id);
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  };

  if (loading) {
    return <div className="px-4 pt-10 text-center text-xs text-slate-400">Laster…</div>;
  }

  if (!list) {
    return (
      <div className="px-4 pt-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Handleliste</h1>
        <div className="mt-8 rounded-3xl border border-[#E5E0D5] bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1EEE6]">
            <ShoppingBasket className="text-[#165D39]" size={26} />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-900">Ingen handleliste ennå</p>
          <p className="mt-1 text-xs text-slate-500">Lag en liste og legg til varer for å se besparelsen i Sverige.</p>
          <button
            onClick={createList}
            className="mt-5 rounded-full bg-[#165D39] px-5 py-3 text-xs font-bold text-white transition-opacity hover:opacity-90"
          >
            Opprett handleliste
          </button>
        </div>
      </div>
    );
  }

  const rows = items.map((item) => {
    const product = productsById[item.product_id];
    const obs = obsByProduct[item.product_id] || [];
    const match = matchByProduct[item.product_id];
    const paired = match
      ? productsById[match.no_product_id === item.product_id ? match.se_product_id : match.no_product_id]
      : null;
    const noProduct = product?.country === "NO" ? product : paired;
    const seProduct = product?.country === "SE" ? product : paired;
    const mode = item.desired_quantity != null && item.desired_unit ? "amount" : "packages";
    let desiredBase = null;
    if (mode === "amount") {
      desiredBase = toBaseUnit(item.desired_quantity, item.desired_unit);
    } else {
      desiredBase = toBaseUnit((item.quantity || 1) * (product?.quantity ?? 1), product?.unit);
    }
    const packagesFor = (p) =>
      !p ? null : p.id === item.product_id && mode === "packages" ? item.quantity : packagesNeeded(desiredBase, p);
    const noPackages = packagesFor(noProduct);
    const sePackages = packagesFor(seProduct);
    const noInfo = noProduct
      ? priceInfo(obsByProduct[noProduct.id] || [], "NO", { storeId: prefs.no, packages: noPackages ?? 1, rate: rate?.rate })
      : null;
    const seInfo = seProduct
      ? priceInfo(obsByProduct[seProduct.id] || [], "SE", { storeId: prefs.se, packages: sePackages ?? 1, rate: rate?.rate })
      : null;
    const cmp = comparePair(noInfo, seInfo, {
      rate: rate?.rate,
      noSize: noProduct ? { qty: noProduct.quantity ?? 1, unit: noProduct.unit } : null,
      seSize: seProduct ? { qty: seProduct.quantity ?? 1, unit: seProduct.unit } : null,
    });
    const noCost = noInfo?.nok != null && noPackages != null ? noInfo.nok * noPackages : null;
    const seCost = seInfo?.nok != null && sePackages != null ? seInfo.nok * sePackages : null;
    return { item, product, noProduct, seProduct, noPackages, sePackages, noInfo, seInfo, cmp, noCost, seCost, mode };
  });

  const okRows = rows.filter((r) => r.cmp.status === "ok" && r.noCost != null && r.seCost != null);
  const demoRows = rows.filter((r) => r.cmp.status === "demo" && r.noCost != null && r.seCost != null);
  const staleRows = rows.filter((r) => r.cmp.status === "stale");
  const noTotal = okRows.reduce((s, r) => s + r.noCost, 0);
  const seTotal = okRows.reduce((s, r) => s + r.seCost, 0);
  const savingTotal = noTotal - seTotal;
  const savingPct = noTotal > 0 ? Math.round((1 - seTotal / noTotal) * 100) : null;
  const demoNoTotal = demoRows.reduce((s, r) => s + r.noCost, 0);
  const demoSeTotal = demoRows.reduce((s, r) => s + r.seCost, 0);
  const demoPct = demoNoTotal > 0 ? Math.round((1 - demoSeTotal / demoNoTotal) * 100) : null;
  const noStoreName = stores.no.find((s) => s.id === prefs.no)?.name || null;
  const seStoreName = stores.se.find((s) => s.id === prefs.se)?.name || null;

  const sparText = (r) => {
    if (r.cmp.status === "ok" && r.noCost != null && r.seCost != null && r.noCost - r.seCost > 0)
      return formatKr(r.noCost - r.seCost);
    if (r.cmp.status === "demo") return "Eksempel";
    if (r.cmp.status === "stale") return "Gammel";
    return "–";
  };

  return (
    <div className="px-4 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Handleliste</h1>
        <Link to="/sok" className="flex items-center gap-1 rounded-full bg-[#165D39] px-3.5 py-2 text-[11px] font-bold text-white">
          <Plus size={13} /> Legg til varer
        </Link>
      </div>

      <StorePicker stores={stores} prefs={prefs} onChange={setStore} />

      {/* Totalsum */}
      {okRows.length > 0 ? (
        <div className="mt-4 rounded-3xl bg-[#165D39] p-5 text-white">
          <p className="text-sm font-bold">Estimert besparelse i Sverige</p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-white/80">
              <span>Samme handleliste i Norge</span>
              <span className="font-bold text-white">{formatKr(noTotal)}</span>
            </div>
            <div className="flex justify-between text-white/80">
              <span>I Sverige (omregnet til NOK)</span>
              <span className="font-bold text-white">{formatKr(seTotal)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-white/20 pt-2 text-sm">
              <span className="font-bold">Du sparer</span>
              <span className="font-bold">
                {formatKr(savingTotal)}{savingPct != null ? ` (${savingPct} %)` : ""}
              </span>
            </div>
          </div>
          <p className="mt-3 text-[10px] text-white/60">
            Beregnet på {okRows.length} av {rows.length} varer
            {prefs.no || prefs.se
              ? ` ved ${noStoreName || "alle butikker"} / ${seStoreName || "alle butikker"}`
              : " (laveste pris på tvers av butikker)"}
            .{rate ? ` Kurs ${rate.rate} (${rate.rate_date}), Norges Bank.` : ""}
          </p>
        </div>
      ) : demoRows.length > 0 ? (
        <div className="mt-4 rounded-3xl bg-amber-100 p-5 text-amber-900">
          <p className="text-sm font-bold">Eksempelberegning – ikke ekte besparelse</p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-amber-800/80">
              <span>Samme handleliste i Norge (eksempel)</span>
              <span className="font-bold text-amber-900">{formatKr(demoNoTotal)}</span>
            </div>
            <div className="flex justify-between text-amber-800/80">
              <span>I Sverige (omregnet til NOK, eksempel)</span>
              <span className="font-bold text-amber-900">{formatKr(demoSeTotal)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-amber-900/20 pt-2 text-sm">
              <span className="font-bold">Forskjell i eksempelet</span>
              <span className="font-bold">
                {formatKr(demoNoTotal - demoSeTotal)}{demoPct != null ? ` (${demoPct} %)` : ""}
              </span>
            </div>
          </div>
          <p className="mt-3 text-[10px] text-amber-800/80">
            Minst én av prisene er eksempeldata, ikke ekte butikkpriser.
          </p>
        </div>
      ) : (
        <div className="mt-4 rounded-3xl bg-[#165D39] p-5 text-white">
          <p className="text-sm font-bold">Ingen besparelse å vise ennå</p>
          <p className="mt-1 text-xs text-white/70">
            Besparelse vises når prisene er dokumenterte, ekte og oppdaterte i begge land.
          </p>
        </div>
      )}

      {demoRows.length > 0 && okRows.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-100/80 px-4 py-3">
          <ShoppingBasket size={14} className="mt-0.5 shrink-0 text-amber-700" />
          <p className="text-[11px] text-amber-800">
            {demoRows.length} av {rows.length} varer er eksempelberegning og inngår ikke i totalsummen.
          </p>
        </div>
      )}

      {staleRows.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F1EEE6] px-4 py-3">
          <Scale size={14} className="mt-0.5 shrink-0 text-slate-500" />
          <p className="text-[11px] text-slate-600">
            {staleRows.length} vare{staleRows.length === 1 ? "" : "r"} har priser eldre enn 7 dager eller uten gyldig
            dato, og inngår ikke i en oppdatert besparelse.
          </p>
        </div>
      )}

      {/* Varer */}
      <div className="mt-5 space-y-3">
        {rows.map((r) => {
          const { item, product } = r;
          return (
            <div key={item.id} className="rounded-2xl border border-[#E5E0D5] bg-white p-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{product?.name || "Ukjent vare"}</p>
                  <p className="text-xs text-slate-500">{packageText(product) || ""}</p>
                </div>
                <button onClick={() => removeItem(item)} className="text-slate-300 transition-colors hover:text-red-500" aria-label="Fjern">
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="flex rounded-full border border-[#E5E0D5] p-0.5 text-[10px] font-bold">
                    <button
                      onClick={() => setMode(item, "packages")}
                      className={
                        r.mode === "packages"
                          ? "rounded-full bg-[#F1EEE6] px-3 py-1.5 text-slate-900"
                          : "px-3 py-1.5 text-slate-400"
                      }
                    >
                      Pakker
                    </button>
                    <button
                      onClick={() => setMode(item, "amount")}
                      className={
                        r.mode === "amount"
                          ? "rounded-full bg-[#F1EEE6] px-3 py-1.5 text-slate-900"
                          : "px-3 py-1.5 text-slate-400"
                      }
                    >
                      Mengde
                    </button>
                  </div>
                  {r.mode === "packages" ? (
                    <div className="mt-2 flex items-center gap-3 rounded-full border border-[#E5E0D5] px-3 py-1.5">
                      <button onClick={() => updateQty(item, -1)} className="text-slate-600" aria-label="Færre">
                        <Minus size={14} />
                      </button>
                      <span className="min-w-6 text-center text-sm font-bold text-slate-900">{item.quantity}</span>
                      <button onClick={() => updateQty(item, 1)} className="text-slate-600" aria-label="Flere">
                        <Plus size={14} />
                      </button>
                      <span className="text-[10px] text-slate-400">pakker</span>
                    </div>
                  ) : (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={drafts[item.id] ?? (item.desired_quantity ?? "")}
                        onChange={(e) => setDrafts((p) => ({ ...p, [item.id]: e.target.value }))}
                        onBlur={() => commitAmount(item)}
                        className="w-20 rounded-xl border border-[#E5E0D5] px-3 py-1.5 text-sm font-bold text-slate-900 outline-none"
                        aria-label="Ønsket mengde"
                      />
                      <select
                        value={item.desired_unit || "stk"}
                        onChange={(e) => updateItem(item.id, { desired_unit: e.target.value })}
                        className="rounded-xl border border-[#E5E0D5] px-2 py-1.5 text-xs font-semibold text-slate-900 outline-none"
                        aria-label="Enhet"
                      >
                        {UNIT_OPTIONS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {r.noPackages != null && r.sePackages != null && r.noPackages !== r.sePackages && (
                    <p className="mt-1.5 text-[10px] text-slate-400">
                      Hele pakker: Norge {r.noPackages} · Sverige {r.sePackages}
                    </p>
                  )}
                </div>
                <div className="flex gap-5 text-right">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Norge</p>
                    <p className="text-xs font-bold text-slate-900">{r.noCost != null ? formatKr(r.noCost) : "–"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Sverige</p>
                    <p className="text-xs font-bold text-slate-900">{r.seCost != null ? formatKr(r.seCost) : "–"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Spar</p>
                    <p className="text-xs font-bold text-[#165D39]">{sparText(r)}</p>
                  </div>
                </div>
              </div>

              {(r.noInfo?.member || r.seInfo?.member) && (
                <p className="mt-2 text-[10px] text-slate-400">
                  Medlemspris finnes for denne varen ({PRICE_TYPE_LABELS.member.toLowerCase()}) og inngår ikke i
                  totalsummen.
                </p>
              )}
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#D8D2C4] bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">Listen er tom</p>
            <p className="mt-1 text-xs text-slate-500">Søk etter varer og legg dem til.</p>
          </div>
        )}
      </div>
    </div>
  );
}