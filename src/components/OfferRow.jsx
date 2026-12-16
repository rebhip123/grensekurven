import ProductThumb from "@/components/ProductThumb";
import AddToListButton from "@/components/home/AddToListButton";
import { quickAddProduct } from "@/lib/mobileCards";
import { compactOfferConditions } from "@/lib/offersView";

// Shared compact row: reserve a consistent image and price column. Never
// truncate purchase conditions or squeeze an independent quick-add into a
// nested button. Complex offers can grow vertically instead of hiding terms.
export default function OfferRow({ view, product, obs, onClick, onAdded }) {
  if (!view) return null;
  const conditions = compactOfferConditions(view.conditions);
  const quick = quickAddProduct({ product, display: obs });
  return (
    <article data-testid="compact-offer-row" className="grid min-w-0 grid-cols-[minmax(0,1fr)_44px] items-center rounded-xl border border-[#E5E0D5] bg-white p-1">
      <button type="button" onClick={onClick}
        className="grid min-h-[72px] w-full min-w-0 grid-cols-[40px_minmax(0,1fr)_88px] items-start gap-1.5 rounded-lg p-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] sm:grid-cols-[40px_minmax(0,1fr)_104px]">
        <ProductThumb product={product} alt={view.title} size={40} referenceCaption />
        <div className="min-w-0">
          <p className="break-words text-sm font-bold leading-tight text-slate-900">{view.title}</p>
          {view.packageLabel && <p className="mt-0.5 break-words text-xs leading-tight text-slate-600">{view.packageLabel}</p>}
          <p data-testid="offer-store-date" className="mt-0.5 break-words text-xs leading-tight text-slate-600">
            {[view.storeLabel, view.expiry.shortDateText || view.expiry.dateText].filter(Boolean).join(" · ")}
          </p>
          {view.expiry.label && <p className="text-xs font-medium text-amber-800">{view.expiry.label}</p>}
        </div>
        <div data-testid="offer-price-column" className="min-w-0 text-right">
          <p data-testid="offer-price-headline" className="break-words text-sm font-bold leading-tight tabular-nums text-[#165D39] min-[430px]:text-base">{view.priceHeadline}</p>
          {view.nokLine && <p className="mt-0.5 break-words text-xs leading-tight text-slate-600">{view.nokLine}</p>}
          {view.pricePerPackage && <p className="break-words text-xs leading-tight text-slate-600">{view.pricePerPackage}</p>}
          {view.unitPriceLine && <p className="break-words text-xs leading-tight text-slate-600">{view.unitPriceLine}</p>}
        </div>
        {(conditions.length > 0 || view.rateNote || view.statusLabel) && <p className="col-span-3 break-words text-xs font-medium leading-tight text-amber-800">
          {[...conditions, view.rateNote, view.statusLabel].filter(Boolean).join(" · ")}
        </p>}
        <span className="sr-only">Se varen</span>
      </button>
      {quick && <div data-testid="offer-quick-add" className="min-w-0 self-center"><AddToListButton productId={quick.id} productName={quick.name} onAdded={onAdded} compact iconOnly /></div>}
    </article>
  );
}
