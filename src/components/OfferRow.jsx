import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";

// Ett tilbudskort. All tekst og merking kommer ferdig vurdert fra offersView –
// her bestemmes bare oppsettet: 64 px bilde eller kategoriikon, navn, pakning,
// butikk, sluttdato og vilkår som bryter linjer, og beløpet i egen valuta.
export default function OfferRow({ view, product, onClick }) {
  if (!view) return null;
  const details = [view.packageLabel, view.storeLabel].filter(Boolean);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-3 text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
    >
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F1F4EB]">
        {product?.image_url ? (
          <Image
            src={product.image_url}
            alt={view.title}
            className="h-16 w-16"
            fittingType="fill"
          />
        ) : (
          <div
            className="flex h-16 w-16 items-center justify-center"
            aria-label="Mangler produktbilde"
          >
            <CategoryIcon
              category={product?.category}
              size={24}
              className="text-[#165D39]"
            />
          </div>
        )}
      </div>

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
        {view.conditions.length > 0 && (
          <p className="mt-1 break-words text-[13px] font-medium leading-snug text-slate-600">
            {view.conditions.join(" · ")}
          </p>
        )}

        <div className="mt-2">
          <p className="break-words text-[15px] font-bold leading-snug text-[#165D39]">
            {view.priceHeadline}
          </p>
          {view.pricePerPackage && (
            <p className="mt-0.5 break-words text-[13px] leading-snug text-slate-600">
              {view.pricePerPackage}
            </p>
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
  );
}