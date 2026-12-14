import ProductThumb from "@/components/ProductThumb";
import AddToListButton from "@/components/home/AddToListButton";
import { quickAddProduct } from "@/lib/mobileCards";
import { compactOfferConditions } from "@/lib/offersView";

// Ett tilbudskort. All tekst og merking kommer ferdig vurdert fra offersView –
// her bestemmes bare oppsettet: 64 px bilde eller kategoriikon, navn, pakning,
// butikk, sluttdato og vilkår som bryter linjer, og beløpet i egen valuta.
export default function OfferRow({ view, product, obs, onClick, onAdded }) {
  if (!view) return null;
  const details = [view.packageLabel, view.storeLabel].filter(Boolean);
  const conditions = compactOfferConditions(view.conditions);
  const quick = quickAddProduct({ product, display: obs });
  return (
    <div className="flex items-center gap-1 rounded-xl border border-[#E5E0D5] bg-white pr-1">
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 flex-1 items-start gap-2 rounded-xl bg-white p-2.5 text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
    >
      <ProductThumb product={product} size={64} alt={view.title} />

      <div className="min-w-0 flex-1">
        <p className="break-words text-[15px] font-bold leading-snug text-slate-900">
          {view.title}
        </p>
        {details.length > 0 && (
          <p className="mt-0.5 break-words text-[13px] leading-snug text-slate-500">
            {details.join(" · ")}
          </p>
        )}
        <p className="mt-1 break-words text-[13px] leading-snug text-slate-600">
          {view.expiry.label && (
            <span className="mr-1 rounded-full bg-amber-100 px-2 py-0.5 text-[12px] font-semibold text-amber-800">
              {view.expiry.label}
            </span>
          )}
          {view.expiry.dateText}
        </p>
        {conditions.length > 0 && (
          <p className="mt-1 break-words text-[13px] font-medium leading-snug text-slate-600">
            {conditions.join(" · ")}
          </p>
        )}

        <div className="mt-1">
          <p className="break-words text-[15px] font-bold leading-snug text-[#165D39]">
            {view.priceHeadline}
          </p>
          {view.pricePerPackage && (
            <p className="mt-0.5 break-words text-[13px] leading-snug text-slate-600">
              {view.pricePerPackage}
            </p>
          )}
          {view.unitPriceLine && (
            <p className="mt-0.5 break-words text-[13px] leading-snug text-slate-600">{view.unitPriceLine}</p>
          )}
          {view.nokLine && (
            <p className="mt-0.5 break-words text-[13px] leading-snug text-slate-500">
              {view.nokLine}
            </p>
          )}
          {(view.rateNote || view.statusLabel) && (
            <p className="mt-1 break-words text-[12px] font-semibold leading-snug text-amber-800">
              {[view.rateNote, view.statusLabel].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>
    </button>
    {quick && <AddToListButton productId={quick.id} productName={quick.name} onAdded={onAdded} compact iconOnly />}
    </div>
  );
}