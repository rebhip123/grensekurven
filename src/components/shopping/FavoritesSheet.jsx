import { useEffect, useMemo, useRef, useState } from "react";
import { Heart, Minus, Plus, Trash2, X } from "lucide-react";
import { readFavorites, setFavorite } from "@/lib/favorites";
import { buildShoppingRows } from "@/lib/shopping";
import { formatKr, packageText } from "@/lib/pricing";
import { claimOnce, releaseOnce } from "@/lib/uiGuards";
import ProductThumb from "@/components/ProductThumb";
import { loadAll } from "@/lib/comparisonPagination";

// «Mine faste» bygger videre på eksisterende favorittsystem (ingen ny tabell).
// Fungerer både innlogget og uten innlogging med økt-isolert lokal lagring.
export default function FavoritesSheet({
  open,
  onClose,
  scope,
  entities,
  rate,
  onAddMany,
}) {
  const [ids, setIds] = useState([]);
  const [productsById, setProductsById] = useState({});
  const [obsByProduct, setObsByProduct] = useState({});
  const [matchByProduct, setMatchByProduct] = useState({});
  const [selected, setSelected] = useState({});
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    if (!open || !scope) return;
    let active = true;
    setLoading(true);
    setError(null);
    (async () => {
      const savedIds = readFavorites(scope);
      if (!savedIds.length) {
        if (active) {
          setIds([]);
          setProductsById({});
          setObsByProduct({});
          setMatchByProduct({});
          setSelected({});
        }
        return;
      }
      const [products, obs, matchesNo, matchesSe] = await Promise.all([
        loadAll(entities.Products, { id: { $in: savedIds } }, { limit: 100 }),
        loadAll(entities.PriceObservations, { product_id: { $in: savedIds } }, { limit: 200 }),
        loadAll(entities.ProductMatches, { no_product_id: { $in: savedIds }, status: "approved" }, { limit: 100 }),
        loadAll(entities.ProductMatches, { se_product_id: { $in: savedIds }, status: "approved" }, { limit: 100 }),
      ]);
      const allMatches = [...matchesNo, ...matchesSe];
      const oppIds = [...new Set(allMatches.flatMap((m) => [m.no_product_id, m.se_product_id]).filter((id) => id && !savedIds.includes(id)))];
      const [oppProducts, oppObs] = oppIds.length
        ? await Promise.all([
            loadAll(entities.Products, { id: { $in: oppIds } }, { limit: 100 }),
            loadAll(entities.PriceObservations, { product_id: { $in: oppIds } }, { limit: 200 }),
          ])
        : [[], []];
      if (!active) return;
      const pMap = Object.fromEntries([...products, ...oppProducts].map((p) => [p.id, p]));
      const oMap = {};
      for (const o of [...obs, ...oppObs]) {
        if (!oMap[o.product_id]) oMap[o.product_id] = [];
        oMap[o.product_id].push(o);
      }
      const mMap = {};
      for (const m of allMatches) {
        for (const key of [m.no_product_id, m.se_product_id]) {
          if (!key) continue;
          if (!mMap[key]) mMap[key] = [];
          mMap[key].push(m);
        }
      }
      setIds(savedIds);
      setProductsById(pMap);
      setObsByProduct(oMap);
      setMatchByProduct(mMap);
      setSelected(Object.fromEntries(savedIds.filter((id) => pMap[id]).map((id) => [id, true])));
      setQuantities((prev) => {
        const next = { ...prev };
        for (const id of savedIds) if (!next[id]) next[id] = 1;
        return next;
      });
    })()
      .catch(() => {
        if (active) setError("Kunne ikke hente favorittene og oppdaterte priser.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, scope, entities]);

  const rows = useMemo(() => {
    const fakeItems = ids
      .filter((id) => productsById[id])
      .map((id) => ({
        id: `fav:${id}`,
        product_id: id,
        quantity: quantities[id] || 1,
        checked: false,
      }));
    return buildShoppingRows(fakeItems, productsById, obsByProduct, matchByProduct, rate);
  }, [ids, productsById, obsByProduct, matchByProduct, rate, quantities]);

  if (!open) return null;

  const selectedEntries = ids
    .filter((id) => selected[id] && productsById[id])
    .map((id) => ({ productId: id, quantity: quantities[id] || 1 }));

  const removeFav = (id) => {
    try {
      const next = setFavorite(scope, id, false);
      setIds(next);
      setSelected((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    } catch {
      setError("Kunne ikke fjerne favoritten. Prøv igjen.");
    }
  };

  const handleAdd = async () => {
    if (!selectedEntries.length || !claimOnce(submitLock)) return;
    setAdding(true);
    setError(null);
    try {
      await onAddMany(selectedEntries);
      onClose();
    } catch {
      setError("Kunne ikke legge varene i handlelisten. Prøv igjen.");
    } finally {
      releaseOnce(submitLock);
      setAdding(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="favorites-sheet-title"
      data-testid="favorites-sheet"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !adding) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D5] px-4 py-3">
          <div className="min-w-0">
            <h2 id="favorites-sheet-title" className="text-base font-bold text-slate-900">
              Mine faste
            </h2>
            <p className="text-xs text-slate-600">
              Velg favoritter og legg dem i handlelisten med ett trykk.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={adding}
            aria-label="Lukk Mine faste"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-4">
          {error && (
            <p role="alert" className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {error}
            </p>
          )}
          {loading ? (
            <p role="status" className="py-6 text-center text-sm text-slate-600">
              Henter faste varer …
            </p>
          ) : ids.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8D2C4] bg-[#F9F7F2] p-6 text-center">
              <Heart className="mx-auto text-[#165D39]" size={24} aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-slate-900">Ingen faste varer ennå</p>
              <p className="mt-1 text-xs text-slate-600">
                Trykk på hjertet inne på en vare for å lagre den her.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {rows.map((row) => {
                const id = row.item.product_id;
                const p = row.product;
                const qty = quantities[id] || 1;
                const isSelected = Boolean(selected[id]);
                return (
                  <article
                    key={id}
                    data-testid="favorite-sheet-row"
                    className={`rounded-xl border p-2 ${isSelected ? "border-[#165D39]/40 bg-[#F1F4EE]" : "border-[#E5E0D5] bg-white"}`}
                  >
                    <div className="flex items-start gap-2">
                      <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          aria-label={`Velg ${p.name}`}
                          onChange={(e) =>
                            setSelected((prev) => ({ ...prev, [id]: e.target.checked }))
                          }
                          className="h-5 w-5 accent-[#165D39]"
                        />
                      </label>
                      <ProductThumb product={p} size={48} />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-bold leading-tight text-slate-900">
                          {p.name}
                        </p>
                        <p className="text-xs text-slate-600">
                          {[p.brand, packageText(p)].filter(Boolean).join(" · ")}
                        </p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#165D39]">
                          {row.seSekCost != null
                            ? `${formatKr(row.seSekCost).replace(/ kr$/, " SEK")}`
                            : "Svensk pris mangler"}
                          {row.seCost != null && (
                            <span className="ml-1.5 text-xs font-medium text-slate-600">
                              (ca. {formatKr(row.seCost).replace(/ kr$/, " NOK")})
                            </span>
                          )}
                        </p>
                        {row.cmp?.status === "ok" && row.savingSame != null && row.savingSame > 0 && (
                          <p className="text-xs font-medium text-[#165D39]">
                            Spar ca. {formatKr(row.savingSame).replace(/ kr$/, " NOK")} mot Norge
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFav(id)}
                        aria-label={`Fjern ${p.name} fra favoritter`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-1 flex items-center gap-1 pl-11">
                      <button
                        type="button"
                        aria-label={`Færre av ${p.name}`}
                        disabled={qty <= 1}
                        onClick={() =>
                          setQuantities((prev) => ({ ...prev, [id]: Math.max(1, (prev[id] || 1) - 1) }))
                        }
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E0D5] bg-white text-slate-800 disabled:opacity-40"
                      >
                        <Minus size={16} aria-hidden="true" />
                      </button>
                      <span className="min-w-[2.5rem] text-center text-sm font-bold tabular-nums text-slate-900">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Flere av ${p.name}`}
                        disabled={qty >= 99}
                        onClick={() =>
                          setQuantities((prev) => ({ ...prev, [id]: Math.min(99, (prev[id] || 1) + 1) }))
                        }
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E0D5] bg-white text-slate-800 disabled:opacity-40"
                      >
                        <Plus size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#E5E0D5] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {selectedEntries.length} valgt
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={adding}
              className="min-h-[44px] rounded-xl border border-[#E5E0D5] px-3.5 text-sm font-semibold text-slate-700"
            >
              Lukk
            </button>
            <button
              type="button"
              data-testid="add-selected-favorites-btn"
              onClick={handleAdd}
              disabled={adding || selectedEntries.length === 0}
              className="min-h-[44px] rounded-xl bg-[#165D39] px-4 text-sm font-bold text-white disabled:opacity-50"
            >
              {adding ? "Legger til …" : "Legg i listen"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
