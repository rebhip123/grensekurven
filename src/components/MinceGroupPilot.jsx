import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { loadAll } from "@/lib/comparisonPagination";
import { MINCE_IDS, minceGroup } from "@/lib/minceGroup";
import { packageText } from "@/lib/pricing";
import GroceryGroupCard from "@/components/GroceryGroupCard";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

const illustration={name:"Kjøttdeig",category:"Kjøtt"};
function description(row){
 return [row.product.brand,row.fat==null?"Fett ikke oppgitt":row.fat+" % fett",row.organic?"Økologisk":null,packageText(row.product)].filter(Boolean).join(" · ");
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
 return <GroceryGroupCard group={group} title="Kjøttdeig av storfe" illustration={illustration} description={description} differenceNote="Ulike fettprosenter, merker og pakninger. Ikke identiske varer." />;
}
