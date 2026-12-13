import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { loadAll } from "@/lib/comparisonPagination";
import { MINCE_IDS, minceGroup } from "@/lib/minceGroup";
import { priceSourceLine } from "@/lib/priceLabels";
import { formatKr, fmtDate, packageText } from "@/lib/pricing";
import ProductThumb from "@/components/ProductThumb";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

const illustration={name:"Kjøttdeig",category:"Kjøtt"};
const money=(n,c)=>Number(n).toLocaleString("nb-NO",{minimumFractionDigits:2,maximumFractionDigits:2})+" "+c+"/kg";
function description(row){
 return [row.product.brand,row.fat==null?"Fett ikke oppgitt":row.fat+" % fett",row.organic?"Økologisk":null,packageText(row.product)].filter(Boolean).join(" · ");
}
function PriceRow({row,country}){
 return <li className="flex items-start justify-between gap-2 border-t border-[#E5E0D5] py-2">
   <div className="min-w-0">
     <p className="text-sm font-semibold break-words">{row.product.name}</p>
     <p className="text-xs text-slate-600">{description(row)}</p>
     <p className="text-xs text-slate-600">{priceSourceLine(row.obs,country)} · {fmtDate(row.obs.confirmed_at)}</p>
     {row.obs.valid_until && <p className="text-xs text-slate-600">Til og med {fmtDate(row.obs.valid_until)}</p>}
     <p className="text-xs text-slate-600">{Number(row.obs.price).toLocaleString("nb-NO")} {row.obs.currency}{row.obs.price_basis==="unit"?"/kg":" per pakke"}</p>
   </div>
   <strong className="shrink-0 text-sm">{money(row.kg,row.obs.currency)}</strong>
 </li>;
}
export default function MinceGroupPilot(){
 const [data,setData]=useState(null);
 const [failed,setFailed]=useState(false);
 const tick=useTabActiveTick();
 useEffect(()=>{
  let cancelled=false;
  (async()=>{
   try{
    const [products,observations,rates]=await Promise.all([
      loadAll(base44.entities.Products,{id:{$in:MINCE_IDS}},{limit:100}),
      loadAll(base44.entities.PriceObservations,{product_id:{$in:MINCE_IDS}},{limit:200}),
      base44.entities.ExchangeRates.filter({currency:"SEK"},{sort:"-rate_date",limit:1})
    ]);
    if(!cancelled)setData({products,observations,rate:rates.items?.[0]||null});
   }catch{if(!cancelled)setFailed(true);}
  })();
  return ()=>{cancelled=true;};
 },[]);
 const group=useMemo(()=>data?minceGroup(data.products,data.observations,data.rate):null,[data,tick]);
 if(failed)return <p role="status" className="mt-4 text-sm text-slate-600">Kunne ikke hente varegruppen. Enkeltvarene er fortsatt tilgjengelige.</p>;
 if(!group)return <p role="status" className="mt-4 text-sm text-slate-600">Henter kjøttdeig …</p>;
 const {no,se,seNok,percent,alternatives,rate}=group;
 return <article className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-3 text-slate-900">
  <div className="flex items-center gap-3">
   <ProductThumb product={illustration} size={72} alt="Illustrasjon av kjøttdeig"/>
   <div className="min-w-0">
    <h2 className="text-lg font-bold">Kjøttdeig av storfe</h2>
    <p className="text-xs text-slate-600">Illustrasjonsbilde · tilsvarende varer</p>
    {percent!=null && <p className="mt-1 text-sm font-bold text-[#165D39]">{percent===0?"Omtrent samme kilopris":percent>0?"Ca. "+percent+" % lavere i Sverige":"Ca. "+Math.abs(percent)+" % dyrere i Sverige"}</p>}
   </div>
  </div>
  <div className="mt-3 grid grid-cols-2 gap-2">
   <div className="min-w-0 rounded-xl bg-[#F1EEE6] p-2">
    <p className="text-xs font-semibold">🇳🇴 Norsk referanse</p>
    {no?<><p className="text-base font-bold">{money(no.kg,"NOK")}</p><p className="text-xs break-words">{description(no)}</p><p className="text-xs text-slate-600">{priceSourceLine(no.obs,"NO")} · {fmtDate(no.obs.confirmed_at)}</p></>:<p className="text-sm">Mangler nyere pris</p>}
   </div>
   <div className="min-w-0 rounded-xl border border-[#165D39] p-2">
    <p className="text-xs font-semibold">🇸🇪 Laveste registrerte pris</p>
    {se?<><p className="text-base font-bold">{money(se.kg,"SEK")}</p>{seNok!=null&&<p className="text-xs">Ca. {formatKr(seNok)}/kg</p>}<p className="text-xs break-words">{description(se)}</p><p className="text-xs text-slate-600">{priceSourceLine(se.obs,"SE")} · {fmtDate(se.obs.confirmed_at)}</p></>:<p className="text-sm">Mangler nyere pris</p>}
   </div>
  </div>
  <p className="mt-2 text-xs text-slate-600">Ulike fettprosenter, merker og pakninger. Ikke identiske varer. Laveste av de kontrollerte registreringene, ikke hele markedet. Kjedereferanser er ikke lokale butikkpriser.</p>
  {percent==null&&<p className="mt-1 text-xs text-slate-600">Ingen prosentberegning uten nyere priser og gyldig valutakurs.</p>}
  {percent!=null&&<p className="mt-1 text-xs text-slate-600">Kurs {rate.date}: {formatKr(rate.value)} per 100 SEK. Norsk kilopris er prosentgrunnlaget.</p>}
  <details className="mt-2">
   <summary className="min-h-[44px] cursor-pointer py-3 text-sm font-bold text-[#165D39]">Se svenske alternativer ({alternatives.SE.length})</summary>
   <ul>{alternatives.SE.map(row=><PriceRow key={row.obs.id} row={row} country="SE"/>)}</ul>
  </details>
  <details>
   <summary className="min-h-[44px] cursor-pointer py-3 text-sm font-bold text-[#165D39]">Se norske referanser ({alternatives.NO.length})</summary>
   <ul>{alternatives.NO.map(row=><PriceRow key={row.obs.id} row={row} country="NO"/>)}</ul>
  </details>
 </article>;
}
