import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import { productIconGroup } from "@/lib/productIcon";
import { formatKr } from "@/lib/pricing";

// Varens eget bilde – det norske bildet brukes aldri for den svenske varianten.
// Mangler bildet, vises kategoriikonet.
function Thumb({ product }) {
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F9F7F2]">
      {product?.image_url ? (
        <Image
          src={product.image_url}
          alt=""
          className="h-16 w-16"
          fittingType="fit"
        />
      ) : (
        <CategoryIcon
          category={productIconGroup(product)}
          size={24}
          className="text-[#165D39]"
        />
      )}
    </span>
  );
}

// Én side av et godkjent varepar. Enhetsprisen i NOK er hovedtallet; pakkepris,
// svensk originalpris i SEK og kildelinjen står under.
export default function ProductRowSide({ country, view }) {
  return (
    <span className="block min-w-0">
      <span className="block text-sm font-bold uppercase tracking-wide text-[#165D39]">
        {country}
      </span>
      <span className="mt-1.5 flex items-start gap-2">
        <Thumb product={view.product} />
        <span className="min-w-0">
          <span className="block break-words text-[15px] font-semibold leading-snug text-slate-900">
            {view.name}
          </span>
          {view.brand && (
            <span className="block break-words text-sm leading-snug text-slate-500">
              {view.brand}
            </span>
          )}
          <span className="block break-words text-sm leading-snug text-slate-600">
            {view.packageLabel}
          </span>
        </span>
      </span>
      {view.unitValue != null && (
        <span className="mt-2 block break-words text-base font-bold leading-snug text-slate-900">
          {view.approximated ? "ca. " : ""}
          {formatKr(view.unitValue, 2)}/{view.unit}
        </span>
      )}
      {view.amountText && (
        <span className="block break-words text-[15px] font-semibold leading-snug text-slate-700">
          {view.amountText}
          <span className="text-sm font-medium text-slate-500">
            {view.amountSuffix}
          </span>
        </span>
      )}
      {view.original && (
        <span className="block break-words text-sm leading-snug text-slate-500">
          {view.original}
        </span>
      )}
      <span className="mt-1 block break-words text-sm font-medium leading-snug text-slate-600">
        {view.sourceLine}
      </span>
      {view.dateLine && (
        <span className="block break-words text-sm leading-snug text-slate-500">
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
