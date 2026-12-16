import { colaPack, colaLabel } from "@/lib/colaPacks";
import { packageText } from "@/lib/pricing";

// At a glance: original checkout price first, then its NOK equivalent and
// comparable unit price. Conditions for the selected price are not collapsed.
// Full explanations, dates and older alternatives remain in the detailed view.
function CompactPriceSide({view,product,selected}) {
  const pack=product?colaPack(product):null;
  const packageLabel=product?((pack&&!pack.shared?colaLabel(pack):packageText(product))||"Pakning ikke dokumentert"):null;
  const showDate=(view.dateLine&&!view.dateLine.startsWith("Kontrollert "))||Boolean(view.statusText||view.notice||view.priceTypeLine);
  const primary=view.summaryAmountText||view.amountText;
  const suffix=view.summaryAmountSuffix??view.amountSuffix;
  const sameUnit=view.unitText===view.amountText+view.amountSuffix;
  return <div data-testid="product-compact-side" className="min-w-0 rounded-lg bg-[#F9F7F2] p-2">
    <p data-testid="product-country-label" className="break-words text-xs font-bold leading-tight text-[#165D39]">{view.label}{view.storageLabel?" · "+view.storageLabel:""}</p>
    {view.available ? <>
      <p data-testid="product-checkout-price" className="mt-1 break-words text-[18px] font-bold leading-tight tracking-tight tabular-nums text-slate-900">
        {primary}<span className="text-xs font-medium tracking-normal text-slate-600">{suffix}</span>
      </p>
      {view.original&&<p className="break-words text-xs font-medium leading-tight text-slate-700">{view.amountText}{view.amountSuffix}</p>}
      {view.unitText&&!sameUnit&&<p className="mt-0.5 break-words text-sm font-bold leading-tight text-slate-800">{view.unitText}</p>}
      {product&&<div className="mt-1 break-words text-xs leading-tight text-slate-600">
        {!selected&&<p className="font-semibold text-slate-800">{[product.brand,product.name].filter(Boolean).join(" ")}</p>}
        <p>{packageLabel}</p>
      </div>}
      {view.sourceLine&&<p className="mt-1 break-words text-xs leading-tight text-slate-700">{view.sourceLine}</p>}
      {view.priceTypeLine&&<p className="mt-0.5 break-words text-xs font-semibold text-amber-800">{view.priceTypeLine}</p>}
      {view.statusText&&<p className="mt-0.5 break-words text-xs font-semibold text-amber-800">{view.statusText}</p>}
      {view.notice&&<p className="mt-0.5 break-words text-xs font-semibold text-amber-800">{view.notice}</p>}
      {view.conditions?.length>0&&<p className="mt-0.5 break-words text-xs font-medium text-amber-800">{view.conditions.join(" · ")}</p>}
      {showDate&&<p className="mt-0.5 break-words text-xs leading-tight text-slate-600">{view.dateLine}</p>}
      {view.basisNote&&<p className="mt-0.5 break-words text-xs font-semibold text-amber-800">Ikke med i beregningen</p>}
      {view.foreignNote&&<p className="mt-0.5 break-words text-xs font-semibold text-amber-800">Annen valuta – ikke omregnet</p>}
      {view.noNokNote&&<p className="mt-0.5 break-words text-xs text-slate-600">Ingen NOK-verdi – valutakursen kan ikke brukes.</p>}
    </> : <>
      <p className="mt-1 text-sm font-semibold leading-tight text-slate-700">Ingen dokumentert pris</p>
      {product&&<p className="mt-1 break-words text-xs text-slate-600">{packageLabel}</p>}
    </>}
  </div>;
}

// Én side av prisene på produktsiden. Enhetsprisen i NOK er hovedtallet, og
// alt som gjelder nettopp denne prisen – pakkepris, svensk originalpris, kilde,
// vilkår og dato – bryter linjer i stedet for å bli kuttet.
export default function PriceSide({ view, product, summary = false, selected = false }) {
  if(summary)return <CompactPriceSide view={view} product={product} selected={selected}/>;
  return <div className="min-w-0 rounded-xl bg-[#F9F7F2] p-2">
    <p className="text-sm font-bold text-[#165D39]">{view.label}{view.storageLabel?` · ${view.storageLabel}`:""}</p>
    {!view.available ? <>
      <p className="mt-1 text-sm font-semibold text-slate-700">Ingen dokumentert pris</p>
      <p className="mt-1 break-words text-sm text-slate-600">{view.emptyNote}</p>
    </> : <>
      {view.unitText&&<p className="mt-1 break-words text-base font-bold tabular-nums text-slate-900">{view.unitText}</p>}
      <p className={"break-words text-[15px] leading-snug "+(view.unitText?"font-medium text-slate-600":"font-bold text-slate-900")}>{view.amountText}<span className="text-sm font-medium text-slate-600">{view.amountSuffix}</span></p>
      {view.original&&<p className="break-words text-sm font-medium text-slate-600">{view.original}</p>}
      {view.statusText&&<p className="mt-1 break-words text-sm font-semibold text-amber-800">{view.statusText}</p>}
      <p className="mt-1 break-words text-sm font-medium text-slate-600">{view.sourceLine}</p>
      <p className="break-words text-[13px] text-slate-600">{view.dateLine}</p>
      {view.priceTypeLine&&<p className="break-words text-[13px] font-semibold text-slate-700">{view.priceTypeLine}</p>}
      {view.notice&&<p className="break-words text-[13px] font-medium text-amber-800">{view.notice}</p>}
      {view.conditions.length>0&&<p className="break-words text-[13px] font-medium text-amber-800">{view.conditions.join(" · ")}</p>}
      {view.alternative&&<p className="break-words text-[13px] text-amber-800">{view.alternative}</p>}
      {view.basisNote&&<p className="break-words text-[13px] font-semibold text-amber-800">{view.basisNote}</p>}
      {view.foreignNote&&<p className="break-words text-[13px] font-medium text-amber-800">{view.foreignNote}</p>}
      {view.noNokNote&&<p className="break-words text-[13px] text-slate-600">{view.noNokNote}</p>}
      {view.demonstratedUnit&&<p className="break-words text-[13px] text-slate-600">Dokumentert {view.demonstratedUnit}</p>}
    </>}
  </div>;
}
