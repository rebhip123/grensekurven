import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { loadReviewedRows } from "@/lib/comparisonPagination";
import { MINCE_IDS, minceGroup } from "@/lib/minceGroup";
import { MEAT_GROUPS, MEAT_IDS, meatGroup } from "@/lib/meatGroups";
import { DRINK_DISPLAY_GROUPS, DRINK_IDS, drinkGroup } from "@/lib/drinkGroups";
import { PANTRY_GROUPS, PANTRY_IDS, pantryGroup } from "@/lib/pantryGroups";
import { COFFEE_CAMPAIGN_ID, reviewedCoffeeCampaign } from "@/lib/coffeeCampaign";
import { borderGroupResult } from "@/lib/borderGroupView";
import { visibleGroceryGroups } from "@/lib/groceryGroupView";
import { packageText } from "@/lib/pricing";
import GroceryGroupCard from "@/components/GroceryGroupCard";
import SimilarUseCard from "@/components/SimilarUseCard";
import { SIMILAR_IDS, SIMILAR_GROUPS, similarUseGroup } from "@/lib/similarUseGroups";
import ColaLocalOfferCard from "@/components/ColaLocalOfferCard";
import { COLA_OFFER_ID, COLA_OFFER_DEFINITION, reviewedColaOffer } from "@/lib/colaLocalOffer";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

