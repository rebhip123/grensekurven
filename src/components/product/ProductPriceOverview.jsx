import { unitDiffLine } from "@/lib/pricing";
import PriceSide from "./PriceSide";

// Same comparison and price selection as the detailed view. Only ordinary
// layout is condensed; selected-price warnings and conditions stay visible.
export default function ProductPriceOverview({
  comparison, relation, differences = [], noProduct, seProduct, noView, seView, selectedId, children,
}) {
  const line = relation ? unitDiffLine(comparison) : null;
  const confirmed = Boolean(line && comparison.status === "ok");
  const saving = confirmed && comparison.savingKr > 0;
  const caution = Boolean(line && ["guided", "demo"].includes(comparison.status));
  const tone = saving ? "bg-[#EAF0DC] text-[#17482E]"
    : caution ? "border border-amber-200 bg-amber-50 text-amber-900"
    : "bg-[#F1EEE6] text-slate-800";
  const missing = !noProduct ? "Norsk sammenligningspris mangler"
    : !seProduct ? "Svensk sammenligningspris mangler"
    : comparison.status === "incompatible"
      ? `Ulike måleenheter (${comparison.unit} og ${comparison.otherUnit})`
      : "Prisgrunnlaget er ikke tilstrekkelig for en sammenligning.";
  return (
    <section data-testid="product-price-overview" aria-label="Priser og prisforskjell"
      className="mt-2 rounded-xl border border-[#E5E0D5] bg-white p-2">
      <div data-testid="product-price-difference" className={`rounded-lg px-2 py-1.5 ${tone}`}>
        {confirmed && <p className="text-xs font-semibold">Bekreftet prisforskjell</p>}
        <p className="break-words text-base font-bold leading-tight tabular-nums">{line || (!noProduct || !seProduct ? missing : "Ingen beregnet prisforskjell")}</p>
        {!line && noProduct && seProduct && <p className="mt-0.5 break-words text-xs leading-snug">{missing}</p>}
      </div>
      {relation && <p className="mt-1.5 break-words text-xs font-medium leading-snug text-slate-700">
        {relation.label}{differences.length > 0 ? " · " + differences.join(" · ") : ""}
      </p>}
      <div data-testid="product-country-prices" className="mt-2 grid min-w-0 grid-cols-2 gap-2">
        <PriceSide view={seView} product={seProduct} selected={seProduct?.id === selectedId} summary />
        <PriceSide view={noView} product={noProduct} selected={noProduct?.id === selectedId} summary />
      </div>
      {line && comparison.status !== "demo" && <p className="mt-1 text-xs leading-tight text-slate-600">Uten pant, reise og eventuelt valutapåslag.</p>}
      {children}
    </section>
  );
}
