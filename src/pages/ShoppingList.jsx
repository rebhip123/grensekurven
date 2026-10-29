import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Plus, Minus, Trash2, ShoppingBasket, Scale } from "lucide-react";
import { createWriteQueue } from "@/lib/saveQueue";
import { mergeReloadedItems } from "@/lib/itemsReload";
import { claimOnce, releaseOnce } from "@/lib/uiGuards";
import {
  formatKr,
  formatUnitPrice,
  packageText,
  PRICE_TYPE_LABELS,
  offerConditions,
  rateStatusLine,
} from "@/lib/pricing";

import { buildShoppingRows, savingTotals } from "@/lib/shopping";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import GuidedNote from "@/components/shopping/GuidedNote";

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
  const [message, setMessage] = useState(null);
  const [savingIds, setSavingIds] = useState({});
  const [creating, setCreating] = useState(false);
  // Sannheten for raske trykk: raden oppdateres lokalt med en gang, og skrives
  // gjennom en kø som garanterer at siste antall vinner – også når svar kommer
  // tilbake i en annen rekkefølge enn de ble sendt.
  const itemsRef = useRef([]);
  const listRef = useRef(null);
  const submitting = useRef(false);
  // En gjeninnlasting er bare sann på hentetidspunktet: rader som er endret
  // etterpå beholder den lokale mengden, og det eldste svaret forkastes.
  const localSeq = useRef(0);
  const localVersions = useRef({});
  const reloadToken = useRef(0);
  // Priser og valutakurs vurderes på nytt når fanen blir aktiv igjen. Radene
  // regnes fra råvarene som allerede ligger i minnet, så dette gir bare en ny
  // rendring: mengder, ulagrede inndata og rader i skrivekøen beholdes.
  useTabActiveTick();

  const setLoadedItems = (next) => {
    itemsRef.current = next;
    setItems(next);
  };

  const applyLocal = (id, patch) => {
    localSeq.current += 1;
    localVersions.current[id] = localSeq.current;
    itemsRef.current = itemsRef.current.map((row) =>
      row.id === id ? { ...row, ...patch } : row,
    );
    setItems(itemsRef.current);
  };

  const clearSaving = (id) =>
    setSavingIds((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });

  const reloadItems = async () => {
    const current = listRef.current;
    if (!current) return;
    const token = ++reloadToken.current;
    const startedAt = localSeq.current;
    const rows =
      (
        await base44.entities.ShoppingListItems.filter(
          { list_id: current.id },
          { limit: 200 },
        )
      ).items || [];
    // En nyere gjeninnlasting har allerede tatt over svaret.
    if (token !== reloadToken.current) return;
    setLoadedItems(
      mergeReloadedItems(rows, itemsRef.current, {
        startedAt,
        versionOf: (id) => localVersions.current[id] || 0,
        busy: (id) =>
          Boolean(writes.current?.saving(id) || writes.current?.pending(id)),
      }),
    );
  };

  const writes = useRef(null);
  if (!writes.current) {
    writes.current = createWriteQueue({
      save: (id, patch) => base44.entities.ShoppingListItems.update(id, patch),
      onStatus: (id, status, detail) => {
        if (status === "saving")
          setSavingIds((prev) => ({ ...prev, [id]: true }));
        if (status === "saved" && !detail?.more) clearSaving(id);
        if (status === "idle") clearSaving(id);
        if (status === "error") {
          clearSaving(id);
          setMessage(
            "Endringen ble ikke lagret. Antallet er hentet på nytt fra listen.",
          );
          reloadItems().catch(() => {});
        }
      },
    });
  }

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        const listItems =
          (
            await base44.entities.ShoppingLists.filter(
              { created_by_id: me.id },
              { limit: 20 },
            )
          ).items || [];
        setLists(listItems);
        const current = listItems[0] || null;
        listRef.current = current;
        setList(current);
      } catch {
        setMessage(
          "Kunne ikke laste handlelisten. Last siden på nytt for å prøve igjen.",
        );
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!list) {
      setLoadedItems([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const its =
        (
          await base44.entities.ShoppingListItems.filter(
            { list_id: list.id },
            { limit: 200 },
          )
        ).items || [];
      const ids = its.map((i) => i.product_id);
      const prods = ids.length
        ? (
            await base44.entities.Products.filter(
              { id: { $in: ids } },
              { limit: 200 },
            )
          ).items || []
        : [];
      const allIds = prods.map((p) => p.id);
      const matches = allIds.length
        ? (
            await base44.entities.ProductMatches.filter(
              {
                $or: [
                  { no_product_id: { $in: allIds } },
                  { se_product_id: { $in: allIds } },
                ],
                status: "approved",
              },
              { limit: 100 },
            )
          ).items || []
        : [];
      const relatedIds = [
        ...new Set(
          matches
            .map((m) =>
              allIds.includes(m.no_product_id)
                ? m.se_product_id
                : m.no_product_id,
            )
            .filter(Boolean),
        ),
      ];
      const related = relatedIds.length
        ? (
            await base44.entities.Products.filter(
              { id: { $in: relatedIds } },
              { limit: 100 },
            )
          ).items || []
        : [];
      const allProductIds = [...allIds, ...relatedIds];
      const obs = allProductIds.length
        ? (
            await base44.entities.PriceObservations.filter(
              { product_id: { $in: allProductIds }, is_current: true },
              { limit: 400 },
            )
          ).items || []
        : [];
      if (cancelled) return;
      const grouped = {};
      for (const o of obs) (grouped[o.product_id] ||= []).push(o);
      const matchByProduct = {};
      for (const m of matches) {
        matchByProduct[m.no_product_id] = m;
        matchByProduct[m.se_product_id] = m;
      }
      setLoadedItems(its);
      setProductsById(
        Object.fromEntries([...prods, ...related].map((p) => [p.id, p])),
      );
      setObsByProduct(grouped);
      setMatchByProduct(matchByProduct);
    })().catch(() => {
      if (!cancelled)
        setMessage(
          "Kunne ikke laste varene i listen. Last siden på nytt for å prøve igjen.",
        );
    });
    return () => {
      cancelled = true;
    };
  }, [list]);

  useEffect(() => {
    base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 })
      .then((r) => setRate(r.items?.[0] || null))
      .catch(() => {});
  }, []);

  const createList = async () => {
    // Et dobbeltklikk skal aldri gi to lister.
    if (!claimOnce(submitting)) return;
    setCreating(true);
    try {
      const created = await base44.entities.ShoppingLists.create({
        name: "Min handleliste",
        destination_country: "SE",
      });
      setLists((prev) => [created, ...prev]);
      listRef.current = created;
      setList(created);
    } catch {
      setMessage("Kunne ikke opprette listen. Prøv igjen.");
    } finally {
      releaseOnce(submitting);
      setCreating(false);
    }
  };

  // Skjermen oppdateres med en gang, skrivingen går gjennom køen. Da teller
  // hvert aksepterte trykk, og den nyeste verdien er den som lagres.
  const updateItem = (id, patch) => {
    applyLocal(id, patch);
    setMessage(null);
    writes.current.queue(id, patch);
  };

  const updateQty = (item, delta) => {
    const current = itemsRef.current.find((row) => row.id === item.id) || item;
    const next = Math.max(1, Math.min(99, (current.quantity || 1) + delta));
    if (next === (current.quantity || 1)) return;
    updateItem(item.id, { quantity: next });
  };

  const setMode = (item, mode) => {
    const product = productsById[item.product_id];
    if (mode === "amount") {
      updateItem(item.id, {
        desired_quantity:
          item.desired_quantity ??
          (item.quantity || 1) * (product?.quantity || 1),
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
    try {
      await base44.entities.ShoppingListItems.delete(item.id);
      setLoadedItems(itemsRef.current.filter((i) => i.id !== item.id));
    } catch {
      setMessage("Varen ble ikke fjernet. Prøv igjen.");
    }
  };

  if (loading) {
    return (
      <div className="px-4 pt-10 text-center text-xs text-slate-400">
        Laster…
      </div>
    );
  }

  if (!list) {
    return (
      <div className="px-4 pt-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Handleliste
        </h1>
        {message && (
          <p role="alert" className="mt-3 text-xs text-amber-800">
            {message}
          </p>
        )}
        <div className="mt-8 rounded-3xl border border-[#E5E0D5] bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1EEE6]">
            <ShoppingBasket className="text-[#165D39]" size={26} />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-900">
            Ingen handleliste ennå
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Lag en liste og legg til varer for å se besparelsen i Sverige.
          </p>
          <button
            onClick={createList}
            disabled={creating}
            className="mt-5 rounded-full bg-[#165D39] px-5 py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {creating ? "Oppretter …" : "Opprett handleliste"}
          </button>
        </div>
      </div>
    );
  }

  const rows = buildShoppingRows(
    items,
    productsById,
    obsByProduct,
    matchByProduct,
    rate,
  );
  const pricedSwedishRows = rows.filter(
    (row) => row.seCost != null && !row.seInfo?.demo,
  );
  const swedishBudget = pricedSwedishRows.reduce(
    (total, row) => total + row.seCost,
    0,
  );

  // Vanlig besparelsessum: kun par der begge priser er nylig kontrollert, og
  // alltid for brukerens valgte mengde (noReferenceCost/seReferenceCost) – ikke
  // for norske hele pakker.
  const comparable = (r) =>
    r.noReferenceCost != null && r.seReferenceCost != null;
  const okRows = rows.filter((r) => r.cmp.status === "ok" && comparable(r));
  const guidedRows = rows.filter(
    (r) => r.cmp.status === "guided" && comparable(r),
  );
  const demoRows = rows.filter(
    (r) => r.cmp.status === "demo" && comparable(r),
  );
  const approxRows = okRows.filter((r) => r.cmp.approx);
  // Samme summering som forsiden bruker, slik at de to aldri kan vise ulike tall.
  const okTotals = savingTotals(rows);
  const noTotal = okTotals.noTotal;
  const seTotal = okTotals.seTotal;
  const savingTotal = okTotals.saving ?? 0;
  const savingPct =
    okTotals.savingPct != null ? Math.abs(okTotals.savingPct) : null;
  const demoNoTotal = demoRows.reduce((s, r) => s + r.noReferenceCost, 0);
  const demoSeTotal = demoRows.reduce((s, r) => s + r.seReferenceCost, 0);
  const demoPct =
    demoNoTotal > 0 ? Math.round((1 - demoSeTotal / demoNoTotal) * 100) : null;
  const sparText = (r) => {
    if (
      (r.cmp.status === "ok" || r.cmp.status === "guided") &&
      r.savingSame != null &&
      r.savingSame > 0
    ) {
      const amount = (r.cmp.approx ? "Ca. " : "") + formatKr(r.savingSame);
      return r.cmp.status === "guided" ? `${amount} · veiledende` : amount;
    }
    if (r.cmp.status === "demo") return "Eksempel";
    return "–";
  };

  return (
    <div className="px-4 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Handleliste
        </h1>
        <Link
          to="/sok"
          className="flex items-center gap-1 rounded-full bg-[#165D39] px-3.5 py-2 text-[11px] font-bold text-white"
        >
          <Plus size={13} /> Legg til varer
        </Link>
      </div>

      {pricedSwedishRows.length > 0 && (
        <div className="mt-4 rounded-3xl border border-[#D5DFC4] bg-[#EAF0DC] p-5">
          <p className="text-sm font-bold text-[#17482E]">
            Svensk handleliste · prisoverslag
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#17482E]">
            {formatKr(swedishBudget)}{" "}
            <span className="text-xs font-medium">NOK</span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#45614C]">
            Pris finnes for {pricedSwedishRows.length} av {rows.length} varer.{" "}
            {pricedSwedishRows.length < rows.length
              ? "Varer uten pris er ikke med i summen. "
              : ""}
            Prisene kan gjelde flere butikker. Pant, medlemspriser og
            reisekostnader er ikke inkludert.
          </p>
        </div>
      )}
      {/* Totalsum */}
      {message && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800"
        >
          {message}
        </p>
      )}
      {okRows.length > 0 ? (
        <div className="mt-4 rounded-3xl bg-[#165D39] p-5 text-white">
          <p className="text-sm font-bold">Estimert besparelse i Sverige</p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-white/80">
              <span>Norsk referanse for valgt mengde</span>
              <span className="font-bold text-white">{formatKr(noTotal)}</span>
            </div>
            <div className="flex justify-between text-white/80">
              <span>I Sverige for samme mengde (omregnet til NOK)</span>
              <span className="font-bold text-white">{formatKr(seTotal)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-white/20 pt-2 text-sm">
              <span className="font-bold">
                {savingTotal >= 0
                  ? "Ca. lavere i Sverige"
                  : "Ca. høyere i Sverige"}
              </span>
              <span className="font-bold">
                {formatKr(Math.abs(savingTotal))}
                {savingPct != null ? ` (${Math.abs(savingPct)} %)` : ""}
              </span>
            </div>
          </div>
          <p className="mt-3 text-[10px] text-white/60">
            Beregnet på {okRows.length} av {rows.length} varer der begge priser
            er kontrollert siste 7 dager og valutakursen er gyldig. Veiledende
            priser, veiledende valutakurs, utdaterte og ikke bekreftede priser
            inngår ikke i summen. Besparelsen gjelder mengden du har valgt; hele
            pakker i begge land kan gi mer innhold, og det står ved hver vare.
            {approxRows.length > 0
              ? ` Summen er veiledende og gjelder de oppgitte butikkene og vilkårene.`
              : ""}
            {` ${rateStatusLine(rate)}`}
          </p>
        </div>
      ) : demoRows.length > 0 ? (
        <div className="mt-4 rounded-3xl bg-amber-100 p-5 text-amber-900">
          <p className="text-sm font-bold">
            Eksempelberegning – ikke ekte besparelse
          </p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-amber-800/80">
              <span>Norsk referanse for valgt mengde (eksempel)</span>
              <span className="font-bold text-amber-900">
                {formatKr(demoNoTotal)}
              </span>
            </div>
            <div className="flex justify-between text-amber-800/80">
              <span>I Sverige for samme mengde (eksempel)</span>
              <span className="font-bold text-amber-900">
                {formatKr(demoSeTotal)}
              </span>
            </div>
            <div className="mt-2 flex justify-between border-t border-amber-900/20 pt-2 text-sm">
              <span className="font-bold">Forskjell i eksempelet</span>
              <span className="font-bold">
                {formatKr(demoNoTotal - demoSeTotal)}
                {demoPct != null ? ` (${demoPct} %)` : ""}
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
            Besparelse vises når prisene er dokumenterte, ekte og oppdaterte i
            begge land.
          </p>
        </div>
      )}

      {demoRows.length > 0 && okRows.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-100/80 px-4 py-3">
          <ShoppingBasket
            size={14}
            className="mt-0.5 shrink-0 text-amber-700"
          />
          <p className="text-[11px] text-amber-800">
            {demoRows.length} av {rows.length} varer er eksempelberegning og
            inngår ikke i totalsummen.
          </p>
        </div>
      )}

      <GuidedNote guidedRows={guidedRows} totalRows={rows.length} />

      {approxRows.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F1EEE6] px-4 py-3">
          <Scale size={14} className="mt-0.5 shrink-0 text-slate-500" />
          <p className="text-[11px] text-slate-600">
            Sammenligningen gjelder {okRows.length} av {rows.length} varer.
            Egenregistrerte norske priser gjelder bare din liste. Valutakurs,
            pakningsstørrelser og butikkvalg påvirker prisoverslaget.
          </p>
        </div>
      )}

      {/* Varer */}
      <div className="mt-5 space-y-3">
        {rows.map((r) => {
          const { item, product } = r;
          return (
            <div
              key={item.id}
              className="rounded-2xl border border-[#E5E0D5] bg-white p-4"
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {product?.name || "Ukjent vare"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {packageText(product) || ""}
                  </p>
                  {(r.seInfo?.obs || r.seInfo?.preview) && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      🇸🇪 {(r.seInfo.obs || r.seInfo.preview).store_name}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => removeItem(item)}
                  className="text-slate-300 transition-colors hover:text-red-500"
                  aria-label="Fjern"
                >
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
                      <button
                        onClick={() => updateQty(item, -1)}
                        className="text-slate-600"
                        aria-label="Færre"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="min-w-6 text-center text-sm font-bold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQty(item, 1)}
                        className="text-slate-600"
                        aria-label="Flere"
                      >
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
                        value={drafts[item.id] ?? item.desired_quantity ?? ""}
                        onChange={(e) =>
                          setDrafts((p) => ({
                            ...p,
                            [item.id]: e.target.value,
                          }))
                        }
                        onBlur={() => commitAmount(item)}
                        className="w-20 rounded-xl border border-[#E5E0D5] px-3 py-1.5 text-sm font-bold text-slate-900 outline-none"
                        aria-label="Ønsket mengde"
                      />
                      <select
                        value={item.desired_unit || "stk"}
                        onChange={(e) =>
                          updateItem(item.id, { desired_unit: e.target.value })
                        }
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
                  {r.noPackages != null &&
                    r.sePackages != null &&
                    r.noPackages !== r.sePackages && (
                      <p className="mt-1.5 text-[10px] text-slate-400">
                        Hele pakker: Norge {r.noPackages} · Sverige{" "}
                        {r.sePackages}
                      </p>
                    )}
                  {(r.noExtraNote || r.extraNote) && (
                    <p className="mt-1 text-[10px] text-slate-400">
                      {[r.noExtraNote, r.extraNote].filter(Boolean).join(" ")}
                    </p>
                  )}
                  {savingIds[item.id] && (
                    <p className="mt-1 text-[10px] text-slate-400">Lagrer …</p>
                  )}
                </div>
                <div className="flex gap-5 text-right">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Norge
                    </p>
                    <p className="text-xs font-bold text-slate-900">
                      {r.noCost != null ? formatKr(r.noCost) : "–"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Sverige
                    </p>
                    <p className="text-xs font-bold text-slate-900">
                      {r.seCost != null ? formatKr(r.seCost) : "–"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Spar
                    </p>
                    <p className="text-xs font-bold text-[#165D39]">
                      {sparText(r)}
                    </p>
                  </div>
                </div>
              </div>

              {r.unitPrices?.unit && (
                <p className="mt-2 text-[10px] text-slate-500">
                  Enhetspris: Norge{" "}
                  {formatUnitPrice(r.unitPrices.no, r.unitPrices.unit) || "–"} ·
                  Sverige{" "}
                  {formatUnitPrice(r.unitPrices.se, r.unitPrices.unit, {
                    approximate: true,
                  }) || "–"}
                </p>
              )}
              {r.unitDiff && (
                <p
                  className={`mt-0.5 text-[10px] font-semibold ${
                    r.cmp.status === "ok" ? "text-[#165D39]" : "text-amber-800"
                  }`}
                >
                  {r.unitDiff}
                </p>
              )}
              {(r.noOfferAlt || r.seOfferAlt) && (
                <p className="mt-0.5 text-[10px] leading-snug text-amber-800">
                  {r.noOfferAlt && `🇳🇴 ${r.noOfferAlt}`}
                  {r.noOfferAlt && r.seOfferAlt && " · "}
                  {r.seOfferAlt && `🇸🇪 ${r.seOfferAlt}`}
                </p>
              )}

              {r.product?.country === "SE" &&
                !r.product.is_variant_group &&
                r.product.quantity > 0 && (
                  <div className="mt-3 border-t border-[#F1EEE6] pt-3">
                    <label
                      htmlFor={`own-no-${item.id}`}
                      className="text-[11px] font-medium text-slate-600"
                    >
                      Din norske pris per{" "}
                      {r.product.sold_by_weight ? "kg" : "samme pakke"} (NOK)
                    </label>
                    <input
                      id={`own-no-${item.id}`}
                      inputMode="decimal"
                      value={
                        drafts[`no-${item.id}`] ?? item.personal_no_price ?? ""
                      }
                      placeholder="Valgfritt"
                      onChange={(e) =>
                        setDrafts((previous) => ({
                          ...previous,
                          [`no-${item.id}`]: e.target.value,
                        }))
                      }
                      onBlur={() => {
                        const draft = drafts[`no-${item.id}`];
                        if (draft == null) return;
                        const value = Number(String(draft).replace(",", "."));
                        if (String(draft).trim() === "")
                          updateItem(item.id, {
                            personal_no_price: null,
                            personal_no_price_recorded_at: null,
                          });
                        else if (
                          Number.isFinite(value) &&
                          value > 0 &&
                          value < 100000
                        )
                          updateItem(item.id, {
                            personal_no_price: value,
                            personal_no_price_recorded_at:
                              new Date().toISOString(),
                          });
                        else
                          setMessage(
                            "Oppgi en norsk pris over 0, eller tøm feltet for å fjerne referanseprisen.",
                          );
                      }}
                      className="mt-1 block w-36 rounded-xl border border-[#E5E0D5] px-3 py-2 text-xs outline-none focus:border-[#165D39]"
                    />
                    {r.personal && (
                      <p className="mt-1 text-[10px] text-slate-400">
                        Din referansepris · ikke en kontrollert butikkpris
                      </p>
                    )}
                  </div>
                )}
              {r.seInfo?.preview &&
                offerConditions(r.seInfo.preview).length > 0 && (
                  <p className="mt-2 text-[10px] leading-relaxed text-amber-800">
                    {offerConditions(r.seInfo.preview).join(" · ")}
                    {!r.seInfo.obs
                      ? " · Vilkåret er ikke oppfylt; prisen er ikke med i summen."
                      : ""}
                  </p>
                )}
              {(r.noInfo?.member || r.seInfo?.member) && (
                <p className="mt-2 text-[10px] text-slate-400">
                  Medlemspris finnes for denne varen (
                  {PRICE_TYPE_LABELS.member.toLowerCase()}) og inngår ikke i
                  totalsummen.
                </p>
              )}
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#D8D2C4] bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Listen er tom
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Søk etter varer og legg dem til.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}