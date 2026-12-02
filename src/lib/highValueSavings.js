import {buildCard} from "./comparisonPreview.js";
import {toBaseUnit} from "./pricing.js";
import {categoryFor,normalizeSearch} from "../../base44/shared/catalogPolicy.js";

// For now the prominent ranking excludes ALL baby goods; formula marketing
// remains unresolved. The ordinary catalogue and private list are unchanged.
const eligible=(p,country)=>p?.country===country&&!p.is_demo&&!p.is_sample&&!p.package_uncertain&&!p.is_variant_group&&!p.sold_by_weight&&categoryFor(p)!=="baby"&&!/\b(?:mme|nan|hipp|babysemp|semper|infant formula|follow.on formula|mjolkersattning|modersmjolksersattning|morsmelkerstatning|tillskottsnaring|tilskuddsblanding)\b/i.test(normalizeSearch([p.name,p.brand,p.category,p.variant_description].filter(Boolean).join(" ")));
const unconditional=(p,currency)=>p?.obs?.currency===currency&&p.obs.is_current===true&&p.freshness?.key==="fresh"&&!p.obs.is_demo&&!p.obs.membership_required&&["regular","offer"].includes(p.obs.price_type)&&(!p.obs.price_basis||p.obs.price_basis==="package")&&!p.obs.deposit_extra&&!(Number(p.obs.min_packages)>1)&&!(Number(p.obs.max_packages)>0)&&!String(p.obs.conditions||"").trim()&&!p.conditional;

// NOK saved on the amount in ONE Swedish package, not the cost of buying
// fractional Norwegian packages. The displayed reference is explicitly scaled.
export function buildHighValueSavings(matches,products,observations,rate,limit=4){
  const byProduct=new Map();
  for(const match of matches||[]){
    if(match.status!=="approved"||match.match_method==="demo")continue;
    const no=products[match.no_product_id],se=products[match.se_product_id];
    if(!eligible(no,"NO")||!eligible(se,"SE"))continue;
    const amount=toBaseUnit(se.quantity,se.unit);
    const noAmount=toBaseUnit(no.quantity,no.unit);
    if(!amount||!noAmount||amount.unit!==noAmount.unit)continue;
    const card=buildCard({match_id:match.id,title:se.name},match,products,observations,rate);
    if(!card?.ready||card.pair.mismatch||card.price.status!=="confirmed")continue;
    const n=card.noSide.base,s=card.seSide.base;
    if(!unconditional(n,"NOK")||!unconditional(s,"SEK"))continue;
    if(n.obs.id!==card.noSide.primary?.obs.id||s.obs.id!==card.seSide.primary?.obs.id)continue;
    const reference=n.nok*amount.qty/noAmount.qty;
    const cost=s.nok;
    const saving=reference-cost;
    if(!Number.isFinite(reference)||!Number.isFinite(cost)||!(reference>0)||!(cost>0))continue;
    const row={matchId:match.id,product:se,reference,cost,saving,percent:Math.round(100*saving/reference),sameAmount:Math.abs(amount.qty-noAmount.qty)<1e-9,amountLabel:se.package_label||String(se.quantity)+" "+se.unit,store:s.store||null,locationVerified:s.locationVerified};
    const old=byProduct.get(se.id);
    // If multiple approved reference pairs exist, use the smallest
    // difference (including zero or a loss) rather than cherry-picking the most expensive Norwegian reference.
    if(!old||row.saving<old.saving)byProduct.set(se.id,row);
  }
  return [...byProduct.values()].filter(row=>row.saving>=0.01).sort((a,b)=>b.saving-a.saving||a.matchId.localeCompare(b.matchId)).slice(0,Math.max(0,Math.min(10,Math.floor(limit)||0)));
}

export async function readSavingsPages(entity,query,{limit=200,maxPages=10}={}){
  const result=[];const seen=new Set();let cursor;
  for(let i=0;i<maxPages;i++){
    const page=await entity.filter(query,{limit,cursor});
    if(!Array.isArray(page?.items))throw new Error("Ukjent katalogrespons");
    result.push(...page.items);
    cursor=page.next_cursor;
    if(!cursor)return result;
    if(seen.has(cursor))throw new Error("Gjentatt katalogside");
    seen.add(cursor);
  }
  throw new Error("Ufullstendig katalog");
}
export async function loadSavingsSource(entities){
  const [matches,rates]=await Promise.all([readSavingsPages(entities.ProductMatches,{status:"approved"},{limit:200,maxPages:2}),entities.ExchangeRates.filter({currency:"SEK"},{sort:"-rate_date",limit:1})]);
  const ids=[...new Set(matches.flatMap(m=>[m.no_product_id,m.se_product_id]).filter(Boolean))];
  const products={},observations=[];
  for(let i=0;i<ids.length;i+=50){
    const query={id:{$in:ids.slice(i,i+50)}};
    const [ps,os]=await Promise.all([readSavingsPages(entities.Products,query),readSavingsPages(entities.PriceObservations,{product_id:query.id,is_current:true})]);
    for(const p of ps)products[p.id]=p;
    observations.push(...os);
  }
  return {matches,products,observations,rate:rates.items?.[0]||null};
}
