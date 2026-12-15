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
    <article className="flex min-w-0 flex-col rounded-xl border border-[#E5E0D5] bg-white p-1">
      <button type="button" onClick={onClick}
        className="grid min-h-[64px] w-full min-w-0 grid-cols-[40px_minmax(0,1fr)_minmax(0,auto)] items-start gap-2 rounded-lg p-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
        <ProductThumb product={product} alt={view.title} size={40} />
        <div className="min-w-0">
          <p className="break-words text-sm font-bold leading-tight text-slate-900">{view.title}</p>
          <p className="mt-0.5 break-words text-xs leading-tight text-slate-600">{details.join(" · ")}</p>
          <p className="mt-0.5 break-words text-xs leading-tight text-amber-800">{[view.expiry.label, view.expiry.dateText].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="min-w-0 max-w-[112px] text-right">
          <p className="break-words text-sm font-bold leading-tight tabular-nums text-slate-900">{view.priceHeadline}</p>
          {view.nokLine && <p className="mt-0.5 break-words text-xs leading-tight text-slate-600">{view.nokLine}</p>}
          {view.pricePerPackage && <p className="break-words text-xs leading-tight text-slate-600">{view.pricePerPackage}</p>}
          {view.unitPriceLine && <p className="break-words text-xs leading-tight text-slate-600">{view.unitPriceLine}</p>}
        </div>
        {(conditions.length > 0 || view.rateNote || view.statusLabel) && <p className="col-start-2 col-span-2 break-words text-xs font-medium leading-tight text-amber-800">
          {[...conditions, view.rateNote, view.statusLabel].filter(Boolean).join(" · ")}
        </p>}
        <span className="sr-only">Se varen</span>
      </button>
      {quick && <div className="flex items-center justify-end px-1"><AddToListButton productId={quick.id} productName={quick.name} onAdded={onAdded} compact iconOnly /></div>}
    </article>
  );
}
