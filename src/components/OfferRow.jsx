import ProductThumb from "@/components/ProductThumb";
import AddToListButton from "@/components/home/AddToListButton";
import { quickAddProduct } from "@/lib/mobileCards";
import { compactOfferConditions } from "@/lib/offersView";

// Mobilkort: bruk de eksisterende prisvaktene og bildevalget.
// Ingen prisberegning, nye produktbilder eller databaseoperasjoner her.
export default function OfferRow({ view, product, obs, onClick, onAdded }) {
  if (!view) return null;
  const conditions = compactOfferConditions(view.conditions);
  const details = [view.packageLabel, view.storeLabel].filter(Boolean);
  const quick = quickAddProduct({ product, display: obs });
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-[#E5E0D5] bg-white p-1">
    <button
      type="button"
      onClick={onClick}
      className="flex w-full min-w-0 flex-1 flex-col rounded-xl bg-white p-2 text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 sm:p-3"
    >
      <div className="flex w-full justify-center rounded-xl bg-[#F9F7F2] py-2">
        <ProductThumb product={product} alt={view.title} size={96} />
      </div>
      <div className="mt-2 flex w-full min-w-0 flex-1 flex-col">
        <p className="break-words text-sm font-bold leading-snug text-slate-900">
          {view.title}
        </p>
        {details.length > 0 && (
          <p className="mt-0.5 break-words text-xs leading-snug text-slate-500">
            {details.join(" · ")}
          </p>
        )}
        <div className="mt-2">
          <p className="break-words text-lg font-bold leading-tight text-[#165D39] tabular-nums">
            {view.priceHeadline}
          </p>
          {view.pricePerPackage && (
            <p className="mt-0.5 break-words text-xs leading-snug text-slate-600">
              {view.pricePerPackage}
            </p>
          )}
          {view.unitPriceLine && (
            <p className="mt-0.5 break-words text-xs leading-snug text-slate-600">{view.unitPriceLine}</p>
          )}
          {view.nokLine && (
            <p className="mt-0.5 break-words text-xs leading-snug text-slate-500">
              {view.nokLine}
            </p>
          )}
          {(view.rateNote || view.statusLabel) && (
            <p className="mt-1 break-words text-xs font-semibold leading-snug text-amber-800">
              {[view.rateNote, view.statusLabel].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        {conditions.length > 0 && (
          <p className="mt-1 break-words text-xs font-medium leading-snug text-amber-800">
            {conditions.join(" · ")}
          </p>
        )}
        <p className="mt-auto pt-2 break-words text-xs leading-snug text-slate-500">
          {view.expiry.label && (
            <span className="block font-semibold text-amber-800">
              {view.expiry.label}
            </span>
          )}
          {view.expiry.dateText}
        </p>
        <span className="mt-2 flex min-h-[36px] items-center justify-center rounded-lg bg-[#EBF1E6] px-1 text-center text-xs font-bold text-[#165D39]">
          Se varen
        </span>
      </div>
    </button>
    {quick && <AddToListButton productId={quick.id} productName={quick.name} onAdded={onAdded} compact />}
    </article>
  );
}
