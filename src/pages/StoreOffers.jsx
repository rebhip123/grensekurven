import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ExternalLink, Store } from "lucide-react";
import { OFFER_AREAS, OFFER_AREA_KEY, resolveOfferArea } from "@/lib/storeOfferLinks";

export default function StoreOffers(){
 const [selected,setSelected]=useState(()=>{
  try{return resolveOfferArea(localStorage.getItem(OFFER_AREA_KEY)).id;}
  catch{return OFFER_AREAS[0].id;}
 });
 const area=resolveOfferArea(selected);
 const choose=id=>{
  setSelected(id);
  try{localStorage.setItem(OFFER_AREA_KEY,id);}catch{/* Browsing works without storage. */}
 };
 return <div className="px-3 pt-2 sm:px-4">
  <Link to="/" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]"><ArrowLeft size={18} aria-hidden="true"/> Hjem</Link>
  <h1 className="text-xl font-bold text-slate-900">Tilbud og kundeaviser</h1>
  <p className="mt-1 text-sm text-slate-600">Hvor skal du handle?</p>
  <div role="group" aria-label="Handelsområde" className="mt-3 flex flex-wrap gap-2">
   {OFFER_AREAS.map(item=><button key={item.id} type="button" aria-pressed={area.id===item.id}
    onClick={()=>choose(item.id)}
    className={`min-h-[44px] rounded-full border px-3 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${area.id===item.id?"border-[#165D39] bg-[#165D39] text-white":"border-[#E5E0D5] bg-white text-slate-800"}`}>{item.name}</button>)}
  </div>
  <section aria-label={area.name} className="mt-4">
   <h2 className="text-base font-bold text-slate-900">{area.name}</h2>
   <div className="mt-2 grid grid-cols-2 gap-2">
    {area.stores.map(store=><a key={store.id} href={store.url} target="_blank" rel="noopener noreferrer" data-testid="store-offer-link"
     className="flex min-h-[112px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-[#E5E0D5] bg-white p-2 text-center focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EBF1E6] text-[#165D39]"><Store size={21} aria-hidden="true"/></span>
      <span className="min-w-0"><span className="block break-words text-sm font-bold text-slate-900">{store.name}</span><span className="mt-1 block break-words text-xs text-slate-600">{store.kind}</span></span>
      <ExternalLink size={17} className="shrink-0 text-[#165D39]" aria-hidden="true"/>
    </a>)}
   </div>
  </section>
  <p className="mt-4 text-xs leading-relaxed text-slate-600">Butikkene oppdaterer selv tilbud og vilkår. Lenkene åpnes i ny fane. Dette er ikke betalt reklame.</p>
 </div>;
}
