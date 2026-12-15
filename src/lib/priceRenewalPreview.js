// Offline price renewal preview. Not an importer, network client, or permission
// service. No source is enabled by default; reviewed scopes must be supplied
// by a future authorized adapter. Never use a caller-supplied claim of rights
// as authority to fetch or publish. No database write is implemented here.
const DAY=86400000;
const real=x=>x&&!x.is_demo&&!x.is_sample;
const nonempty=x=>typeof x==="string"&&x.trim().length>0;
const gtin=x=>{
 if(typeof x!=="string"||!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(x))return null;
 const n=x.split("").map(Number);
 const check=(10-n.slice(0,-1).reverse().reduce((s,v,i)=>s+v*(i%2===0?3:1),0)%10)%10;
 return check===n.at(-1)?x.padStart(14,"0"):null;
};
const plain=o=>o?.price_type==="regular"&&o.price_basis==="package"&&
 o.membership_required===false&&o.deposit_extra===false&&o.min_packages===1&&
 o.max_packages==null&&o.conditions===""&&!o.valid_from&&!o.valid_until;
function httpsProduct(url,host){
 try{const u=new URL(url);return u.protocol==="https:"&&u.host===host&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname!=="/";}catch{return false;}
}
// Strict first pilot: existing single fixed-size Swedish online package,
// exact reviewed product URL and store, ordinary price, explicit no conditions.
// GTIN is necessary but not sufficient: pack_count and amount also match.
// A changed GTIN/package/source or incomplete evidence requires manual review.
export function previewRenewal({product,store,previous,evidence,reviewedScopes=[]},now=Date.now()){
 const reject=reason=>({status:"blocked",reason,automaticWrite:false});
 const at=Number(now);
 if(!Number.isFinite(at))return reject("invalid_clock");
 if(!real(product)||!real(store)||!real(previous)||!real(evidence)||!nonempty(product.id)||!nonempty(store.id)||!nonempty(previous.id))return reject("invalid_records");
 if(product.country!=="SE"||store.country!=="SE"||store.channel!=="online"||
 previous.is_current!==true||previous.channel!=="online"||previous.location_verified===true||
 previous.product_id!==product.id||previous.store_id!==store.id||previous.store_country!=="SE"||previous.currency!=="SEK"||
 !nonempty(previous.source)||store.source!==previous.source||!nonempty(store.external_store_id))return reject("scope_mismatch");
 const scopes=reviewedScopes.filter(s=>s.source===previous.source&&s.storeId===store.id&&s.externalStoreId===store.external_store_id&&s.productId===product.id&&s.url===previous.source_url&&nonempty(s.permissionReference)&&Number.isFinite(Date.parse(s.reviewedAt))&&Date.parse(s.reviewedAt)<=at);
 if(scopes.length!==1||!httpsProduct(scopes[0].url,scopes[0].host))return reject("scope_not_reviewed");
 if(evidence.source!==previous.source||evidence.store_id!==store.id||evidence.external_store_id!==store.external_store_id||evidence.product_id!==product.id||evidence.previous_observation_id!==previous.id||evidence.source_url!==previous.source_url||evidence.channel!=="online"||evidence.store_country!=="SE"||evidence.currency!=="SEK")return reject("evidence_scope_mismatch");
 if(product.package_uncertain||product.is_variant_group||product.sold_by_weight||product.pack_count!==1||evidence.pack_count!==1||
 !gtin(product.barcode)||gtin(product.barcode)!==gtin(evidence.barcode)||
 !["g","kg","ml","cl","l","stk","st"].includes(product.unit)||!Number.isFinite(product.quantity)||product.quantity<=0||
 evidence.quantity!==product.quantity||evidence.unit!==product.unit)return reject("identity_or_package_mismatch");
 if(!plain(previous)||!plain(evidence)||!Number.isFinite(previous.price)||previous.price<=0||!Number.isFinite(evidence.price)||evidence.price<=0)return reject("price_or_terms_mismatch");
 const observed=Date.parse(evidence.observed_at),old=Date.parse(previous.confirmed_at);
 if(!Number.isFinite(observed)||!Number.isFinite(old)||observed<=old||observed>at||at-observed>DAY||
 !nonempty(evidence.evidence_reference))return reject("unverified_control_time");
 // Large changes remain manual review even when all identity fields match.
 const ratio=evidence.price/previous.price;
 if(ratio<0.5||ratio>1.5)return reject("large_price_change");
 return {status:"review_candidate",automaticWrite:false,previousObservationId:previous.id,productId:product.id,storeId:store.id,source:previous.source,sourceUrl:previous.source_url,previousPrice:previous.price,candidatePrice:evidence.price,currency:"SEK",observedAt:new Date(observed).toISOString(),evidenceReference:evidence.evidence_reference,permissionReference:scopes[0].permissionReference};
}
