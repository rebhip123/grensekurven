import { compactPriceBasis, priceSourceLine } from "@/lib/priceLabels";
import { formatKr, fmtDate } from "@/lib/pricing";
import ProductThumb from "@/components/ProductThumb";
import AddToListButton from "@/components/home/AddToListButton";
import { equivalentPackageSaving } from "@/lib/groceryGroupView";
import { groupQuickAdd } from "@/lib/groupQuickAdd";
import { Link } from "react-router-dom";
import { storageLabel } from "@/lib/productDifferences";

// Presentational only: group membership and prices are reviewed upstream.
const amount=(n)=>Number(n).toLocaleString("nb-NO",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(n,c,unit="kg")=>amount(n)+" "+c+"/"+unit;
function PriceRow({row,country,description,unit}){
 return <li className="flex items-start justify-between gap-2 border-t border-[#E5E0D5] py-2">
   <div className="min-w-0">
     <p className="text-sm font-semibold break-words">{row.product.name}{storageLabel(row.product) ? ` · ${storageLabel(row.product)}` : ""}</p>
     <p className="text-xs text-slate-600">{description(row)}</p>
     <p className="text-xs text-slate-600">{priceSourceLine(row.obs,country)} · {fmtDate(row.obs.confirmed_at)}</p>
     {row.obs.valid_until && <p className="text-xs text-slate-600">Til og med {fmtDate(row.obs.valid_until)}</p>}
     <p className="text-xs text-slate-600">{Number(row.obs.price).toLocaleString("nb-NO")} {row.obs.currency}{row.obs.price_basis==="unit"?"/"+unit:" per pakke"}</p>
     {row.depositLabel && <p className="text-xs text-slate-600">{row.depositLabel}</p>}
     {unit==="l"&&row.checkout&&<p className="text-xs font-semibold">Totalt inkl. pant: {amount(row.checkout.total)} {row.checkout.currency}/pakke</p>}
   </div>
   <strong className="shrink-0 text-sm">{money(row.unitPrice??row.kg,row.obs.currency,unit)}</strong>
 </li>;
}
export default function GroceryGroupCard({group,title,illustration,description,differenceNote}) {
 const {no,se,seNok,percent,alternatives,rate}=group;
 const unit=group.unit||"kg";
 const bundleOffers=group.bundleOffers||[];
 const equivalent=equivalentPackageSaving(group);
 const campaign=group.coffeeCampaign;
 const conditionalOffer=group.conditionalOffer;
 const quick=unit==="kg"?groupQuickAdd(se):null;
 return <article data-testid="grocery-group-card" className="mt-2 rounded-xl border border-[#E5E0D5] bg-white p-2 text-slate-900">
  <div className="flex min-w-0 items-center gap-2">
   <ProductThumb product={illustration} size={56} alt={`Illustrasjon av ${title.toLowerCase()}`}/>
   <div className="min-w-0 flex-1">
    <h2 className="break-words text-base font-bold leading-tight">{title}</h2>
    <p className="text-xs text-slate-600">Illustrasjonsbilde · tilsvarende varer</p>
    {percent!=null && <p className={`text-sm font-bold ${percent>0?"text-[#165D39]":"text-slate-700"}`}>{percent===0?"Omtrent samme "+(unit==="l"?"literpris":"kilopris"):percent>0?"Spar ca. "+percent+" % i Sverige"+(unit==="l"?" før pant":""):"Ca. "+Math.abs(percent)+" % dyrere i Sverige"+(unit==="l"?" før pant":"")}</p>}
    {percent==null && <p className="text-xs text-slate-600">{group.missingReason||"Mangler grunnlag for besparelse"}</p>}
   </div>
  </div>
  <div className="mt-1.5 grid grid-cols-2 gap-2">
   <div className="min-w-0 rounded-lg bg-[#EBF1E6] p-2">
    <p className="text-xs font-semibold">🇸🇪 Sverige · laveste registrerte{storageLabel(se?.product) ? ` · ${storageLabel(se.product)}` : ""}</p>
    {se?<><p className={`break-words text-base font-bold leading-tight ${percent>0?"text-[#165D39]":"text-slate-900"}`}>{unit==="kg"?money(se.kg,"SEK"):money(se.unitPrice,"SEK",unit)}</p>{seNok!=null&&<p className="text-xs">Ca. {formatKr(seNok)}/{unit}</p>}<p className="text-xs break-words">{description(se)}</p>{unit==="l"&&<p className="text-xs">{amount(se.obs.price)} SEK/pakke</p>}{se.depositLabel&&<p className="text-xs text-slate-600">{se.depositLabel}</p>}<p className="text-xs break-words text-slate-600">{compactPriceBasis(se.obs,"SE")}</p>{se.obs.valid_until && <p className="text-xs text-slate-600">Til {fmtDate(se.obs.valid_until)}</p>}</>:<p className="text-sm">{campaign||conditionalOffer?"Ingen ubetinget svensk pris":"Mangler nyere pris"}</p>}
   </div>
   <div className="min-w-0 rounded-lg bg-[#F9F7F2] p-2">
    <p className="text-xs font-semibold">🇳🇴 Norge · referanse{storageLabel(no?.product) ? ` · ${storageLabel(no.product)}` : ""}</p>
    {no?<><p className="break-words text-base font-bold leading-tight">{unit==="kg"?money(no.kg,"NOK"):money(no.unitPrice,"NOK",unit)}</p><p className="text-xs break-words">{description(no)}</p><p className="text-xs break-words text-slate-600">{compactPriceBasis(no.obs,"NO")}</p>{unit==="l"&&<p className="text-xs">{amount(no.obs.price)} NOK/pakke</p>}{no.depositLabel&&<p className="text-xs text-slate-600">{no.depositLabel}</p>}{no.obs.valid_until && <p className="text-xs text-slate-600">Til {fmtDate(no.obs.valid_until)}</p>}</>:<p className="text-sm">Mangler nyere pris</p>}
   </div>

  </div>
  {equivalent&&equivalent.kr>=1&&percent>0&&<p className="mt-1 text-xs font-semibold text-[#165D39]">Ca. {Math.floor(equivalent.kr).toLocaleString("nb-NO")} kr spart for {equivalent.quantity.toLocaleString("nb-NO")} {equivalent.unit} (lik mengde{unit==="l"?", før pant":""})</p>}
  {campaign&&<section aria-label="Lokalt kaffetilbud" className="mt-1.5 rounded-lg border border-[#E5E0D5] bg-[#F9F7F2] p-2 text-xs">
   <p className="font-bold">Lokalt tilbud · Löfbergs 450 g</p>
   <p className="text-base font-bold">{amount(campaign.obs.price)} SEK/pakke {campaign.nok!=null&&<span className="text-xs font-normal">· ca. {formatKr(campaign.nok)}</span>}</p>
   <p>{money(campaign.kg,"SEK")} · Nordby Supermarket</p>
   <p className="font-semibold">Maks {campaign.obs.max_packages} pakker per husholdning · til {fmtDate(campaign.obs.valid_until)}</p>
   <p className="text-slate-600">Ulike filterkaffevarianter. Ingen bestemt smak garanteres.</p>
   {campaign.norwegian.map(({name,obs})=><p key={obs.id} className="text-slate-600">Norsk nettilbud: {name} 450 g · {amount(obs.price)} NOK · maks {obs.max_packages} · til {fmtDate(obs.valid_until)} eller utsolgt.</p>)}
   <p className="text-slate-600">Separate tilbud med vilkår. Ikke med i ordinær spareprosent eller sortering.</p>
  </section>}
  {conditionalOffer&&<section aria-label="Svensk nettkampanje" className="mt-1.5 rounded-lg border border-[#E5E0D5] bg-[#F9F7F2] p-2 text-xs">
   <p className="font-bold">Nettilbud · {conditionalOffer.product.brand} bacon i skiver</p>
   <p className="text-sm font-bold">{amount(conditionalOffer.obs.price)} SEK · {conditionalOffer.packageDisplay}</p>
   <p>{money(conditionalOffer.kg,"SEK")} · {priceSourceLine(conditionalOffer.obs,"SE")}</p>
   <p>Til {fmtDate(conditionalOffer.obs.valid_until)} eller utsolgt · kontrollert {fmtDate(conditionalOffer.obs.confirmed_at)}</p>
   <p className="text-slate-600">Ikke lokal butikkpris eller med i spareprosenten.</p>
  </section>}
  {bundleOffers.map(offer=><div key={offer.obs.id} className="mt-1.5 rounded-lg border border-[#E5E0D5] bg-[#F9F7F2] p-2 text-xs">
   <p className="font-bold text-[#165D39]">Flerkjøp · {offer.packages} for {offer.total} SEK + {offer.pant} SEK pant</p>
   <p>{money(offer.unitPrice,"SEK","l")} før pant · {offer.litres} liter totalt</p>
   <p>Totalt inkl. pant: {amount(offer.total+offer.pant)} SEK</p>
   <p className="text-slate-600">{priceSourceLine(offer.obs,"SE")} · til {fmtDate(offer.obs.valid_until)}</p>
   <p className="text-slate-600">Velg og bland · gjelder ved kjøp av {offer.packages} flasker, så langt lageret rekker.</p>
  </div>)}
  <p className="mt-1 text-xs leading-snug text-slate-600">{differenceNote}</p>
  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 border-t border-[#F1EEE6]">
   <details className="min-w-0 flex-1 basis-[130px] open:basis-full">
    <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">Se flere priser ({alternatives.SE.length+alternatives.NO.length})</summary>
    <p className="text-xs text-slate-600">Laveste registrerte pris, ikke hele markedet. Referanse- og nettpriser kan avvike fra butikkpriser.</p>
    {equivalent&&<p className="text-xs text-slate-600">Kroneanslaget bruker samme mengde som én svensk pakke. Norsk pakningsstørrelse kan avvike; anslaget er ikke en garanti for faktisk kassabesparelse.</p>}
    {no&&<p className="text-xs text-slate-600">{priceSourceLine(no.obs,"NO")} · {fmtDate(no.obs.confirmed_at)}</p>}
    {se&&<p className="text-xs text-slate-600">{priceSourceLine(se.obs,"SE")} · {fmtDate(se.obs.confirmed_at)}</p>}
    {percent==null?<p className="text-xs text-slate-600">{group.missingReason||"Ingen prosentberegning uten nyere priser og gyldig valutakurs."}</p>:<p className="text-xs text-slate-600">Kurs {rate.date}: {formatKr(rate.value)} per 100 SEK. Norsk {unit==="l"?"literpris":"kilopris"} er prosentgrunnlaget.</p>}
    <h3 className="mt-2 text-sm font-bold">Svenske alternativer ({alternatives.SE.length})</h3>
    <ul>{alternatives.SE.map(row=><PriceRow key={row.obs.id} row={row} country="SE" description={description} unit={unit}/>)}</ul>
    <h3 className="mt-2 text-sm font-bold">Norske referanser ({alternatives.NO.length})</h3>
    <ul>{alternatives.NO.map(row=><PriceRow key={row.obs.id} row={row} country="NO" description={description} unit={unit}/>)}</ul>
    <p className="mt-1 text-xs text-slate-600">Handlelisten lagrer varen, ikke valgt butikk eller tilbudspris.</p>
   </details>
   {quick ? <AddToListButton key={quick.productId} productId={quick.productId} productName={quick.productName} compact iconOnly /> :
     se?.product?.id ? <Link to={`/produkt/${se.product.id}`} className="inline-flex min-h-[44px] items-center text-xs font-semibold text-[#165D39] underline">Se varen</Link> : null}
  </div>
 </article>;
}
