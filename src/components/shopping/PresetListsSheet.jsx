import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { loadAll } from "@/lib/comparisonPagination";
import { buildPresetLists, calculatePresetSelectionEstimate } from "@/lib/presetLists";
import { formatKr, packageText } from "@/lib/pricing";
import { claimOnce, releaseOnce } from "@/lib/uiGuards";
import ProductThumb from "@/components/ProductThumb";

// Ferdige lister bygget dynamisk fra ekte varer og aktive priser i katalogen.
// Lar brukeren velge bort enkeltvarer og justere antall med live prisoverslag.
export default function PresetListsSheet({
  open,
  onClose,
  entities,
  rate,
  onAddPreset,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [products, setProducts] = useState([]);
  const [obsByProduct, setObsByProduct] = useState({});
  const [matchByProduct, setMatchByProduct] = useState({});
  const [activeId, setActiveId] = useState(null);
  const [selectedMap, setSelectedMap] = useState({});
  const [qtyMap, setQtyMap] = useState({});
  const [adding, setAdding] = useState(false);
  const addLock = useRef(false);

  useEffect(() => {
    if (!open) {
      setActiveId(null);
      setError(null);
      setSelectedMap({});
      setQtyMap({});
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    (async () => {
      const allSeProducts = await loadAll(
        entities.Products,
        { country: "SE" },
        { limit: 150 },
      );
      const seProducts = allSeProducts.filter((p) => p && !p.is_demo);
      const ids = seProducts.map((p) => p.id).filter(Boolean);
      const [obs, matchesSe] = ids.length
        ? await Promise.all([
            loadAll(entities.PriceObservations, { product_id: { $in: ids } }, { limit: 300 }),
            loadAll(entities.ProductMatches, { se_product_id: { $in: ids }, status: "approved" }, { limit: 150 }),
          ])
        : [[], []];
      const noIds = [...new Set(matchesSe.map((m) => m.no_product_id).filter(Boolean))];
      const [noProducts, noObs] = noIds.length
        ? await Promise.all([
            loadAll(entities.Products, { id: { $in: noIds } }, { limit: 150 }),
            loadAll(entities.PriceObservations, { product_id: { $in: noIds } }, { limit: 300 }),
          ])
        : [[], []];
      if (!active) return;
      const oMap = {};
      for (const o of [...obs, ...noObs]) {
        if (!oMap[o.product_id]) oMap[o.product_id] = [];
        oMap[o.product_id].push(o);
      }
      const mMap = {};
      for (const m of matchesSe) {
        for (const key of [m.no_product_id, m.se_product_id]) {
          if (!key) continue;
          if (!mMap[key]) mMap[key] = [];
          mMap[key].push(m);
        }
      }
      setProducts([...seProducts, ...noProducts]);
      setObsByProduct(oMap);
      setMatchByProduct(mMap);
    })()
      .catch(() => {
        if (active) setError("Kunne ikke hente ferdige lister akkurat nå.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, entities]);

  const presets = useMemo(
    () => buildPresetLists({ products, obsByProduct, matchByProduct, rate }),
    [products, obsByProduct, matchByProduct, rate],
  );
  const activePreset = presets.find((p) => p.id === activeId) || null;

  useEffect(() => {
    if (!activePreset) return;
    setSelectedMap(Object.fromEntries(activePreset.items.map((x) => [x.product.id, true])));
    setQtyMap(Object.fromEntries(activePreset.items.map((x) => [x.product.id, x.quantity || 1])));
  }, [activePreset?.id]);

  const productsById = useMemo(
    () => Object.fromEntries((products || []).map((p) => [p.id, p])),
    [products],
  );
  const liveEstimate = useMemo(() => {
    if (!activePreset) return null;
    return calculatePresetSelectionEstimate(activePreset.items, selectedMap, qtyMap, {
      productsById,
      obsByProduct,
      matchByProduct,
      rate,
    });
  }, [activePreset, selectedMap, qtyMap, productsById, obsByProduct, matchByProduct, rate]);

  if (!open) return null;

  const selectedEntries = activePreset
    ? activePreset.items
        .filter((x) => selectedMap[x.product.id] !== false)
        .map((x) => ({
          productId: x.product.id,
          quantity: Math.max(1, Math.min(99, Math.floor(Number(qtyMap[x.product.id] ?? x.quantity) || 1))),
        }))
    : [];

  const handleAdd = async () => {
    if (!selectedEntries.length || !claimOnce(addLock)) return;
    setAdding(true);
    setError(null);
    try {
      await onAddPreset(selectedEntries);
      onClose();
    } catch {
      setError("Kunne ikke legge til listen. Prøv igjen.");
    } finally {
      releaseOnce(addLock);
      setAdding(false);
    }
  };

  const adjustQty = (id, delta) => {
    setQtyMap((prev) => {
      const curr = Number(prev[id] ?? 1);
      return { ...prev, [id]: Math.max(1, Math.min(99, curr + delta)) };
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preset-lists-title"
      data-testid="preset-lists-sheet"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !adding) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D5] px-4 py-3">
          <div className="flex min-w-0 items-center gap-1">
            {activePreset && (
              <button
                type="button"
                onClick={() => setActiveId(null)}
                aria-label="Tilbake til oversikt"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#165D39] hover:bg-[#F9F7F2]"
              >
                <ArrowLeft size={20} aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <h2 id="preset-lists-title" className="truncate text-base font-bold text-slate-900">
                {activePreset ? activePreset.title : "Ferdige lister"}
              </h2>
              <p className="text-xs text-slate-600">
                {activePreset && liveEstimate
                  ? `${liveEstimate.selectedCount} valgt · ${liveEstimate.pricedCount} av ${liveEstimate.selectedCount} med svensk pris`
                  : "Basert på ekte varer og priser i katalogen."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={adding}
            aria-label="Lukk ferdige lister"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-[#F9F7F2]"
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
              Sjekker aktive priser …
            </p>
          ) : activePreset ? (
            <div className="space-y-2">
              {activePreset.warnInfantFormula && (
                <p
                  data-testid="formula-safety-note"
                  className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-snug text-amber-950"
                >
                  Ulike typer og trinn av morsmelkerstatning kan ikke byttes ut med hverandre. Kontroller alltid eksakt merke, trinn og variant før du legger til.
                </p>
              )}
              {liveEstimate && liveEstimate.selectedCount > 0 && (
                <div
                  data-testid="preset-live-estimate"
                  className="rounded-xl border border-[#D5DFC4] bg-[#EAF0DC] px-3 py-2 text-xs tabular-nums"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#45614C]">
                      {liveEstimate.missingCount > 0 ? "Foreløpig svensk sum" : "Svensk sum"}
                    </span>
                    <span className="text-sm font-bold text-[#17482E]">
                      {liveEstimate.estimateSek != null
                        ? `${formatKr(liveEstimate.estimateSek).replace(/ kr$/, " SEK")}`
                        : "Mangler svensk pris"}
                      {liveEstimate.estimateNok != null && (
                        <span className="ml-1.5 text-xs font-medium text-[#45614C]">
                          (ca. {formatKr(liveEstimate.estimateNok).replace(/ kr$/, " NOK")})
                        </span>
                      )}
                    </span>
                  </div>
                  {liveEstimate.savingNok != null && liveEstimate.comparedCount > 0 && (
                    <p className="mt-0.5 font-semibold text-[#165D39]">
                      {liveEstimate.comparedCount < liveEstimate.selectedCount
                        ? `Delvis besparelse: ca. ${formatKr(liveEstimate.savingNok).replace(/ kr$/, " NOK")} (${liveEstimate.comparedCount} av ${liveEstimate.selectedCount} sammenlignet)`
                        : `Estimert besparelse: ca. ${formatKr(liveEstimate.savingNok).replace(/ kr$/, " NOK")}`}
                    </p>
                  )}
                  {liveEstimate.fxMissing && (
                    <p className="mt-0.5 text-amber-900">Valutakurs mangler eller er utdatert – viser kun SEK.</p>
                  )}
                </div>
              )}
              {activePreset.items.length === 0 ? (
                <p className="rounded-xl bg-[#F9F7F2] p-4 text-sm text-slate-700">
                  Ingen varer i denne listen har aktiv svensk pris akkurat nå.
                </p>
              ) : (
                activePreset.items.map(({ product, row, isInfantFormula }) => {
                  const isChecked = selectedMap[product.id] !== false;
                  const qty = Number(qtyMap[product.id] ?? 1);
                  const liveRow = (isChecked && liveEstimate?.rowsByProductId?.[product.id]) || row;
                  const rowSek = liveRow?.seCheckoutSek ?? liveRow?.seSekCost;
                  const rowNok = liveRow?.seCost != null ? liveRow.seCost + (liveRow.seDepositNok || 0) : null;
                  return (
                    <div
                      key={product.id}
                      data-testid={`preset-item-${product.id}`}
                      className={`rounded-xl border p-2 ${isChecked ? "border-[#D5DFC4] bg-white" : "border-[#E5E0D5] bg-[#F9F7F2] opacity-75"}`}
                    >
                      <div className="flex items-start gap-2">
                        <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            aria-label={`Velg ${product.name}`}
                            onChange={(e) =>
                              setSelectedMap((prev) => ({ ...prev, [product.id]: e.target.checked }))
                            }
                            className="h-5 w-5 accent-[#165D39]"
                          />
                        </label>
                        <ProductThumb product={product} size={44} />
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-bold text-slate-900">{product.name}</p>
                          <p className="text-xs text-slate-600">
                            {[product.brand, packageText(product)].filter(Boolean).join(" · ")}
                          </p>
                          {isInfantFormula && (
                            <p className="text-xs font-semibold text-amber-900">
                              Kontroller eksakt trinn/variant
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className="text-sm font-bold text-[#165D39]">
                            {rowSek != null
                              ? formatKr(rowSek).replace(/ kr$/, " SEK")
                              : "Mangler pris"}
                          </p>
                          {rowNok != null && (
                            <p className="text-xs text-slate-600">
                              ca. {formatKr(rowNok).replace(/ kr$/, " NOK")}
                            </p>
                          )}
                        </div>
                      </div>
                      {isChecked && (
                        <div className="mt-1 flex items-center justify-end gap-1 border-t border-[#F1EEE6] pt-1">
                          <button
                            type="button"
                            aria-label={`Færre av ${product.name}`}
                            disabled={qty <= 1}
                            onClick={() => adjustQty(product.id, -1)}
                            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E0D5] text-slate-700 disabled:opacity-40"
                          >
                            <Minus size={16} aria-hidden="true" />
                          </button>
                          <span
                            data-testid={`preset-item-qty-${product.id}`}
                            className="min-w-[2.25rem] text-center text-sm font-bold tabular-nums text-slate-900"
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Flere av ${product.name}`}
                            disabled={qty >= 99}
                            onClick={() => adjustQty(product.id, 1)}
                            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E0D5] text-slate-700 disabled:opacity-40"
                          >
                            <Plus size={16} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              {liveEstimate?.hasUnknownDeposit && (
                <p className="text-xs text-amber-900">
                  Pant kan komme i tillegg på enkelte varer.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`preset-card-${preset.id}`}
                  onClick={() => setActiveId(preset.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E5E0D5] bg-white p-3 text-left transition-colors hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900">{preset.title}</p>
                    <p className="text-xs text-slate-600">{preset.subtitle}</p>
                    <p className="mt-1 text-xs font-semibold tabular-nums text-[#165D39]">
                      {preset.itemCount} {preset.itemCount === 1 ? "vare" : "varer"} · {preset.pricedCount}/{preset.itemCount} med svensk pris
                      {preset.estimateSek != null
                        ? ` · ca. ${formatKr(preset.estimateSek).replace(/ kr$/, " SEK")}`
                        : ""}
                    </p>
                    {preset.savingNok != null && preset.comparedCount > 0 && (
                      <p className="mt-0.5 text-xs tabular-nums text-[#45614C]">
                        Mulig besparelse: ca. {formatKr(preset.savingNok).replace(/ kr$/, " NOK")} ({preset.comparedCount} sammenlignet)
                      </p>
                    )}
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E0D5] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={adding}
            className="min-h-[44px] rounded-xl border border-[#E5E0D5] px-4 text-sm font-semibold text-slate-700"
          >
            Lukk
          </button>
          {activePreset && (
            <button
              type="button"
              data-testid="add-preset-btn"
              onClick={handleAdd}
              disabled={adding || selectedEntries.length === 0}
              className="min-h-[44px] rounded-xl bg-[#165D39] px-4 text-sm font-bold text-white disabled:opacity-50"
            >
              {adding
                ? "Legger til …"
                : `Legg til ${selectedEntries.length} ${selectedEntries.length === 1 ? "vare" : "varer"}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
