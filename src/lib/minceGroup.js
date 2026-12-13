import { freshnessStatus, rateGuard, convertSekToNok, toBaseUnit, sideUnitPrice } from "./pricing.js";

// Reviewed pilot only. Exact product snapshots prevent a pizza, mixed mince,
// or a changed variant from silently entering the group. No ProductMatches writes.
// Fat values are declarations in names/variant descriptions, not measured fat.
const rows = [
 ["6b1301cfd2bdc624f21895d5","NO","Kjøttdeig av storfe","Grilstad",600,"",null],
 ["6b1301ce8b46e575aa43e49c","NO","Kjøttdeig av 100% storfe 14% fett","Gilde",400,"",14],
 ["6ae3416c92f7b4d0f7cffa53","NO","Kjøttdeig Storfe","Gilde",400,"7037203645670",14],
 ["6ae3416c92f7b4d0f7cffa52","NO","Kjøttdeig 14% Fett","First price",400,"7035620041709",14],
 ["6b027754a7fa3e51522231f8","SE","Nötfärs 12% Sverige","Garant",800,"7340083498893",12],
 ["6af93cb41ba29b59790f283e","SE","Nötfärs 12% Sverige","Garant",300,"7340045504143",12],
 ["6af15452919441aaefff2bb8","SE","Nötfärs 5% Sverige","Garant",500,"7340045509933",5],
 ["6af002e4938fc5b93f2134df","SE","Nötfärs 12% Sverige","Garant",500,"7340045504167",12],
 ["6af002e4938fc5b93f2134de","SE","Nötfärs 12% Sverige","Garant",1000,"2355022200005",12],
 ["6af002e4938fc5b93f2134dd","SE","Nötfärs Irland 20%","",800,"7311043027088",20],
 ["6af002e4938fc5b93f2134dc","SE","Nötfärs 20% Irland","",1000,"2355022600003",20],
 ["6af002e4938fc5b93f2134d8","SE","Nötfärs 12%","Scan",1000,"7300205389003",12],
 ["6add04183bc06e0c9aca4f06","SE","Nötfärs 17%","Coop",700,"7300156573735",17],
 ["6add04183bc06e0c9aca4f03","SE","Nötfärs 12%","Scan",500,"7300206530008",12],
 ["6add04183bc06e0c9aca4f02","SE","Nötfärs 12%","Coop",500,"7300156577245",12],
 ["6add04183bc06e0c9aca4f01","SE","Nötfärs 12%","Coop",2000,"2317228900004",12],
 ["6add04183bc06e0c9aca4efb","SE","Nötfärs","Coop",500,"7300156594037",null],
 ["6add04183bc06e0c9aca4efa","SE","Nötfärs","Coop",800,"7300156573728",null],
];
export const MINCE_IDS = rows.map(r => r[0]);
const byId = new Map(rows.map(r=>[r[0],r]));
const norm = v => String(v ?? "").trim().toLowerCase();
export function reviewedMince(p) {
 const r=byId.get(p?.id);
 if (!r || p.is_demo || p.is_sample || p.package_uncertain || p.is_variant_group || p.sold_by_weight ||
   p.country!==r[1] || norm(p.name)!==norm(r[2]) || norm(p.brand)!==norm(r[3]) ||
   norm(p.unit)!=="g" || Number(p.quantity)!==r[4] || norm(p.barcode)!==r[5]) return null;
 // Only the reviewed MENY title variants or empty descriptions are accepted.
 const desc=String(p.variant_description||"");
 if (desc && !(p.id==="6ae3416c92f7b4d0f7cffa53" && /^Kjøp Kjøttdeig Storfe\. Økol\. 14% u\/salt&amp;vann 400g Gilde hos MENY - [\d,]+ kr \| MENY$/.test(desc)) &&
    !(p.id==="6ae3416c92f7b4d0f7cffa52" && /^Kjøp Kjøttdeig 14% Fett\. 400g First Price hos MENY - [\d,]+ kr \| MENY$/.test(desc))) return null;
 return {fat:r[6],organic:p.id==="6ae3416c92f7b4d0f7cffa53"};
}
function usable(o,p,now) {
 return o?.id && o.product_id===p.id && o.is_current===true && !o.is_demo && !o.is_sample &&
 o.store_country===p.country && o.currency===(p.country==="NO"?"NOK":"SEK") &&
 ["regular","offer"].includes(o.price_type) && ["package","unit"].includes(o.price_basis) &&
 !o.membership_required && Number(o.min_packages??1)===1 && !o.max_packages && !o.conditions && !o.deposit_extra &&
 (o.price_basis!=="unit" || o.unit_price_unit==="kg") &&
 Number.isFinite(Date.parse(o.confirmed_at)) && Date.parse(o.confirmed_at)<=new Date(now).getTime() &&
 freshnessStatus(o,new Date(now).getTime()).key==="fresh";
}
export function minceGroup(products,observations,rate,now=new Date()) {
 const alternatives={NO:[],SE:[]};
 for(const p of Object.values(products||{})){
  const identity=reviewedMince(p); if(!identity) continue;
  const buckets=new Map();
  for(const o of observations||[]){
   if(o.product_id!==p.id || !o.store_id || !o.is_current || o.is_demo || o.is_sample ||
      !["regular","offer"].includes(o.price_type))continue;
   const key=o.store_id+"|"+o.price_type;
   const bucket=buckets.get(key)||[]; bucket.push(o); buckets.set(key,bucket);
  }
  for(const bucket of buckets.values()){
   bucket.sort((a,b)=>Date.parse(b.confirmed_at||"")-Date.parse(a.confirmed_at||""));
   const o=bucket[0];
   if(!usable(o,p,now) || bucket.some(v=>!Number.isFinite(Date.parse(v.confirmed_at))) ||
      bucket.some(v=>v!==o && Date.parse(v.confirmed_at)===Date.parse(o.confirmed_at) &&
       (Number(v.price)!==Number(o.price)||!usable(v,p,now))))continue;
   const unit=sideUnitPrice(Number(o.price),o,{qty:p.quantity,unit:p.unit});
   if(unit?.unit!=="kg" || !Number.isFinite(unit.value)||unit.value<=0)continue;
   alternatives[p.country].push({product:p,obs:o,kg:unit.value,...identity});
  }
 }
 for(const list of Object.values(alternatives))list.sort((a,b)=>a.kg-b.kg||a.obs.id.localeCompare(b.obs.id));
 // Cheapest eligible Norwegian reference, not a selected expensive comparator.
 const no=alternatives.NO[0]||null,se=alternatives.SE[0]||null;
 const guard=rateGuard(rate,now);
 const seNok=se&&guard.key==="valid"?convertSekToNok(se.kg,guard,now):null;
 const percent=no&&seNok!=null?Math.round((no.kg-seNok)/no.kg*100):null;
 return {no,se,seNok,percent,alternatives,rate:guard};
}
