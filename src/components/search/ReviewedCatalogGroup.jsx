import { ChevronDown } from "lucide-react";
import { formatKr, fmtDate, packageText } from "@/lib/pricing";
import { priceSourceLine } from "@/lib/priceLabels";
import { groupQuickAdd } from "@/lib/groupQuickAdd";
import { quickAddProduct } from "@/lib/mobileCards";
import { storageLabel } from "@/lib/productDifferences";
import ProductThumb from "@/components/ProductThumb";
import AddToListButton from "@/components/home/AddToListButton";
import ProductRow from "@/components/ProductRow";

function unitAmount(row,unit){
 // Normalize only binary floating-point artifacts before displaying two decimals
 // (146.70 / 36 must be 4.08, not 4.07). Ranking uses the unrounded value.
 const value=unit==="kg"?row.kg:row.unitPrice;
 return formatKr(Number(value.toPrecision(14))).replace(/ kr$/," "+row.obs.currency)+"/"+unit;
}

export default function ReviewedCatalogGroup({cluster,onOpen,open,onToggle}){
  const {winner,reference,items,title,note,unit="kg",country}=cluster;
  const product=winner?.product||items[0].product;
  const obs=winner?.obs;
  const quick=winner&&(unit==="kg"?groupQuickAdd(winner):quickAddProduct({product,display:obs}));
  const addId=quick?.productId||quick?.id;
  const addName=quick?.productName||quick?.name;
  const description=winner&&[product.name===title?null:product.name,product.brand,winner.fat!=null?`${winner.fat} % fett`:null,storageLabel(product),winner.variableWeight?null:packageText(product)].filter(Boolean).join(" · ");
  const unitLabel=unit==="stk"?"stykkpris":"kilopris";
  return <article data-testid="catalog-reviewed-group" className="min-w-0 rounded-xl border border-[#E5E0D5] bg-white p-2">
    <div className="flex min-w-0 items-start gap-2">
      <ProductThumb product={product} size={48} alt={product.name} comparisonCaption/>
      <div className="min-w-0 flex-1">
        {winner?<button type="button" onClick={()=>onOpen(product.id)} className="min-h-[44px] w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]" aria-label={`Åpne ${product.name}`}>
          <span className="block break-words text-base font-bold leading-tight">{title}</span>
          <span className="block text-xs leading-tight text-slate-600">Tilsvarende varer · laveste viste {unitLabel}</span>
          <span data-testid="catalog-group-winner" className="block break-words text-lg font-bold leading-tight text-[#165D39]">{product.country==="SE"?"🇸🇪":"🇳🇴"} {unitAmount(winner,unit)}</span>
          <span className="block break-words text-xs leading-tight text-slate-700">{description}{obs.price_basis==="package"?` · ${formatKr(Number(obs.price)).replace(/ kr$/," "+obs.currency)}/pakke`:""}</span>
          {winner.detail&&<span className="block break-words text-xs leading-tight text-slate-600">{winner.detail}</span>}
          <span className="block break-words text-xs leading-tight text-slate-600">{priceSourceLine(obs,product.country)}</span>
          {obs.valid_until&&<span className="block text-xs text-amber-800">Til {fmtDate(obs.valid_until)}</span>}
        </button>:<>
          <h3 className="break-words text-base font-bold leading-tight">{title}</h3>
          <p className="text-xs leading-tight text-slate-600">Tilsvarende varer</p>
          <p data-testid="catalog-group-no-winner" className="mt-1 text-xs font-semibold text-amber-800">Ingen oppdatert pris uten vilkår</p>
        </>}
        {reference&&<span data-testid="catalog-group-reference" className="mt-1 block break-words text-xs leading-tight text-slate-700">{reference.product.country==="NO"?"🇳🇴 Norsk referanse":"🇸🇪 Svensk referanse"} · <strong>{unitAmount(reference,unit)}</strong></span>}
      </div>
      {addId&&<AddToListButton productId={addId} productName={addName} compact iconOnly/>}
    </div>
    <details open={open} onToggle={onToggle} className="mt-1 border-t border-[#F1EEE6]">
      <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">Se alle {items.length} varer <ChevronDown size={16} aria-hidden="true"/></summary>
      <p className="mb-2 text-xs text-slate-600">{note} Laveste pris blant innlastede treff i valgt land og butikkfilter, ikke hele markedet. Norsk eller svensk referanse kommer fra innlastede godkjente varepar. Handlelisten lagrer varen, ikke valgt butikk eller pris.</p>
      <div className="space-y-1.5">{items.map(vm=><ProductRow key={vm.product.id} vm={vm} onClick={()=>onOpen(vm.product.id)}/>)}</div>
    </details>
  </article>;
}
