import { ChevronRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import { productIconGroup } from "@/lib/productIcon";
import ProductRowSide from "@/components/search/ProductRowSide";
import ProductRowPrice from "@/components/search/ProductRowPrice";
import PairDiffBox from "@/components/search/PairDiffBox";

const BADGE = {
  identical: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  similar: "border-amber-300 bg-amber-50 text-amber-800",
};

// Varens eget bilde, ellers kategoriikon.
function Thumb({ product }) {
  return (
    <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#F9F7F2]">
      {product.image_url ? (
        <Image
          src={product.image_url}
          alt=""
          className="h-[72px] w-[72px]"
          fittingType="fit"
        />
      ) : (
        <CategoryIcon
          category={productIconGroup(product)}
          size={30}
          className="text-[#165D39]"
        />
      )}
    </span>
  );
}

// Ett varekort i Matvarer. Godkjente varepar vises som Norge og Sverige side ved
// side med én fremhevet prisforskjell; varer uten motpart viser egen pris og
// hva som mangler.
export default function ProductRow({ vm, onClick }) {
  const product = vm.product;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        vm.pair
          ? `${vm.pair.no.name} mot ${vm.pair.se.name}`
          : `Åpne ${product.name}`
      }
      className="block w-full rounded-3xl border border-[#E5E0D5] bg-white p-4 text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
    >
      {vm.pair ? (
        <>
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-sm font-semibold ${BADGE[vm.pair.kind] || BADGE.similar}`}
            >
              {vm.pair.relationLabel}
            </span>
            {vm.pair.unit && (
              <span className="text-sm font-medium text-slate-500">
                Sammenlignes per {vm.pair.unit}
              </span>
            )}
            {vm.demo && (
              <span className="text-sm font-semibold text-amber-700">
                Eksempeldata
              </span>
            )}
          </span>
          {vm.pair.variantText && (
            <span className="mt-1 block break-words text-sm leading-snug text-slate-600">
              {vm.pair.variantText}
            </span>
          )}
          <span className="mt-3 grid grid-cols-2 gap-3">
            <ProductRowSide country="Norge" view={vm.pair.no} />
            <ProductRowSide country="Sverige" view={vm.pair.se} />
          </span>
          <PairDiffBox pair={vm.pair} />
          {vm.offerText && (
            <span className="mt-2 block break-words text-sm leading-snug text-amber-800">
              {vm.offerText}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="flex items-start gap-3">
            <Thumb product={product} />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-base font-bold leading-snug text-slate-900">
                {product.name}
              </span>
              {vm.subtitle && (
                <span className="mt-0.5 block break-words text-sm leading-snug text-slate-500">
                  {vm.subtitle}
                </span>
              )}
              <span className="mt-1 block break-words text-sm leading-snug text-slate-600">
                {vm.sourceLine}
              </span>
              <span className="block break-words text-sm leading-snug text-slate-500">
                {vm.dateText}
              </span>
            </span>
            <ChevronRight
              size={18}
              className="mt-1 shrink-0 text-slate-300"
              aria-hidden="true"
            />
          </span>
          <ProductRowPrice vm={vm} />
        </>
      )}
    </button>
  );
}