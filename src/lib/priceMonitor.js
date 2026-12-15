import {campaignStatus,freshnessStatus,stockholmDate} from "../../base44/shared/pricePolicy.js";
import {loadAll,loadReviewedRows} from "./comparisonPagination.js";
const DAY=86400000;
const real=x=>x&&!x.is_demo&&!x.is_sample;
const priority=/pepsi|coca.?cola|kjøttdeig|nötfärs|kyllingfil|kycklingfil|bacon|kaffe|jarlsberg|gräddost|gouda|havregryn|libero|pampers|monster|ost\b/i;
function unique(rows){
 const map=new Map();
 for(const r of rows){
  if(!r?.id||map.has(r.id))throw Error("Manglende eller duplisert ID");
  map.set(r.id,r);
 }
 return map;
}
// Deliberately conservative coverage signal, NOT a public savings calculation.
// Conditional, unknown-basis, deposit and variable-weight rows require review.
function candidate(o,p,at){
 return real(p)&&real(o)&&!p.package_uncertain&&!p.is_variant_group&&!p.sold_by_weight&&
 Number.isFinite(Number(p.quantity))&&Number(p.quantity)>0&&["g","kg","ml","cl","l","stk","st"].includes(p.unit)&&
 o.is_current===true&&o.store_country===p.country&&o.currency===(p.country==="SE"?"SEK":"NOK")&&
 !!o.store_id&&["regular","offer"].includes(o.price_type)&&o.price_basis==="package"&&
 (o.price_type!=="offer"||!!o.valid_until)&&!o.membership_required&&!o.deposit_extra&&!o.conditions&&
 Number(o.min_packages??1)===1&&!o.max_packages&&Number.isFinite(Number(o.price))&&Number(o.price)>0&&
 Number.isFinite(Date.parse(o.confirmed_at))&&Date.parse(o.confirmed_at)<=at&&freshnessStatus(o,at).key==="fresh";
}
export function priceMonitor({products,observations,matches},now=Date.now()){
 const at=Number(now);
 if(!Number.isFinite(at))throw Error("Ugyldig kontrolltid");
 const byId=unique(products);unique(observations);unique(matches);
 const pairs=matches.filter(m=>real(m)&&m.status==="approved"&&real(byId.get(m.no_product_id))&&real(byId.get(m.se_product_id))&&byId.get(m.no_product_id).country==="NO"&&byId.get(m.se_product_id).country==="SE");
 const active=observations.filter(o=>real(o)&&o.is_current===true&&real(byId.get(o.product_id)));
 const byProduct=new Map(),sources=new Map();
 for(const o of active){
  const product=byId.get(o.product_id);
  if(!byProduct.has(product.id))byProduct.set(product.id,[]);
  byProduct.get(product.id).push(o);
  if(product.country!=="SE")continue;
  const name=o.source||"ukjent";
  if(!sources.has(name))sources.set(name,{source:name,total:0,fresh:0,guided:0,missing:0,expired:0,expiresSoon:0,checkedToday:0});
  const s=sources.get(name);s.total++;
  const scopeOK=o.store_country==="SE"&&o.currency==="SEK"&&Number.isFinite(Number(o.price))&&Number(o.price)>0&&Date.parse(o.confirmed_at)<=at;
  const status=scopeOK?freshnessStatus(o,at).key:"missing";
  s[status==="fresh"||status==="guided"?status:"missing"]++;
  if(campaignStatus(o,at)==="expired")s.expired++;
  if(campaignStatus(o,at)==="active"&&campaignStatus(o,at+3*DAY)==="expired")s.expiresSoon++;
  if(scopeOK&&status==="fresh"&&stockholmDate(Date.parse(o.confirmed_at))===stockholmDate(at))s.checkedToday++;
 }
 const has=(id,t)=> (byProduct.get(id)||[]).some(o=>candidate(o,byId.get(id),t));
 const queue=new Map();
 let both=0,noOnly=0,seOnly=0,neither=0,atRisk=0;
 for(const m of pairs){
  const n=has(m.no_product_id,at),s=has(m.se_product_id,at),future=has(m.se_product_id,at+3*DAY);
  if(n&&s)both++;else if(n)noOnly++;else if(s)seOnly++;else neither++;
  if(n&&s&&!future)atRisk++;
  if(n&&(!s||!future)){
   const p=byId.get(m.se_product_id);
   const entry=queue.get(p.id)||{id:p.id,name:p.name,brand:p.brand,packageLabel:p.package_label||"",reason:s?"soon":"missing",pairs:0,priority:priority.test(p.name+" "+(p.brand||""))};
   entry.pairs++;queue.set(p.id,entry);
  }
 }
 const ordered=[...queue.values()].sort((a,b)=>Number(b.reason==="missing")-Number(a.reason==="missing")||Number(b.priority)-Number(a.priority)||b.pairs-a.pairs||a.id.localeCompare(b.id));
 return {asOf:new Date(at).toISOString(),approvedPairs:pairs.length,excludedApproved:matches.filter(m=>real(m)&&m.status==="approved").length-pairs.length,both,noOnly,seOnly,neither,atRisk,queueTotal:ordered.length,queue:ordered.slice(0,50),sources:[...sources.values()].sort((a,b)=>b.total-a.total||a.source.localeCompare(b.source))};
}
// Only rows tied to existing approved pairs are loaded. Explicit user action,
// bounded pagination, no third-party requests, no writes or sync invocation.
export async function loadPriceMonitor(entities,now=Date.now()){
 const matches=await loadAll(entities.ProductMatches,{status:"approved"},{limit:100},20);
 if(matches.some(m=>m.status!=="approved"))throw Error("Uventet koblingsstatus");
 const ids=[...new Set(matches.filter(real).flatMap(m=>[m.no_product_id,m.se_product_id]))];
 if(ids.length>2000)throw Error("For mange varer for denne kontrollen");
 const [products,observations]=await Promise.all([
  loadReviewedRows(entities.Products,"id",ids,{limit:100},50),
  loadReviewedRows(entities.PriceObservations,"product_id",ids,{limit:200},50)
 ]);
 return priceMonitor({products,observations,matches},now);
}
