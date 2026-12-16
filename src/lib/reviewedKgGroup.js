import { freshnessStatus, rateGuard, convertSekToNok, sideUnitPrice } from "./pricing.js";

// Shared price calculation for curated comparable grocery groups. No catalogue writes.
// Each group supplies a strict reviewed identity validator; never match by keywords alone.
// A reviewed informational note can qualify only for its exact source snapshot.
function nonConditional(o,identity) {
 if(!o.conditions) return true;
 const note=identity?.reviewedInfoNote;
 // Reconfirming the same exact observation cannot turn its weight note into a promotion.
 // Keep every other reviewed field exact, require a non-backdated timestamp, and let
 // usable() enforce freshness and reject invalid or future timestamps.
 return Boolean(note && Object.entries(note).every(([key,value])=>key==="confirmed_at" && identity.allowReconfirmedInfoNote===true
   ? Number.isFinite(Date.parse(o.confirmed_at)) && Date.parse(o.confirmed_at)>=Date.parse(value)
   : o[key]===value));
}
function usable(o,p,now,identity,unitName) {
 return o?.id && o.product_id===p.id && o.is_current===true && !o.is_demo && !o.is_sample &&
 o.store_country===p.country && o.currency===(p.country==="NO"?"NOK":"SEK") &&
 ["regular","offer"].includes(o.price_type) && ["package","unit"].includes(o.price_basis) &&
 // An advertised offer needs a documented end date before it can win a group.
 (o.price_type!=="offer" || (typeof o.valid_until==="string" && Number.isFinite(Date.parse(o.valid_until)))) &&
 !o.membership_required && Number(o.min_packages??1)===1 && !o.max_packages && nonConditional(o,identity) && !o.deposit_extra &&
 (o.price_basis!=="unit" || o.unit_price_unit===unitName) &&
 Number.isFinite(Date.parse(o.confirmed_at)) && Date.parse(o.confirmed_at)<=new Date(now).getTime() &&
 freshnessStatus(o,new Date(now).getTime()).key==="fresh";
}
export function reviewedKgGroup(products,observations,rate,reviewIdentity,now=new Date()) {
 return reviewedUnitGroup(products,observations,rate,reviewIdentity,"kg",now);
}
export function reviewedUnitGroup(products,observations,rate,reviewIdentity,unitName,now=new Date()) {
 const value=row=>unitName==="kg"?row.kg:row.unitPrice;
 const alternatives={NO:[],SE:[]};
 for(const p of Object.values(products||{})){
  if (!p || !["NO","SE"].includes(p.country)) continue;
  const identity=reviewIdentity(p); if(!identity||identity.rankable===false) continue;
  // Only explicitly reviewed loose-weight identities can enter; their price must be per kg.
  if(p.sold_by_weight && (p.sold_by_weight!==true || identity.variableWeight!==true)) continue;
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
   if((p.sold_by_weight && o.price_basis!=="unit") || !usable(o,p,now,identity,unitName) || bucket.some(v=>!Number.isFinite(Date.parse(v.confirmed_at))) ||
      bucket.some(v=>v!==o && Date.parse(v.confirmed_at)===Date.parse(o.confirmed_at) &&
       (Number(v.price)!==Number(o.price)||v.price_basis!==o.price_basis||v.unit_price_unit!==o.unit_price_unit||!usable(v,p,now,identity,unitName))))continue;
   const unit=sideUnitPrice(Number(o.price),o,{qty:p.quantity,unit:p.unit});
   if(unit?.unit!==unitName || !Number.isFinite(unit.value)||unit.value<=0)continue;
   alternatives[p.country].push({product:p,obs:o,...(unitName==="kg"?{kg:unit.value}:{unitPrice:unit.value}),...identity});
  }
 }
 for(const list of Object.values(alternatives))list.sort((a,b)=>value(a)-value(b)||a.obs.id.localeCompare(b.obs.id));
 // Cheapest eligible Norwegian reference, not a selected expensive comparator.
 const no=alternatives.NO[0]||null,se=alternatives.SE[0]||null;
 const guard=rateGuard(rate,now);
 const seNok=se&&guard.key==="valid"?convertSekToNok(value(se),guard,now):null;
 const percent=no&&seNok!=null?Math.round((value(no)-seNok)/value(no)*100):null;
 return {no,se,seNok,percent,alternatives,rate:guard};
}
