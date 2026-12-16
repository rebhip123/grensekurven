import { ChevronDown } from "lucide-react";
import { formatKr, fmtDate, packageText } from "@/lib/pricing";
import { priceSourceLine } from "@/lib/priceLabels";
import { groupQuickAdd } from "@/lib/groupQuickAdd";
import { storageLabel } from "@/lib/productDifferences";
import ProductThumb from "@/components/ProductThumb";
import AddToListButton from "@/components/home/AddToListButton";
import ProductRow from "@/components/ProductRow";

export default function ReviewedCatalogGroup({cluster,onOpen,open,onToggle}){
  const {winner,items,title,note}=cluster;
  const {obs,product}=winner;
  const quick=groupQuickAdd(winner);
  const unitPrice=formatKr(winner.kg).replace(/ kr$/," "+obs.currency)+"/kg";
  const packagePrice=formatKr(Number(obs.price)).replace(/ kr$/," "+obs.currency);
  const description=[product.name===title?null:product.name,product.brand,winner.fat!=null?`${winner.fat} % fett`:null,storageLabel(product),winner.variableWeight?null:packageText(product)].filter(Boolean).join(" · ");
  return <article data-testid="catalog-reviewed-group" className="min-w-0 rounded-xl border border-[#E5E0D5] bg-white p-2">
    <div className="flex min-w-0 items-start gap-2">
      <ProductThumb product={product} size={48} alt={product.name} comparisonCaption/>
      <button type="button" onClick={()=>onOpen(product.id)} className="min-h-[44px] min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]" aria-label={`Åpne ${product.name}`}>
        <span className="block break-words text-base font-bold leading-tight">{title}</span>
        <span className="block text-xs text-slate-600">Tilsvarende varer · laveste viste kilopris</span>
        <span data-testid="catalog-group-winner" className="block break-words text-lg font-bold leading-tight text-[#165D39]">{product.country==="SE"?"🇸🇪":"🇳🇴"} {unitPrice}</span>
        <span className="block break-words text-xs text-slate-700">{description}{obs.price_basis==="package"?` · ${packagePrice}/pakke`:""}</span>
        <span className="block break-words text-xs text-slate-600">{priceSourceLine(obs,product.country)}</span>
        {obs.valid_until&&<span className="block text-xs text-amber-800">Til {fmtDate(obs.valid_until)}</span>}
      </button>
      {quick&&<AddToListButton productId={quick.productId} productName={quick.productName} compact iconOnly/>}
    </div>
    <details open={open} onToggle={onToggle} className="mt-1 border-t border-[#F1EEE6]">
      <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">Se alle {items.length} varer <ChevronDown size={16} aria-hidden="true"/></summary>
      <p className="mb-2 text-xs text-slate-600">{note} Laveste pris blant innlastede treff i valgt land og butikkfilter, ikke hele markedet. Handlelisten lagrer varen, ikke valgt butikk eller pris.</p>
      <div className="space-y-1.5">{items.map(vm=><ProductRow key={vm.product.id} vm={vm} onClick={()=>onOpen(vm.product.id)}/>)}</div>
    </details>
  </article>;
}
