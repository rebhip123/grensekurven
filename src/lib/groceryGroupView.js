import { toBaseUnit } from "./pricing.js";

// Estimate for the same amount as ONE reviewed Swedish sale package.
// Not an exact checkout saving: Norwegian packages can have different sizes.
export function equivalentPackageSaving(group){
 const {no,se,seNok,percent}=group||{};
 const unit=group?.unit||"kg";
 const p=se?.product;
 if(!Number.isFinite(percent)||!Number.isFinite(seNok)||seNok<=0||
 !p?.id||p.country!=="SE"||p.sold_by_weight||se.variableWeight||p.package_uncertain||
 p.is_variant_group||p.is_demo||p.is_sample||se.obs?.price_basis!=="package")return null;
 const amount=toBaseUnit(p.quantity,p.unit);
 const noValue=unit==="l"?no?.unitPrice:no?.kg;
 if(!amount||amount.unit!==unit||!Number.isFinite(noValue)||noValue<=0||
 (unit==="l"&&(!no?.depositKnown||!se.depositKnown)))return null;
 const kr=(noValue-seNok)*amount.qty;
 if(!Number.isFinite(kr))return null;
 return {kr,quantity:amount.qty,unit};
}
export function groupPriceDirection(group){
 const pct=group?.percent;
 if(!Number.isFinite(pct))return "unknown";
 return pct>0?"sweden":pct<0?"norway":"similar";
}
// Presentation-only group filter. Does not change membership, observations or winners.
const normalize=value=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ø/g,"o").replace(/æ/g,"ae").replace(/[^a-z0-9]+/g," ").trim();
export function visibleGroceryGroups(cards,{query="",category="",sort="saving",direction=""}={}) {
 const terms=normalize(query).split(" ").filter(Boolean);
 const shown=(cards||[]).filter(card=>{
  if(category&&card.category!==category)return false;
  if(direction&&groupPriceDirection(card.result)!==direction)return false;
  const haystack=normalize([card.title,card.category,...(card.aliases||[])].join(" "));
  return terms.every(term=>haystack.includes(term));
 });
 const compareTitle=(a,b)=>a.title.localeCompare(b.title,"nb");
 return shown.sort((a,b)=>{
  if(sort==="name")return compareTitle(a,b);
  const ap=sort==="package"?equivalentPackageSaving(a.result)?.kr:a.result?.percent;
  const bp=sort==="package"?equivalentPackageSaving(b.result)?.kr:b.result?.percent;
  const av=Number.isFinite(ap),bv=Number.isFinite(bp);
  if(av!==bv)return av?-1:1;
  if(av&&bv&&ap!==bp)return bp-ap;
  return compareTitle(a,b);
 });
}

// Link from ordinary search to the existing curated groups. Search text is not a match approval or a price filter.
export function groupSearchHref(query="") {
 const params=new URLSearchParams({visning:"grupper"});
 const q=String(query??"").trim().slice(0,80);
 if(q)params.set("gruppesok",q);
 return "/sammenligninger?"+params.toString();
}
