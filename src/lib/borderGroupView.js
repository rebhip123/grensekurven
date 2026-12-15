import { rateGuard, convertSekToNok } from "./pricing.js";

// Exact store records reviewed in Stores_export (7).csv, Dec 10.
// A chain reference or online price cannot become a verified local price.
const BORDER_STORES=new Map([
 ["6addf2a70bac1ab660d132bf","MaxiMat Svinesund"],
 ["6addf2a5cf1b3727c9f5e6ff","MaxiMat Nordby"],
 ["6addf2a324ba790c4ed98a82","Nordby Supermarket"]
]);
export function isBorderGroupPrice(row){
 const o=row?.obs;
 return !!o&&o.store_country==="SE"&&o.location_verified===true&&o.channel==="store"&&
 o.source==="store_offers"&&BORDER_STORES.has(o.store_id)&&BORDER_STORES.get(o.store_id)===o.store_name;
}
// Restrict already eligible Swedish alternatives; never re-admit a rejected
// price. Keep the same Norwegian reference and recalculate the percentage.
export function borderGroupResult(group,now=new Date()){
 const SE=group.alternatives.SE.filter(isBorderGroupPrice);
 const bundleOffers=(group.bundleOffers||[]).filter(isBorderGroupPrice);
 const se=SE[0]||null,no=group.no;
 const isDrink=group.unit==="l";
 const rate=rateGuard(group.rate,now);
 const value=row=>isDrink?row?.unitPrice:row?.kg;
 const seNok=se&&rate.key==="valid"?convertSekToNok(value(se),rate,now):null;
 const pantUnclear=isDrink&&no&&se&&(!no.depositKnown||!se.depositKnown);
 const percent=no&&seNok!=null&&!pantUnclear&&value(no)>0?Math.round((value(no)-seNok)/value(no)*100):null;
 return {...group,conditionalOffer:null,se,seNok,percent,rate,alternatives:{...group.alternatives,SE},bundleOffers,
 missingReason:pantUnclear?"Ingen spareprosent: pantgrunnlag uavklart.":null,localOnly:true};
}
