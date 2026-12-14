import { campaignStatus, freshnessStatus, rateGuard, convertSekToNok, sideUnitPrice } from "./pricing.js";

// Separate reviewed similar-use comparisons, not exact matches or ordinary rankings.
// NO identity and observation IDs were reported by the owner after approved creation.
// Full live field values are validated on read, never inferred from missing fields.
const oda="6adcd4d57ea641c2daf52b2c",nordby="6addf2a324ba790c4ed98a82",svin="6addf2a70bac1ab660d132bf";
const nurl="https://www.nordbysupermarket.se/ukens-tilbud",surl="https://www.maximatsvinesund.se/ukens-tilbud";
const rows={
 cheese:[
 ["6b1be3f4cce23353a45a412f","6b1be3f4291d234777b578ba","NO","Gulost Original","Synnøve Finden",1,"kg",true,false,"oda","4969","https://oda.com/no/products/4969-synnove-finden-gulost/","Gulost Original, ca. 1 kg, variabel vekt",oda,"Oda",109,"unit","regular",null,null,null],
 ["6af15455262933aa958af54a","6b163deeb379e39c78c7e523","SE","Gouda/Edamer","Goda Ostar",1,"kg",true,true,"store_offers","nordby-supermarket:gouda/edamer:goda ostar, bit",nurl,"Goda Ostar, bit",nordby,"Nordby Supermarket",59.95,"unit","offer","2026-12-13",null,null],
 ["6ae819d936e32d785efb1fb7","6b163df21aac56a7134abca2","SE","Gouda/Edamer","Längta",900,"g",false,true,"store_offers","maximat-svinesund:gouda/edamer:längta, 900 g",surl,"Längta, 900 g",svin,"MaxiMat Svinesund",59.95,"package","offer","2026-12-20",null,null],
 ],
 twist:[
 ["6b1be3f4cce23353a45a4130","6b1be3f4291d234777b578bb","NO","Freia Twist","Freia",300,"g",false,false,"oda","65713","https://oda.com/no/products/65713-freia-freia-twist/","Blandet sjokolade og karameller, 300 g",oda,"Oda",49.9,"package","offer","2026-12-13",10,"Maks 10 per kunde. Til og med 13. desember 2026 eller så lenge beholdningen rekker."],
 ["6b163deedafcbdf2cbc2162c","6b163deeb379e39c78c7e51f","SE","Twist","Marabou",490,"g",false,false,"store_offers","nordby-supermarket:twist:marabou, 490 g",nurl,"Marabou, 490 g",nordby,"Nordby Supermarket",59.95,"package","offer","2026-12-13",null,null],
 ["6b163df272ae8f61a58947e9","6b163df21aac56a7134abc9d","SE","Twist","Marabou",490,"g",false,false,"store_offers","maximat-svinesund:twist:marabou, 490 g",surl,"Marabou, 490 g",svin,"MaxiMat Svinesund",59.95,"package","offer","2026-12-20",null,null],
 ]};
