import { finnKandidater } from "./matching/kandidater.js";

// Bounded pagination: never silently propose from an incomplete catalog.
export async function collectMatchPages(entity,query,{maxPages=20,limit=250}={}){
  const items=[];
  const seen=new Set();
  let cursor;
  for(let pageIndex=0;pageIndex<maxPages;pageIndex++){
    const page=await entity.filter(query,{limit,cursor});
    items.push(...(page.items||[]));
    cursor=page.next_cursor;
    if(!cursor)return items;
    if(seen.has(cursor))throw new Error("Gjentatt side i koblingsoppslag");
    seen.add(cursor);
  }
  throw new Error("Ufullstendig koblingsoppslag");
}

const eligible=(p,country)=>p?.id&&p.country===country&&!p.is_demo&&!p.is_variant_group&&!p.package_uncertain;
// Reuse the already tested Norwegian/Swedish candidate engine rather than
// simple word overlap. Never approve automatically or revive rejected pairs.
export function proposeImportMatches({norwegian=[],swedish=[],existing=[],targeted=false}={}){
  const se=swedish.filter(p=>eligible(p,"SE"));
  const byId=new Map(se.map(p=>[p.id,p]));
  const known=new Set(existing.map(m=>`${m.no_product_id}|${m.se_product_id}`));
  const result=[];
  for(const no of norwegian.filter(p=>eligible(p,"NO"))){
    const pool=targeted?se.filter(p=>no.barcode&&p.barcode===no.barcode):se;
    const candidates=finnKandidater({norsk:no,svenske:pool,koblinger:existing,maks:3});
    for(const c of candidates.forslag){
      // Only documented equivalent or identical candidates enter automatic
      // review queue. Uncertain alternatives remain for manual review.
      if(!["identisk","tilsvarende"].includes(c.relasjon))continue;
      const other=byId.get(c.seId);
      const key=`${no.id}|${c.seId}`;
      if(!other||known.has(key))continue;
      known.add(key);
      const exact=!!no.barcode&&no.barcode===other.barcode;
      result.push({no_product_id:no.id,se_product_id:other.id,status:"pending",match_method:exact?"gtin":"fuzzy",confidence:null,notes:[`Kandidatmotor: ${c.relasjon} – manuell kontroll kreves`,...c.begrunnelser,...c.forskjeller,...c.dokumentasjonsmangler].join(" | ").slice(0,1500)});
    }
  }
  return result;
}

// A matching GTIN is a discovery hint, not approval of equivalence.
export function swedishBarcodeKeys(products){
  return new Set(products.filter(p=>eligible(p,"SE")&&typeof p.barcode==="string"&&/^\d{8,14}$/.test(p.barcode)).map(p=>`meny:gtin:${p.barcode}`));
}
