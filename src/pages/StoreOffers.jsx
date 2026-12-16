import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BookOpen, ExternalLink, Store, Tag } from "lucide-react";
import { base44 } from "@/api/base44Client";
import OfferRow from "@/components/OfferRow";
import { loadHomeOffers } from "@/lib/homeOffersData";
import { AREA_OFFER_PAGE_SIZE, selectAreaOffers } from "@/lib/offersView";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import { ALL_OFFER_AREAS, OFFER_AREAS, OFFER_AREA_KEY, resolveOfferAreaSelection } from "@/lib/storeOfferLinks";

export default function StoreOffers(){
 const navigate = useNavigate();
 const [params,setParams]=useSearchParams();
 const [rememberedArea,setRememberedArea]=useState(()=>{
  try{return resolveOfferAreaSelection(localStorage.getItem(OFFER_AREA_KEY));}
  catch{return OFFER_AREAS[0].id;}
 });
 const selected=resolveOfferAreaSelection(params.get("omrade")||rememberedArea);
 const directory=params.get("visning")==="kundeaviser";
 const storeId=params.get("butikk")||null;
 const [data,setData]=useState(null);
 const [error,setError]=useState(false);
 const [retry,setRetry]=useState(0);
 const [expanded,setExpanded]=useState(false);
 const tick=useTabActiveTick();
 const area=OFFER_AREAS.find(item=>item.id===selected);
 const allAreas=selected===ALL_OFFER_AREAS;
 const visibleAreas=allAreas?OFFER_AREAS:[area];
 const choose=id=>{
  setRememberedArea(id);
  const next=new URLSearchParams(params);
  next.set("omrade",id);
  next.delete("butikk");
  setParams(next,{replace:true});
  setExpanded(false);
  try{localStorage.setItem(OFFER_AREA_KEY,id);}catch{/* Browsing works without storage. */}
 };
 const chooseView=showDirectory=>{
  const next=new URLSearchParams(params);
  if(showDirectory)next.set("visning","kundeaviser");else next.delete("visning");
  setParams(next,{replace:true});
 };
 const chooseStore=id=>{
  const next=new URLSearchParams(params);
  if(id)next.set("butikk",id);else next.delete("butikk");
  setParams(next,{replace:true});
  setExpanded(false);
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

 // Same eligibility and terms as the home offers. The independent store
 // directory is available regardless of the registered-offer feed.
 const offers=useMemo(()=>data?selectAreaOffers({
  observations:data.observations,productsById:data.productsById,rate:data.rate,
  areaId:selected,storeId,expanded,now:new Date(),
 }):null,[data,selected,storeId,expanded,tick]);
 const items=offers?.items||[];
 const tabClass=active=>`flex min-h-[44px] min-w-0 items-center justify-center gap-1.5 rounded-lg px-1 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] ${active?"bg-[#165D39] text-white":"text-slate-700 hover:bg-[#F9F7F2]"}`;
 return <div className="px-2 pt-2 sm:px-4">
  <h1 className="text-xl font-bold tracking-tight text-slate-900">Tilbud</h1>
  <div className="mt-2">
   <p className="text-xs font-semibold text-slate-600">Hvor skal du handle?</p>
   <div role="group" aria-label="Handelsområde" className="mt-1 grid grid-cols-2 gap-1.5 min-[360px]:grid-cols-3">
    {[...OFFER_AREAS,{id:ALL_OFFER_AREAS,name:"Alle områder"}].map(item=><button key={item.id} type="button" aria-pressed={selected===item.id}
     onClick={()=>choose(item.id)}
     className={`min-h-[44px] min-w-0 rounded-xl border px-1 py-1 break-words text-[13px] font-semibold leading-tight min-[360px]:text-xs min-[400px]:text-[13px] focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${selected===item.id?"border-[#165D39] bg-[#EBF1E6] text-[#165D39]":"border-[#E5E0D5] bg-white text-slate-800"}`}>{item.name}</button>)}
   </div>
  </div>
  <div role="group" aria-label="Tilbudsvisning" data-testid="offer-view-switch" className="mt-2 grid grid-cols-2 gap-1 rounded-xl border border-[#E5E0D5] bg-white p-0.5">
   <button type="button" aria-pressed={!directory} onClick={()=>chooseView(false)} className={tabClass(!directory)}><Tag size={16} aria-hidden="true"/>Aktuelle tilbud</button>
   <button type="button" aria-pressed={directory} onClick={()=>chooseView(true)} className={tabClass(directory)}><BookOpen size={16} aria-hidden="true"/>Kundeaviser</button>
  </div>
  <section hidden={directory} aria-labelledby="registered-offer-title" data-testid="area-registered-offers" className="mt-2">
   <h2 id="registered-offer-title" className="sr-only">Registrerte tilbud</h2>
   {offers&&offers.stores.length>1&&<label className="flex min-h-[44px] min-w-0 items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-2">
    <span className="text-xs font-semibold text-slate-600">Butikk</span>
    <select aria-label="Filtrer tilbud på butikk" value={offers.selectedStoreId||""} onChange={event=>chooseStore(event.target.value)}
      className="min-h-[44px] min-w-0 flex-1 bg-transparent text-sm font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <option value="">Alle butikker</option>
      {offers.stores.map(store=><option key={store.id} value={store.id}>{store.label}</option>)}
    </select>
   </label>}
   {data===null&&!error&&<p role="status" className="rounded-xl border border-[#E5E0D5] bg-white p-3 text-sm text-slate-600">Henter tilbud …</p>}
   {error&&<div role="status" className="rounded-xl border border-[#E5E0D5] bg-white p-3">
    <p className="text-sm text-slate-600">Kunne ikke hente tilbud akkurat nå.</p>
    <div className="mt-1 flex flex-wrap gap-2">
     <button type="button" onClick={()=>setRetry(n=>n+1)} className="min-h-[44px] rounded-lg bg-[#EBF1E6] px-3 text-sm font-bold text-[#165D39]">Prøv igjen</button>
     <button type="button" onClick={()=>chooseView(true)} className="min-h-[44px] px-2 text-sm font-semibold text-[#165D39]">Åpne kundeaviser</button>
    </div>
   </div>}
   {offers&&items.length>0&&<>
    <p data-testid="area-offer-count" className="mb-1 mt-1.5 text-xs font-medium text-slate-600">{offers.total} gjeldende tilbud{allAreas?"":" i "+area.name}</p>
    <div className="space-y-1.5">
     {items.map(({obs,view,product})=><OfferRow key={obs.id} obs={obs} view={view} product={product} onClick={()=>navigate(product?`/produkt/${product.id}`:"/sok")}/>)}
    </div>
    {offers.hasMore&&<button type="button" onClick={()=>setExpanded(true)} className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#165D39] bg-white px-2 text-sm font-bold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Se alle {offers.total} tilbud</button>}
    {expanded&&offers.total>AREA_OFFER_PAGE_SIZE&&<button type="button" onClick={()=>setExpanded(false)} className="mt-2 min-h-[44px] rounded-lg px-2 text-sm font-bold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Vis færre</button>}
    {offers.hasMore&&<p className="mt-1 text-xs text-center text-slate-600">Viser {items.length} av {offers.total} tilbud</p>}
   </>}
   {offers&&items.length===0&&<div className="rounded-xl border border-[#E5E0D5] bg-white p-3">
    <p className="text-sm font-medium text-slate-800">{allAreas?"Ingen gjeldende tilbud registrert akkurat nå.":`Ingen gjeldende tilbud registrert i ${area.name} akkurat nå.`}</p>
    <p className="mt-1 text-xs text-slate-600">Butikken kan fortsatt ha egne tilbud i kundeavisen.</p>
    <div className="mt-1 flex flex-wrap gap-x-2">
     <button type="button" onClick={()=>chooseView(true)} className="min-h-[44px] rounded-lg bg-[#EBF1E6] px-3 text-sm font-bold text-[#165D39]">Åpne kundeaviser</button>
     {!allAreas&&<button type="button" onClick={()=>choose(ALL_OFFER_AREAS)} className="min-h-[44px] px-2 text-sm font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Se tilbud i alle områder</button>}
    </div>
   </div>}
   {offers&&!error&&items.length>0&&<p className="mt-3 text-xs text-slate-600">Registrerte tilbud dekker ikke hele butikkens utvalg.</p>}
  </section>
  <section hidden={!directory} id="kundeaviser" aria-labelledby="offer-directory-title" className="mt-2">
   <h2 id="offer-directory-title" className="sr-only">Kundeaviser og butikksider</h2>
   {visibleAreas.map(group=><section key={group.id} aria-label={group.name} className="mt-2">
    <h3 className="mb-1 text-xs font-bold text-slate-600">{group.name}</h3>
    <div className="space-y-1.5">
     {group.stores.map(store=><a key={store.id} href={store.url} target="_blank" rel="noopener noreferrer" data-testid="store-offer-link"
       className="flex min-h-[52px] min-w-0 items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white p-2 text-left focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EBF1E6] text-[#165D39]"><Store size={18} aria-hidden="true"/></span>
      <span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold leading-tight text-slate-900">{store.name}</span><span className="block break-words text-xs text-slate-600">{store.kind}</span></span>
      <ExternalLink size={16} className="shrink-0 text-[#165D39]" aria-hidden="true"/>
     </a>)}
    </div>
   </section>)}
   <p className="mt-3 text-xs leading-tight text-slate-600">Butikkenes egne sider åpnes i en ny fane. Ikke betalt reklame.</p>
  </section>
 </div>;
}
