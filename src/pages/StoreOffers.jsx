import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, ExternalLink, Store, Tag } from "lucide-react";
import { base44 } from "@/api/base44Client";
import OfferRow from "@/components/OfferRow";
import { loadHomeOffers } from "@/lib/homeOffersData";
import { selectOffers } from "@/lib/offersView";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import { ALL_OFFER_AREAS, OFFER_AREAS, OFFER_AREA_KEY, offersForArea, resolveOfferAreaSelection } from "@/lib/storeOfferLinks";

const INITIAL_LIMIT = 4;

export default function StoreOffers(){
 const navigate = useNavigate();
 const [selected,setSelected]=useState(()=>{
  try{return resolveOfferAreaSelection(localStorage.getItem(OFFER_AREA_KEY));}
  catch{return OFFER_AREAS[0].id;}
 });
 const [data,setData]=useState(null);
 const [error,setError]=useState(false);
 const [retry,setRetry]=useState(0);
 const [expanded,setExpanded]=useState(false);
 const tick=useTabActiveTick();
 const area=OFFER_AREAS.find(item=>item.id===selected);
 const allAreas=selected===ALL_OFFER_AREAS;
 const visibleAreas=allAreas?OFFER_AREAS:[area];
 const choose=id=>{
  setSelected(id);
  setExpanded(false);
  try{localStorage.setItem(OFFER_AREA_KEY,id);}catch{/* Browsing works without storage. */}
 };

 useEffect(()=>{
  let cancelled=false;
  setError(false);
  setData(null);
  loadHomeOffers(base44.entities).then(result=>{
   if(!cancelled)setData(result);
  }).catch(()=>{if(!cancelled)setError(true);});
  return ()=>{cancelled=true;};
 },[retry]);

 // Same eligibility, price and date guards as the home offers. The directory
 // is still accessible even when the registered-offer feed fails.
 const offers=useMemo(()=>data?selectOffers({
  observations:offersForArea(data.observations,selected),
  productsById:data.productsById,
  rate:data.rate,
  now:new Date(),
  expandAll:expanded || !allAreas,
 }):null,[data,selected,expanded,allAreas,tick]);
 const items=offers?(expanded?offers.items:offers.items.slice(0,INITIAL_LIMIT)):[];
 return <div className="px-2 pt-2 sm:px-4">
  <Link to="/" className="inline-flex min-h-[44px] items-center gap-2 px-1 text-sm font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]"><ArrowLeft size={18} aria-hidden="true"/> Hjem</Link>
  <h1 className="text-xl font-bold tracking-tight text-slate-900">Tilbud og kundeaviser</h1>
  <div className="mt-2">
   <p className="text-sm font-medium text-slate-600">Hvor skal du handle?</p>
   <div role="group" aria-label="Handelsområde" className="mt-1.5 grid grid-cols-2 gap-1.5 min-[360px]:grid-cols-3">
    {[...OFFER_AREAS,{id:ALL_OFFER_AREAS,name:"Alle områder"}].map(item=><button key={item.id} type="button" aria-pressed={selected===item.id}
     onClick={()=>choose(item.id)}
     className={`min-h-[44px] min-w-0 rounded-xl border px-1 py-1 break-words text-[13px] font-semibold leading-tight min-[360px]:text-xs min-[400px]:text-[13px] focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${selected===item.id?"border-[#165D39] bg-[#165D39] text-white":"border-[#E5E0D5] bg-white text-slate-800"}`}>{item.name}</button>)}
   </div>
  </div>

  <section aria-labelledby="registered-offer-title" data-testid="area-registered-offers" className="mt-4">
   <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1">
    <h2 id="registered-offer-title" className="flex items-center gap-1.5 text-base font-bold text-slate-900"><Tag size={18} className="text-[#165D39]" aria-hidden="true"/> Registrerte tilbud</h2>
    <a href="#kundeaviser" className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39] min-[360px]:text-sm">Kundeaviser <BookOpen size={15} aria-hidden="true"/></a>
   </div>
   {data===null&&!error&&<p role="status" className="rounded-xl border border-[#E5E0D5] bg-white p-3 text-sm text-slate-600">Henter tilbud …</p>}
   {error&&<div role="status" className="rounded-xl border border-[#E5E0D5] bg-white p-3">
    <p className="text-sm text-slate-600">Kunne ikke hente tilbud akkurat nå.</p>
    <button type="button" onClick={()=>setRetry(n=>n+1)} className="mt-1 min-h-[44px] rounded-lg bg-[#EBF1E6] px-3 text-sm font-bold text-[#165D39]">Prøv igjen</button>
   </div>}
   {offers&&items.length>0&&<>
    <div className="space-y-1.5">
     {items.map(({obs,view,product})=><OfferRow key={obs.id} obs={obs} view={view} product={product} onClick={()=>navigate(product?`/produkt/${product.id}`:"/sok")}/>)}
    </div>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2">
     <p className="text-xs text-slate-600">{items.length===offers.total?`${offers.total} gjeldende tilbud.`:`Viser ${items.length} av ${offers.total} gjeldende tilbud.`}</p>
     {!expanded&&offers.total>items.length&&<button type="button" onClick={()=>setExpanded(true)} className="min-h-[44px] rounded-lg px-2 text-sm font-bold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Se alle {offers.total} tilbud</button>}
     {expanded&&offers.total>INITIAL_LIMIT&&<button type="button" onClick={()=>setExpanded(false)} className="min-h-[44px] rounded-lg px-2 text-sm font-bold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Vis færre</button>}
    </div>
   </>}
   {offers&&items.length===0&&<div className="rounded-xl border border-[#E5E0D5] bg-white p-3">
    <p className="text-sm font-medium text-slate-800">{allAreas?"Ingen gjeldende tilbud registrert akkurat nå.":`Ingen gjeldende tilbud registrert i ${area.name} akkurat nå.`}</p>
    <p className="mt-1 text-xs text-slate-600">Se butikkens egen kundeavis nedenfor.</p>
    {!allAreas&&<button type="button" onClick={()=>choose(ALL_OFFER_AREAS)} className="mt-1 min-h-[44px] text-sm font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Se tilbud i alle områder</button>}
   </div>}
  </section>
  <section id="kundeaviser" aria-labelledby="offer-directory-title" className="mt-4 scroll-mt-4">
   <h2 id="offer-directory-title" className="flex items-center gap-1.5 text-base font-bold text-slate-900"><BookOpen size={18} className="text-[#165D39]" aria-hidden="true"/> Kundeaviser og butikksider</h2>
   {visibleAreas.map(group=><section key={group.id} aria-label={group.name} className="mt-2">
    <h3 className="text-sm font-semibold text-slate-700">{group.name}</h3>
    <div className="mt-1 space-y-1.5">
     {group.stores.map(store=><a key={store.id} href={store.url} target="_blank" rel="noopener noreferrer" data-testid="store-offer-link"
       className="flex min-h-[60px] min-w-0 items-center gap-2.5 rounded-xl border border-[#E5E0D5] bg-white p-2.5 text-left focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EBF1E6] text-[#165D39]"><Store size={20} aria-hidden="true"/></span>
      <span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold text-slate-900">{store.name}</span><span className="block break-words text-xs text-slate-600">{store.kind}</span></span>
      <ExternalLink size={17} className="shrink-0 text-[#165D39]" aria-hidden="true"/>
     </a>)}
    </div>
   </section>)}
   <p className="mt-3 text-xs leading-relaxed text-slate-600">Butikkenes egne sider åpnes i ny fane. Utvalget av registrerte tilbud er ikke komplett. Dette er ikke betalt reklame.</p>
  </section>
 </div>;
}