export const SIMILAR_IDS=Object.values(rows).flat().map(r=>r[0]);
export const SIMILAR_GROUPS=[
 {key:"cheese",title:"Gulost – Gouda/Edamer",category:"Meieri",imageName:"Gulost",aliases:["ost","hvitost","gouda","edamer","synnøve"],note:"Ulike ostetyper med lignende bruksområde. Svensk variantgruppe, fettinnhold ikke bekreftet."},
 {key:"twist",title:"Twist",category:"Godteri",imageName:"Sjokolade",aliases:["freia","marabou","sjokolade","godteri"],note:"Ulike merker og pakninger; innholdet kan variere. Norsk tilbud har kjøpsbegrensning."}
];
const empty=v=>v==null||v==="";
function readRow(r,products,observations,now){
 const [id,oid,country,name,brand,qty,unit,weight,variant,source,sourceId,url,desc,store,storeName,price,basis,type,until,max,conditions]=r;
 const ps=products.filter(p=>p?.id===id);
 if(ps.length!==1)return null;
 const p=ps[0];
 if(p.country!==country||p.name!==name||p.brand!==brand||p.quantity!==qty||p.unit!==unit||
 p.sold_by_weight!==weight||p.is_variant_group!==variant||p.source!==source||p.source_product_id!==sourceId||p.source_url!==url||p.variant_description!==desc||
 p.is_demo||p.is_sample||p.package_uncertain||!empty(p.barcode)||(country==="NO"&&p.dedup_key!=="oda:"+sourceId)||
 (country==="NO"&&!weight?p.pack_count!==1:!empty(p.pack_count)))return null;
 // The reviewed Gouda/Edamer products recur in weekly store offers.
 // An expired row may still have is_current=true; it must not suppress the
 // new week's single documented offer. Other ambiguous rows still fail closed.
 const rollingCheese=country==="SE"&&name==="Gouda/Edamer"&&source==="store_offers";
 const active=observations.filter(o=>o.product_id===id&&o.store_id===store&&o.price_type===type&&o.is_current===true&&!o.is_demo&&!o.is_sample&&
 (!rollingCheese||campaignStatus(o,now)!=="expired"));
 if(active.length!==1)return null;
 const o=active[0];
 const exact=o.id===oid&&o.price===price&&o.valid_until===until;
 if(rollingCheese&&!exact){
  // Reuse the verified product/store identity; accept new price/date only
  // with a matching structured source record and unchanged purchase terms.
  let raw;
  try{raw=typeof o.raw==="string"?JSON.parse(o.raw):o.raw;}catch{return null;}
  if(!raw||raw.name!==name||raw.description!==desc||raw.url!==url||
   raw.valid_until!==o.valid_until||typeof o.valid_until!=="string"||
   !/^\d{4}-\d{2}-\d{2}$/.test(o.valid_until)||
   !Number.isFinite(Date.parse(o.valid_until))||
   typeof o.price!=="number"||!Number.isFinite(o.price)||o.price<=0||
   campaignStatus(o,now)!=="active")return null;
 }else if(!rollingCheese&&(o.id!==oid||o.price!==price))return null;
 if(!o.id||o.store_name!==storeName||o.store_country!==country||o.source!==source||o.source_url!==url||
 o.channel!==(country==="NO"?"online":"store")||o.location_verified!==(country==="SE")||
 o.currency!==(country==="NO"?"NOK":"SEK")||o.price_basis!==basis||
 o.unit_price_unit!=="kg"||o.membership_required!==false||o.deposit_extra!==false||Number(o.min_packages??1)!==1||
 !empty(o.valid_from)||(!rollingCheese&&(until===null?!empty(o.valid_until):o.valid_until!==until))||
 (max===null?!empty(o.max_packages):o.max_packages!==max)||(conditions===null?!empty(o.conditions):o.conditions!==conditions)||
 !Number.isFinite(Date.parse(o.confirmed_at))||Date.parse(o.confirmed_at)<Date.parse("2026-12-11T00:00:00Z")||
 Date.parse(o.confirmed_at)>new Date(now).getTime()||freshnessStatus(o,new Date(now).getTime()).key!=="fresh")return null;
 const u=sideUnitPrice(o.price,o,{qty,unit});
 if(u?.unit!=="kg"||!Number.isFinite(u.value)||u.value<=0)return null;
 return {product:p,obs:o,kg:u.value};
}
export function similarUseGroup(key,products,observations,rate,now=new Date()){
 const eligible=(rows[key]||[]).map(r=>readRow(r,Object.values(products||{}),observations||[],now)).filter(Boolean);
 const no=eligible.find(r=>r.product.country==="NO")||null;
 const SE=eligible.filter(r=>r.product.country==="SE").sort((a,b)=>a.kg-b.kg||a.obs.id.localeCompare(b.obs.id));
 const guard=rateGuard(rate,now);
 const se=SE[0]||null;
 const seNok=se&&guard.key==="valid"?convertSekToNok(se.kg,guard,now):null;
 const estimatePercent=no&&seNok!=null?Math.round((no.kg-seNok)/no.kg*100):null;
 return {no,SE,seNok,estimatePercent,rate:guard,percent:null};
}
