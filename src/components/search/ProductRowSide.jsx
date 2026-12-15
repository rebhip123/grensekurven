import ProductThumb from "@/components/ProductThumb";
import { compactNokText, compactUnitNok } from "@/lib/compactPriceDisplay";

// Én side av et godkjent varepar. Enhetsprisen i NOK er hovedtallet; pakkepris,
// svensk originalpris i SEK og kildelinjen står under.
export default function ProductRowSide({ country, view, showPhoto = true }) {
  const exactAmount = Boolean(view.priceTypeLine || view.conditions?.length);
  return (
    <span className="block min-w-0">
      <span className="block text-sm font-bold uppercase tracking-wide text-[#165D39]">
        {country}
      </span>
      <span className="mt-1 flex flex-col items-start gap-1">
        {showPhoto && <ProductThumb product={view.product} size={64} alt="" />}
        <span className="min-w-0 w-full">
          <span className="block break-words text-sm font-semibold leading-snug text-slate-900">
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
      {view.unitValue != null && (
        <span className="mt-1 block break-words text-base font-bold leading-snug text-slate-900">
          {compactUnitNok(view.unitValue, view.unit, view.approximated)}
        </span>
      )}
      {view.amountText && (
        <span className="block break-words text-[15px] font-semibold leading-snug text-slate-700">
          {exactAmount ? view.amountText : compactNokText(view.amountText, { unit: /^\s*\//.test(view.amountSuffix || "") ? view.amountSuffix.trim().slice(1) : null })}
          <span className="text-sm font-medium text-slate-500">
            {view.amountSuffix}
          </span>
        </span>
      )}
      {view.original && (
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
        <span className="block break-words text-sm font-medium leading-snug text-amber-800">
          {view.priceTypeLine}
        </span>
      )}
      {view.priceNotice && (
        <span className="block break-words text-sm font-medium leading-snug text-amber-800">
          {view.priceNotice}
        </span>
      )}
      {view.conditions?.length > 0 && (
        <span className="block break-words text-sm font-medium leading-snug text-amber-800">
          {view.conditions.join(" · ")}
        </span>
      )}
    </span>
  );
}