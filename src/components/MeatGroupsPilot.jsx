import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { loadAll } from "@/lib/comparisonPagination";
import { MEAT_GROUPS, MEAT_IDS, meatGroup } from "@/lib/meatGroups";
import { PANTRY_GROUPS, PANTRY_IDS, pantryGroup } from "@/lib/pantryGroups";
const groupIds=[...MEAT_IDS,...PANTRY_IDS];
const definitions=[...MEAT_GROUPS.map(g=>({...g,calculate:meatGroup,category:"Kjøtt"})),...PANTRY_GROUPS.map(g=>({...g,calculate:pantryGroup}))];
import { packageText } from "@/lib/pricing";
import GroceryGroupCard from "@/components/GroceryGroupCard";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
function description(row){
 return [row.product.brand,row.detail,row.variableWeight ? null : packageText(row.product)].filter(Boolean).join(" · ");
}
export default function MeatGroupsPilot(){
 const [data,setData]=useState(null);
 const [failed,setFailed]=useState(false);
 const tick=useTabActiveTick();
 useEffect(()=>{
  let cancelled=false;
  (async()=>{
   try{
    const [products,observations,rates]=await Promise.all([
     loadAll(base44.entities.Products,{id:{$in:groupIds}},{limit:100}),
     loadAll(base44.entities.PriceObservations,{product_id:{$in:groupIds}},{limit:200}),
     base44.entities.ExchangeRates.filter({currency:"SEK"},{sort:"-rate_date",limit:1})
    ]);
    if(!cancelled)setData({products,observations,rate:rates.items?.[0]||null});
   }catch{if(!cancelled)setFailed(true);}
  })();
  return ()=>{cancelled=true;};
 },[]);
 const cards=useMemo(()=>data?definitions.map(g=>({...g,result:g.calculate(g.key,data.products,data.observations,data.rate)})):null,[data,tick]);
 if(failed)return <p role="status" className="mt-4 text-sm text-slate-600">Kunne ikke hente varegruppene. Enkeltvarene er fortsatt tilgjengelige.</p>;
 if(!cards)return <p role="status" className="mt-4 text-sm text-slate-600">Henter flere varegrupper …</p>;
 return <>{cards.map(g=><GroceryGroupCard key={g.key} group={g.result} title={g.title} illustration={{name:g.imageName,category:g.category}} description={description} differenceNote={g.note}/>)}</>;
}