function description(row){
 return [row.product.brand,row.detail,row.variableWeight ? null : (row.packageDisplay || packageText(row.product))].filter(Boolean).join(" · ");
}
function minceDescription(row){
 return [row.product.brand,row.fat==null?"Fett ikke oppgitt":row.fat+" % fett",row.organic?"Økologisk":null,row.detail,packageText(row.product)].filter(Boolean).join(" · ");
}
const groupIds=[...new Set([...MINCE_IDS,...MEAT_IDS,...PANTRY_IDS,...DRINK_IDS])];
const loadedIds=[...groupIds,COFFEE_CAMPAIGN_ID];
const aliases={
 mince:["nötfärs","storfe","kjøttdeig"],
 diced:["bacontärningar","tärnat bacon","tärnad bacon","bacon"],sliced:["skivat bacon","bacon"],turkeyBacon:["kalkonbacon","kalkunbacon","bacon"],
 chicken:["kycklingfilé","kycklingbryst","kyllingbryst"],
 oats:["havregryn","gryn"],jarlsberg:["gulost","ost"],
 coffee:["bryggkaffe","kaffe","löfbergs","kharisma","mellanrost"],philadelphia:["ost","kremost","ferskost","färskost"],feta:["ost","feta"],mozzarella:["ost","mozzarella","revet ost","riven ost","pizzaost"],pepsi:["brus","cola","pepsi"],original:["brus","cola","coca cola"],zero:["brus","cola","coca cola","sukkerfri"],sprite:["brus","sitrus","sitron lime"],exoticZero:["brus","fanta","exotic","sukkerfri"],tonicZero:["schweppes","tonic","sukkerfri"],monsterOriginal:["monster","energidrikk","green"],monsterWhite:["monster","energidrikk","ultra","sukkerfri"]
};
const definitions=[
 {key:"mince",title:"Kjøttdeig av storfe",imageName:"Kjøttdeig",category:"Kjøtt",calculate:(_key,p,o,r,n)=>minceGroup(p,o,r,n),describe:minceDescription,note:"Ulike fettprosenter, kjøttandel, merker og pakninger. Pris per kg av varen, ikke rent kjøtt."},
 ...MEAT_GROUPS.map(g=>({...g,calculate:meatGroup,category:"Kjøtt",describe:description})),
 ...PANTRY_GROUPS.map(g=>({...g,calculate:pantryGroup,describe:description})),
 ...DRINK_DISPLAY_GROUPS.map(g=>({...g,calculate:drinkGroup,describe:description}))
].map(g=>({...g,aliases:[...(aliases[g.baseKey||g.key]||[]),...(g.aliases||[])]}));
const categories=["Kjøtt","Meieri","Drikke","Kaffe","Tørrvarer","Godteri"];
export default function MeatGroupsPilot({initialQuery=""}){
 const [data,setData]=useState(null);
 const [failed,setFailed]=useState(false);
 const [similarData,setSimilarData]=useState(null);
 const [colaData,setColaData]=useState(null);
 const [query,setQuery]=useState(initialQuery);
 const [category,setCategory]=useState("");
 const [sort,setSort]=useState("saving");
 const [direction,setDirection]=useState("");
 const [localOnly,setLocalOnly]=useState(false);
 const tick=useTabActiveTick();
 useEffect(()=>{
  let cancelled=false;
  (async()=>{
   try{
    const [products,observations,rates]=await Promise.all([
     loadReviewedRows(base44.entities.Products,"id",loadedIds,{limit:100}),
     loadReviewedRows(base44.entities.PriceObservations,"product_id",loadedIds,{limit:200}),
     base44.entities.ExchangeRates.filter({currency:"SEK"},{sort:"-rate_date",limit:1})
    ]);
    if(!cancelled)setData({products,observations,rate:rates.items?.[0]||null});
    // Optional reviewed offers must not block the existing catalogue or each other.
    if(cancelled)return;
    const colaRead=Promise.all([loadReviewedRows(base44.entities.Products,"id",[COLA_OFFER_ID],{limit:100}),loadReviewedRows(base44.entities.PriceObservations,"product_id",[COLA_OFFER_ID],{limit:200})]).then(([products,observations])=>{if(!cancelled)setColaData({products,observations});}).catch(()=>{if(!cancelled)setColaData({failed:true});});
    try{
     const [sp,so]=await Promise.all([loadReviewedRows(base44.entities.Products,"id",SIMILAR_IDS,{limit:100}),loadReviewedRows(base44.entities.PriceObservations,"product_id",SIMILAR_IDS,{limit:200})]);
     if(!cancelled)setSimilarData({products:sp,observations:so});
    }catch{if(!cancelled)setSimilarData({failed:true});}
    await colaRead;
   }catch{if(!cancelled)setFailed(true);}
  })();
  return ()=>{cancelled=true;};
 },[]);
 const cards=useMemo(()=>{
  if(!data)return null;
  const now=new Date();
  const coffeeCampaign=reviewedCoffeeCampaign(data.products,data.observations,data.rate,now);
  const all=definitions.map(g=>({...g,result:{...g.calculate(g.key,data.products,data.observations,data.rate,now),coffeeCampaign:g.key==="coffee"?coffeeCampaign:null}}));
  return localOnly?all.map(g=>({...g,result:borderGroupResult(g.result,now)})).filter(g=>g.result.se||g.result.coffeeCampaign):all;
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[data,tick,localOnly]);
 const shown=useMemo(()=>visibleGroceryGroups(cards,{query,category,sort,direction}),[cards,query,category,sort,direction]);
 const similarShown=useMemo(()=>{
  if(!data||!similarData||similarData.failed||direction)return [];
  const now=new Date();
  const list=SIMILAR_GROUPS.map(g=>({...g,result:similarUseGroup(g.key,similarData.products,similarData.observations,data.rate,now)})).filter(g=>g.result.no&&g.result.SE.length);
  return visibleGroceryGroups(list,{query,category,sort:"name"});
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[data,similarData,query,category,direction,tick]);
 const colaShown=useMemo(()=>{
  if(!colaData||colaData.failed||direction)return null;
  const offer=reviewedColaOffer(colaData.products,colaData.observations,new Date());
  return offer&&visibleGroceryGroups([{...COLA_OFFER_DEFINITION,result:offer}],{query,category,sort:"name"}).length?offer:null;
 },[colaData,query,category,direction,tick]);
 if(failed)return <p role="status" className="mt-4 text-sm text-slate-600">Kunne ikke hente varegruppene. Enkeltvarene er fortsatt tilgjengelige.</p>;
 if(!cards)return <p role="status" className="mt-4 text-sm text-slate-600">Henter varegrupper …</p>;
 return <section aria-label="Samlede varegrupper" className="mt-2 min-w-0">
  <input type="search" aria-label="Søk i varegrupper" placeholder="Søk etter varegruppe" value={query} maxLength={80} onChange={e=>setQuery(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-[#E5E0D5] bg-white px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"/>
  <div role="group" aria-label="Varegruppekategori" className="mt-2 flex min-w-0 gap-1.5 overflow-x-auto pb-1">
   {["",...categories].map(cat=><button key={cat} type="button" aria-pressed={cat===category} onClick={()=>setCategory(cat)} className={`min-h-[44px] shrink-0 rounded-full border px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] ${cat===category?"border-[#165D39] bg-[#EBF1E6] text-[#165D39]":"border-[#E5E0D5] bg-white text-slate-700"}`}>{cat||"Alle"}</button>)}
  </div>
  <div role="group" aria-label="Svensk prisdekning" className="mt-1 grid grid-cols-2 gap-1.5">
   {[[false,"Alle svenske priser"],[true,"Nordby og Svinesund"]].map(([value,label])=><button key={label} type="button" aria-pressed={localOnly===value} onClick={()=>setLocalOnly(value)} className={`min-h-[44px] rounded-lg border px-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] ${localOnly===value?"border-[#165D39] bg-[#EBF1E6] text-[#165D39]":"border-[#E5E0D5] bg-white text-slate-700"}`}>{label}</button>)}
  </div>
  {localOnly&&<p className="mt-1 text-xs text-slate-600">Kun dokumenterte lokale priser. Nettpriser og kjedereferanser er utelatt.</p>}
  <p role="status" className="mt-1 text-xs text-slate-600">{shown.length} av {cards.length} ordinære varegrupper{similarShown.length+(colaShown?1:0)>0?` · ${similarShown.length+(colaShown?1:0)} lignende varer og tilbud`:""}</p>
  <details className="mt-1 rounded-xl border border-[#E5E0D5] bg-white px-2">
   <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
    <span>Sorter og filtrer{direction || sort!=="saving" ? " · aktivt" : ""}</span><span aria-hidden="true">⌄</span>
   </summary>
  <div className="grid min-w-0 grid-cols-2 gap-1.5 pb-2">
   <select aria-label="Filtrer etter prisforskjell" value={direction} onChange={e=>setDirection(e.target.value)} className="min-h-[44px] min-w-0 w-full rounded-lg border border-[#E5E0D5] bg-white px-2 text-sm">
    <option value="">Alle priser</option><option value="sweden">Sverige billigst</option><option value="norway">Norsk ref. billigst</option><option value="similar">Omtrent lik pris</option><option value="unknown">Mangler grunnlag</option>
   </select>
   <select aria-label="Sorter varegrupper" value={sort} onChange={e=>setSort(e.target.value)} className="min-h-[44px] min-w-0 w-full rounded-lg border border-[#E5E0D5] bg-white px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
    <option value="saving">Spar mest (%)</option><option value="package">Spar mest (kr)</option><option value="name">Navn A–Å</option>
   </select>
  </div>
  {sort==="package"&&<p className="text-xs text-slate-600">Anslag for samme mengde som én svensk pakke, før eventuell pant. Veievarer uten fast pakning rangeres sist.</p>}
  </details>
  {(direction || sort!=="saving")&&<p className="mt-1 break-words text-xs text-slate-600">Viser: {({"":"Alle priser",sweden:"Sverige billigst",norway:"Norsk ref. billigst",similar:"Omtrent lik pris",unknown:"Mangler grunnlag"})[direction]} · {({saving:"Spar mest (%)",package:"Spar mest (kr)",name:"Navn A–Å"})[sort]}{sort==="package"?" · Lik mengde, før pant":""}</p>}
  {shown.length===0&&similarShown.length===0&&!colaShown&&(!similarData||!colaData)&&!direction&&<p role="status" className="mt-2 text-xs text-slate-600">Henter separate tilbud …</p>}
  {shown.length===0&&similarShown.length===0&&!colaShown&&((similarData&&colaData)||direction)&&<div className="mt-2 rounded-xl border border-[#E5E0D5] bg-white p-3"><p className="text-sm">Ingen varegrupper passer søket.</p><button type="button" onClick={()=>{setQuery("");setCategory("");setLocalOnly(false);setDirection("");}} className="min-h-[44px] text-sm font-bold text-[#165D39] underline">Vis alle varegrupper</button></div>}
  <div className="grid min-w-0 gap-1 lg:grid-cols-2">
   {shown.map(g=><GroceryGroupCard key={g.key} group={g.result} title={g.title} illustration={{name:g.imageName,category:g.category}} description={g.describe} differenceNote={g.note}/>)}
  </div>
  {similarData?.failed&&!direction&&<p role="status" className="text-xs text-slate-600">Kunne ikke hente de separate tilbudssammenligningene.</p>}
  {colaData?.failed&&!direction&&<p role="status" className="text-xs text-slate-600">Kunne ikke hente det lokale brettilbudet.</p>}
  {colaShown&&<section aria-label="Lokalt brettilbud" className="mt-3"><h2 className="text-sm font-bold">Lokalt tilbud</h2><ColaLocalOfferCard offer={colaShown}/></section>}
  {similarShown.length>0&&<section aria-label="Separate tilbudssammenligninger" className="mt-3"><h2 className="text-sm font-bold">Lignende varer og tilbud ({similarShown.length})</h2><p className="text-xs text-slate-600">Ikke med i ordinær spareliste.</p><div className="grid min-w-0 gap-1 lg:grid-cols-2">{similarShown.map(g=><SimilarUseCard key={g.key} definition={g} result={g.result}/>)}</div></section>}
 </section>;
}
