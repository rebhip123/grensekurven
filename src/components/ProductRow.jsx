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

function CompactPairBody({ pair, product, quick }) {
  const { no, se } = pair;
  const photos = compactPhotoSides(no, se);
  const sharedBrand = no.brand && no.brand === se.brand ? no.brand : "";
  return <>
    <span data-testid="catalog-compact-heading" className={`flex min-w-0 items-start gap-2 ${quick ? "pr-[56px]" : ""}`}>
      {photos.map(v => <span key={v.product.id} data-testid="search-pair-photo" className="flex shrink-0 flex-col items-center">
        <ProductThumb product={v.product} size={48} alt={v.name} comparisonCaption />
        <span className="text-[10px] leading-tight text-slate-600">{v.product.country}</span>
      </span>)}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-base font-bold leading-tight text-slate-900">{product.name}</span>
        <span className="mt-0.5 block break-words text-xs leading-tight text-slate-600">{[sharedBrand, pair.relationLabel, pair.variantText].filter(Boolean).join(" · ")}</span>
        <PairDiffBox pair={pair} compact />
      </span>
      {!quick && <ChevronRight size={16} className="mt-1 shrink-0 text-[#165D39]" aria-hidden="true" />}
    </span>
    <span data-testid="search-pair-prices" className="mt-1.5 grid min-w-0 grid-cols-2 gap-2">
      {[[se,"🇸🇪 Sverige"],[no,"🇳🇴 Norge"]].map(([v,label]) => {
        const amount = v.original || compactNokText(v.amountText);
        return <span key={v.product.id} className="block min-w-0">
          <span className="block break-words text-xs font-semibold leading-tight text-[#165D39]">{label} <span className="font-normal text-slate-600">· {v.packageLabel}</span></span>
          {no.name !== se.name && <span className="block break-words text-xs font-medium leading-tight">{v.name}</span>}
          {!sharedBrand && v.brand && <span className="block break-words text-xs leading-tight text-slate-600">{v.brand}</span>}
          <span className={`mt-0.5 block text-base font-bold leading-tight tabular-nums text-slate-900 ${amount.length <= 13 ? "whitespace-nowrap" : "break-words"}`}>{amount}</span>
          <span className="block text-xs leading-tight text-slate-600">{v.amountSuffix.trim()}{v.original ? ` · ${compactNokText(v.amountText)}` : ""}</span>
          <span className="block break-words text-xs font-semibold leading-tight text-slate-700">{compactUnitNok(v.unitValue,v.unit,v.approximated)}</span>
          <span data-testid="catalog-compact-source" title={v.sourceLine} className="block break-words text-xs leading-tight text-slate-600">{v.product.country === "NO" ? v.sourceLine.replace(/^Norsk referansepris/, "Referansepris") : v.sourceLine}</span>
        </span>;
      })}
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
    <article data-testid="catalog-product-row" data-compact-pair={dense ? "true" : undefined} className={`relative grid min-w-0 items-start gap-1.5 rounded-xl border border-[#E5E0D5] bg-white p-2 ${quick && !dense ? "grid-cols-[minmax(0,1fr)_44px]" : "grid-cols-1"}`}>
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
      {dense ? <CompactPairBody pair={vm.pair} product={product} quick={quick} /> : vm.pair ? (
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
    {quick && <div className={dense ? "absolute right-2 top-2" : "min-w-0"}><AddToListButton key={quick.id} productId={quick.id} productName={quick.name} compact iconOnly labelIcon={dense} /></div>}
    </article>
  );
}
