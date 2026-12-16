import ProductThumb from "@/components/ProductThumb";
import { compactNokText, compactUnitNok } from "@/lib/compactPriceDisplay";

// Known original prices in SEK take precedence; converted unit prices and
// exact conditional price terms remain visible.
export default function ProductRowSide({ country, view, showPhoto = true }) {
  const exactAmount = Boolean(view.priceTypeLine || view.conditions?.length);
  const showOriginalFirst = Boolean(view.original && view.unitValue != null && !exactAmount);
  return (
    <span className="block min-w-0">
      <span className="block text-xs font-bold text-[#165D39]">
        {country}
      </span>
      <span className="mt-0.5 flex flex-col items-start gap-1">
        {showPhoto && <ProductThumb product={view.product} size={64} alt="" />}
        <span className="min-w-0 w-full">
          <span className="block break-words text-xs font-semibold leading-tight text-slate-900">
            {view.name}
          </span>
          {view.brand && (
            <span className="block break-words text-xs leading-snug text-slate-500">
              {view.brand}
            </span>
          )}
          <span className="block break-words text-xs leading-snug text-slate-600">
            {view.packageLabel}
          </span>
        </span>
      </span>
      {showOriginalFirst && (
        <span className="mt-1 block break-words text-base font-bold leading-tight text-slate-900">
          {view.original}<span className="text-xs font-medium text-slate-600">{view.amountSuffix}</span>
        </span>
      )}
      {view.unitValue != null && (
        <span className={`${showOriginalFirst ? "text-xs font-semibold text-slate-700" : "mt-1 text-base font-bold text-slate-900"} block break-words leading-tight`}>
          {compactUnitNok(view.unitValue, view.unit, view.approximated)}
        </span>
      )}
      {view.amountText && (
        <span className="block break-words text-sm font-semibold leading-tight text-slate-700">
          {exactAmount ? view.amountText : compactNokText(view.amountText, { unit: /^\s*\//.test(view.amountSuffix || "") ? view.amountSuffix.trim().slice(1) : null })}
          <span className="text-xs font-medium text-slate-600">
            {view.amountSuffix}
          </span>
        </span>
      )}
      {view.original && !showOriginalFirst && (
        <span className="block break-words text-xs leading-snug text-slate-500">
          {view.original}
        </span>
      )}
      <span className="mt-1 block break-words text-xs font-medium leading-snug text-slate-600">
        {view.sourceLine}
      </span>
      {view.dateLine && !view.dateLine.startsWith("Kontrollert ") && (
        <span className="block break-words text-xs leading-snug text-slate-500">
          {view.dateLine}
        </span>
      )}
      {view.priceTypeLine && (
        <span className="block break-words text-xs font-medium leading-tight text-amber-800">
          {view.priceTypeLine}
        </span>
      )}
      {view.priceNotice && (
        <span className="block break-words text-xs font-medium leading-tight text-amber-800">
          {view.priceNotice}
        </span>
      )}
      {view.conditions?.length > 0 && (
        <span className="block break-words text-xs font-medium leading-tight text-amber-800">
          {view.conditions.join(" · ")}
        </span>
      )}
    </span>
  );
}