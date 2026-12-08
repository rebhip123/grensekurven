import { ChevronRight } from "lucide-react";
import AddToListButton from "@/components/home/AddToListButton";
import { quickAddProduct } from "@/lib/mobileCards";
import ProductThumb from "@/components/ProductThumb";
import ProductRowSide from "@/components/search/ProductRowSide";
import ProductRowPrice from "@/components/search/ProductRowPrice";
import PairDiffBox from "@/components/search/PairDiffBox";

const BADGE = {
  identical: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  similar: "border-amber-300 bg-amber-50 text-amber-800",
};

// Ett varekort i Matvarer. Godkjente varepar vises som Norge og Sverige side ved
// side med én fremhevet prisforskjell; varer uten motpart viser egen pris og
// hva som mangler.
export default function ProductRow({ vm, onClick }) {
  const product = vm.product;
  const quick = quickAddProduct(vm);
  return (
    <article className="rounded-2xl border border-[#E5E0D5] bg-white p-2.5">
    <button
      type="button"
      onClick={onClick}
      aria-label={
        vm.pair
          ? `${vm.pair.no.name} mot ${vm.pair.se.name}`
          : `Åpne ${product.name}`
      }
      className="block w-full rounded-xl text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
    >
      {vm.pair ? (
        <>
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-sm font-semibold ${BADGE[vm.pair.kind] || BADGE.similar}`}
            >
              {vm.pair.relationLabel}
            </span>
            {vm.pair.unit && !vm.pair.diffText && (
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
          <span className="mt-2 grid grid-cols-2 gap-2">
            <ProductRowSide country="Norge" view={vm.pair.no} />
            <ProductRowSide country="Sverige" view={vm.pair.se} />
          </span>
          <PairDiffBox pair={vm.pair} />
          <span className="mt-1 flex items-center justify-end gap-1 text-sm font-semibold text-[#165D39]">Se detaljer <ChevronRight size={15} aria-hidden="true" /></span>
          {vm.offerText && (
            <span className="mt-2 block break-words text-sm leading-snug text-amber-800">
              {vm.offerText}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="flex items-center gap-2">
            <ProductThumb product={product} size={64} alt={product.name} />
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
              {!vm.dateText?.startsWith("Kontrollert ") && <span className="block break-words text-sm leading-snug text-slate-500">{vm.dateText}</span>}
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
    {quick && <AddToListButton key={quick.id} productId={quick.id} productName={quick.name} compact />}
    </article>
  );
}