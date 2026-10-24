import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Plus, Minus, Trash2, Info, ShoppingBasket } from "lucide-react";
import { bestPrice, effectivePriceNok, formatKr, packageText } from "@/lib/pricing";

export default function ShoppingList() {
  const [lists, setLists] = useState([]);
  const [list, setList] = useState(null);
  const [items, setItems] = useState([]);
  const [productsById, setProductsById] = useState({});
  const [obsByProduct, setObsByProduct] = useState({});
  const [matchByProduct, setMatchByProduct] = useState({});
  const [rate, setRate] = useState(null);
  const [loading, setLoading] = useState(true);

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

  const updateQty = async (item, delta) => {
    const next = Math.max(1, Math.min(99, item.quantity + delta));
    await base44.entities.ShoppingListItems.update(item.id, { quantity: next });
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, quantity: next } : i)));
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
    const noObs =
      product?.country === "NO" ? bestPrice(obs, "NO") : paired ? bestPrice(obsByProduct[paired.id] || [], "NO") : null;
    const seObs =
      product?.country === "SE" ? bestPrice(obs, "SE") : paired ? bestPrice(obsByProduct[paired.id] || [], "SE") : null;
    const noNok = noObs ? effectivePriceNok(noObs, "NO", rate?.rate) : null;
    const seNok = seObs ? effectivePriceNok(seObs, "SE", rate?.rate) : null;
    const saving = noNok != null && seNok != null ? (noNok - seNok) * item.quantity : null;
    return { item, product, noNok, seNok, saving };
  });
  const documented = rows.filter((r) => r.noNok != null && r.seNok != null);
  const seTotal = documented.reduce((s, r) => s + r.seNok * r.item.quantity, 0);
  const noTotal = documented.reduce((s, r) => s + r.noNok * r.item.quantity, 0);
  const savingTotal = documented.reduce((s, r) => s + (r.saving || 0), 0);
  const savingPct = noTotal > 0 ? Math.round((1 - seTotal / noTotal) * 100) : null;
  const hasDemo = rows.some((r) => r.noObs?.is_demo || bestPrice(obsByProduct[r.item.product_id] || [], "NO")?.is_demo);

  return (
    <div className="px-4 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Handleliste</h1>
        <Link to="/sok" className="flex items-center gap-1 rounded-full bg-[#165D39] px-3.5 py-2 text-[11px] font-bold text-white">
          <Plus size={13} /> Legg til varer
        </Link>
      </div>

      {/* Totalsum */}
      <div className="mt-4 rounded-3xl bg-[#165D39] p-5 text-white">
        {documented.length === 0 ? (
          <>
            <p className="text-sm font-bold">Ingen besparelse å vise ennå</p>
            <p className="mt-1 text-xs text-white/70">
              Besparelse vises når prisene er dokumentert i begge land.
            </p>
          </>
        ) : (
          <>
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
              Beregnet på {documented.length} av {rows.length} varer med dokumenterte priser i begge land.
              {rate ? ` Kurs ${rate.rate} (${rate.rate_date}), Norges Bank.` : ""}
            </p>
          </>
        )}
      </div>

      {hasDemo && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-100/80 px-4 py-3">
          <Info size={14} className="mt-0.5 shrink-0 text-amber-700" />
          <p className="text-[11px] text-amber-800">
            Noen norske priser er foreløpig eksempeldata, ikke ekte butikkpriser.
          </p>
        </div>
      )}

      {/* Varer */}
      <div className="mt-5 space-y-3">
        {rows.map(({ item, product, noNok, seNok, saving }) => (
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
              <div className="flex items-center gap-3 rounded-full border border-[#E5E0D5] px-3 py-1.5">
                <button onClick={() => updateQty(item, -1)} className="text-slate-600" aria-label="Færre">
                  <Minus size={14} />
                </button>
                <span className="min-w-6 text-center text-sm font-bold text-slate-900">{item.quantity}</span>
                <button onClick={() => updateQty(item, 1)} className="text-slate-600" aria-label="Flere">
                  <Plus size={14} />
                </button>
                <span className="text-[10px] text-slate-400">pakker</span>
              </div>
              <div className="flex gap-5 text-right">
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">Norge</p>
                  <p className="text-xs font-bold text-slate-900">{noNok != null ? formatKr(noNok * item.quantity) : "–"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">Sverige</p>
                  <p className="text-xs font-bold text-slate-900">{seNok != null ? formatKr(seNok * item.quantity) : "–"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">Spar</p>
                  <p className="text-xs font-bold text-[#165D39]">
                    {saving != null && saving > 0 ? formatKr(saving) : "–"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ))}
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