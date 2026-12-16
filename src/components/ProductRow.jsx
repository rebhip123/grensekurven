import { compactPhotoSides } from "@/lib/referenceImages";
import { ChevronRight } from "lucide-react";
import AddToListButton from "@/components/home/AddToListButton";
import { compactNokText, compactUnitNok } from "@/lib/compactPriceDisplay";
import { quickAddProduct, compactPair } from "@/lib/mobileCards";
import ProductThumb from "@/components/ProductThumb";
import ProductRowSide from "@/components/search/ProductRowSide";
import ProductRowPrice from "@/components/search/ProductRowPrice";
import PairDiffBox from "@/components/search/PairDiffBox";

const BADGE = {
  identical: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  similar: "border-amber-300 bg-amber-50 text-amber-800",
};

function CompactPairBody({ pair, product }) {
  const { no, se } = pair;
  const photos = compactPhotoSides(no, se);
  return <>
    <span className="flex min-w-0 items-start gap-2">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-base font-bold leading-tight text-slate-900">{product.name}</span>
        <span className="mt-0.5 block break-words text-xs text-slate-600">{pair.relationLabel}{pair.variantText ? " · " + pair.variantText : ""}</span>
      </span>
      {photos.map(v => <span key={v.product.id} data-testid="search-pair-photo" className="flex shrink-0 flex-col items-center">
        <ProductThumb product={v.product} size={48} alt={v.name} comparisonCaption />
        <span className="text-[10px] text-slate-600">{v.product.country}</span>
      </span>)}
      <ChevronRight size={16} className="mt-1 shrink-0 text-[#165D39]" aria-hidden="true" />
    </span>
    <PairDiffBox pair={pair} />
    <span data-testid="search-pair-prices" className="mt-1.5 grid min-w-0 grid-cols-2 gap-2">
      {[[se,"🇸🇪 Sverige"],[no,"🇳🇴 Norge"]].map(([v,label]) => <span key={v.product.id} className="block min-w-0">
        <span className="block text-xs font-semibold text-[#165D39]">{label}</span>
        {no.name !== se.name && <span className="block break-words text-xs font-medium">{v.name}</span>}
        <span className="block break-words text-xs text-slate-600">{[v.brand, v.packageLabel].filter(Boolean).join(" · ")}</span>
        <span className="mt-0.5 block break-words text-base font-bold leading-tight tabular-nums text-slate-900">{v.original || compactNokText(v.amountText)}</span>
        <span className="block text-xs leading-tight text-slate-600">{v.amountSuffix.trim()}{v.original ? ` · ${compactNokText(v.amountText)}` : ""}</span>
        <span className="block break-words text-xs font-semibold leading-tight text-slate-700">{compactUnitNok(v.unitValue,v.unit,v.approximated)}</span>
        <span className="block break-words text-xs text-slate-600">{v.sourceLine}</span>
      </span>)}
    </span>
  </>;
}

// Ett varekort i Matvarer. Godkjente varepar vises som Norge og Sverige side ved
// side med én fremhevet prisforskjell; varer uten motpart viser egen pris og
// hva som mangler.
export default function ProductRow({ vm, onClick }) {
  const product = vm.product;
  const quick = quickAddProduct(vm);
  const dense = compactPair(vm);
  return (
    <article data-testid="catalog-product-row" className={`grid min-w-0 items-start gap-1.5 rounded-xl border border-[#E5E0D5] bg-white p-2 ${quick ? "grid-cols-[minmax(0,1fr)_44px]" : "grid-cols-1"}`}>
    <button
      type="button"
      onClick={onClick}
      aria-label={
        vm.pair
          ? `${vm.pair.no.name} mot ${vm.pair.se.name}`
          : `Åpne ${product.name}`
      }
      className="block min-w-0 w-full rounded-xl text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
    >
      {dense ? <CompactPairBody pair={vm.pair} product={product} /> : vm.pair ? (
        <>
          <span className="flex items-start justify-between gap-2">
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-bold text-slate-900">{product.name}</span>
              <span className="mt-1 flex flex-wrap items-center gap-1">
            <span
              className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${BADGE[vm.pair.kind] || BADGE.similar}`}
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
            </span>
            {compactPhotoSides(vm.pair.no, vm.pair.se).map(v => (
              <span key={v.product.id} data-testid="search-pair-photo" className="flex shrink-0 flex-col items-center">
                <ProductThumb product={v.product} size={48} alt={v.name || ""} comparisonCaption />
                <span className="text-[10px] text-slate-600">{v.product.country}</span>
              </span>
            ))}
            <ChevronRight size={16} className="mt-1 shrink-0 text-[#165D39]" aria-hidden="true" />
          </span>
          {vm.pair.variantText && (
            <span className="mt-1 block break-words text-xs leading-snug text-slate-600">
              {vm.pair.variantText}
            </span>
          )}
          <PairDiffBox pair={vm.pair} />
          <span data-testid="search-pair-prices" className="mt-1.5 grid min-w-0 grid-cols-2 gap-2">
            <ProductRowSide country="Sverige" view={vm.pair.se} showPhoto={false} />
            <ProductRowSide country="Norge" view={vm.pair.no} showPhoto={false} />
          </span>
          {vm.offerText && (
            <span className="mt-2 block break-words text-sm leading-snug text-amber-800">
              {vm.offerText}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="flex min-w-0 items-start gap-2">
            <ProductThumb product={product} size={48} alt={product.name} />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-base font-bold leading-tight text-slate-900">
                {product.name}
              </span>
              {vm.subtitle && (
                <span className="mt-0.5 block break-words text-xs leading-tight text-slate-600">
                  {vm.subtitle}
                </span>
              )}
              <span className="mt-0.5 block break-words text-xs leading-tight text-slate-600">
                {vm.sourceLine}
              </span>
              {!vm.dateText?.startsWith("Kontrollert ") && <span className="block break-words text-xs leading-tight text-amber-800">{vm.dateText}</span>}
              <ProductRowPrice vm={vm} />
            </span>
            {!quick && <ChevronRight size={16} className="mt-1 shrink-0 text-slate-400" aria-hidden="true" />}
          </span>
        </>
      )}
    </button>
    {quick && <div className="min-w-0"><AddToListButton key={quick.id} productId={quick.id} productName={quick.name} compact iconOnly /></div>}
    </article>
  );
}