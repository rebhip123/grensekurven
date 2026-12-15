import test from "node:test";
import assert from "node:assert/strict";
import { SIMILAR_IDS, similarUseGroup } from "../src/lib/similarUseGroups.js";
const now=new Date("2026-12-11T15:00:00Z"),rate={rate:95.81,rate_date:"2026-12-07"};
// NO fields used by the validator match the Base44 read-only live JSON relayed by the owner on Dec 11. SE fixtures represent reviewed export fields.
const n={id:"6b1be3f4cce23353a45a412f",country:"NO",name:"Gulost Original",brand:"Synnøve Finden",quantity:1,unit:"kg",sold_by_weight:true,is_variant_group:false,source:"oda",source_product_id:"4969",source_url:"https://oda.com/no/products/4969-synnove-finden-gulost/",variant_description:"Gulost Original, ca. 1 kg, variabel vekt",dedup_key:"oda:4969",barcode:null,pack_count:null,is_demo:false,is_sample:false,package_uncertain:false};
const s={id:"6af15455262933aa958af54a",country:"SE",name:"Gouda/Edamer",brand:"Goda Ostar",quantity:1,unit:"kg",sold_by_weight:true,is_variant_group:true,source:"store_offers",source_product_id:"nordby-supermarket:gouda/edamer:goda ostar, bit",source_url:"https://www.nordbysupermarket.se/ukens-tilbud",variant_description:"Goda Ostar, bit"};
const t={...n,id:"6b1be3f4cce23353a45a4130",name:"Freia Twist",brand:"Freia",quantity:300,unit:"g",sold_by_weight:false,source_product_id:"65713",source_url:"https://oda.com/no/products/65713-freia-freia-twist/",variant_description:"Blandet sjokolade og karameller, 300 g",dedup_key:"oda:65713",pack_count:1};
const m={...s,id:"6b163df272ae8f61a58947e9",name:"Twist",brand:"Marabou",quantity:490,unit:"g",sold_by_weight:false,is_variant_group:false,source_product_id:"maximat-svinesund:twist:marabou, 490 g",source_url:"https://www.maximatsvinesund.se/ukens-tilbud",variant_description:"Marabou, 490 g"};
const obs=(p,id,price,patch={})=>({id,product_id:p.id,store_id:p.country==="NO"?"6adcd4d57ea641c2daf52b2c":"6addf2a324ba790c4ed98a82",store_name:p.country==="NO"?"Oda":"Nordby Supermarket",store_country:p.country,source:p.source,source_url:p.source_url,channel:p.country==="NO"?"online":"store",location_verified:p.country==="SE",currency:p.country==="NO"?"NOK":"SEK",price,price_basis:p.sold_by_weight?"unit":"package",price_type:p.country==="NO"?"regular":"offer",unit_price_unit:"kg",membership_required:false,deposit_extra:false,min_packages:1,is_current:true,confirmed_at:"2026-12-11T12:00:00Z",...patch});
const no=obs(n,"6b1be3f4291d234777b578ba",109,{confirmed_at:"2026-12-11T11:52:17.419Z",unit_price:109,valid_from:null,valid_until:null,max_packages:null,conditions:null,is_demo:false,is_sample:false});
const se=obs(s,"6b163deeb379e39c78c7e523",59.95,{valid_until:"2026-12-13"});
const nt=obs(t,"6b1be3f4291d234777b578bb",49.9,{confirmed_at:"2026-12-11T11:52:17.419Z",unit_price:166.33,valid_from:null,is_demo:false,is_sample:false,price_type:"offer",valid_until:"2026-12-13",max_packages:10,conditions:"Maks 10 per kunde. Til og med 13. desember 2026 eller så lenge beholdningen rekker."});
const st=obs(m,"6b163df21aac56a7134abc9d",59.95,{store_id:"6addf2a70bac1ab660d132bf",store_name:"MaxiMat Svinesund",valid_until:"2026-12-20"});
test("cheese compares reviewed variant offer per kg without ordinary ranking",()=>{
 const g=similarUseGroup("cheese",[n,s],[no,se],rate,now);
 assert.equal(g.no.kg,109);assert.equal(g.SE[0].kg,59.95);assert.equal(g.estimatePercent,47);assert.equal(g.percent,null);
 assert.equal(new Set(SIMILAR_IDS).size,6);
});
test("Twist respects both pack sizes and limited offer",()=>{
 const g=similarUseGroup("twist",[t,m],[nt,st],rate,now);
 assert.ok(Math.abs(g.no.kg-49.9/.3)<1e-8);
 assert.ok(Math.abs(g.SE[0].kg-59.95/.49)<1e-8);
 assert.equal(g.estimatePercent,30);assert.equal(g.percent,null);
 assert.equal(similarUseGroup("twist",[t,m],[nt,st],rate,new Date("2026-12-14T01:00:00Z")).no,null);
});
test("missing or changed identity, terms, duplicates, store verification and FX fail safely",()=>{
 for(const patch of [{price:1},{max_packages:9},{conditions:""},{membership_required:true},{confirmed_at:"2026-12-12T00:00:00Z"},{is_current:false},{channel:"store"}])
 assert.equal(similarUseGroup("twist",[t,m],[{...nt,...patch},st],rate,now).no,null);
 assert.equal(similarUseGroup("cheese",[n,{...s,is_variant_group:false}],[no,se],rate,now).SE.length,0);
 assert.equal(similarUseGroup("cheese",[n,s],[no,se,{...se,id:"duplicate"}],rate,now).SE.length,0);
 assert.equal(similarUseGroup("cheese",[n,s],[no,{...se,location_verified:false}],rate,now).SE.length,0);
 assert.equal(similarUseGroup("cheese",[n,s],[no,se],null,now).estimatePercent,null);
});

const later=new Date("2026-12-14T16:00:00Z"), laterRate={rate:95.1,rate_date:"2026-12-11"};
const renewed={...se,id:"6b1f790117d7a2b06cdafe0b",confirmed_at:"2026-12-14T05:05:01.202Z",valid_until:"2026-12-20",raw:JSON.stringify({name:s.name,description:s.variant_description,valid_until:"2026-12-20",url:s.source_url})};
const langta={...s,id:"6ae819d936e32d785efb1fb7",brand:"Längta",quantity:900,unit:"g",sold_by_weight:false,source_product_id:"maximat-svinesund:gouda/edamer:längta, 900 g",source_url:"https://www.maximatsvinesund.se/ukens-tilbud",variant_description:"Längta, 900 g"};
const langtaObs=obs(langta,"6b163df21aac56a7134abca2",59.95,{store_id:"6addf2a70bac1ab660d132bf",store_name:"MaxiMat Svinesund",confirmed_at:"2026-12-14T05:05:01.202Z",valid_until:"2026-12-20",raw:JSON.stringify({name:langta.name,description:langta.variant_description,valid_until:"2026-12-20",url:langta.source_url})});
test("December 14 cheese offers survive expired current row and retain per kg/package distinction",()=>{
 const g=similarUseGroup("cheese",[n,s,langta],[no,se,renewed,langtaObs],laterRate,later);
 assert.deepEqual(g.SE.map(row=>row.obs.id),[renewed.id,langtaObs.id]);
 assert.equal(g.SE[0].kg,59.95);
 assert.ok(Math.abs(g.SE[1].kg-59.95/.9)<1e-8);
 assert.equal(g.estimatePercent,48);assert.equal(g.percent,null);
});
test("renewals reject conflicting active rows, changed source, terms and malformed proof",()=>{
 for(const patch of [{raw:null},{raw:JSON.stringify({name:"Edamer light",description:s.variant_description,valid_until:renewed.valid_until,url:s.source_url})},{source_url:"https://example.invalid"},{valid_until:"2026-12-21"},{membership_required:true},{max_packages:3},{conditions:"Maks 2"},{price_basis:"package"},{confirmed_at:"2026-12-15T00:00:00Z"},{price:-1},{location_verified:false}]){
  assert.equal(similarUseGroup("cheese",[n,s],[no,se,{...renewed,...patch}],laterRate,later).SE.length,0,JSON.stringify(patch));
 }
 assert.equal(similarUseGroup("cheese",[n,s],[no,se,renewed,{...renewed,id:"conflict",price:1}],laterRate,later).SE.length,0);
 assert.equal(similarUseGroup("cheese",[n,s],[no,se,renewed],laterRate,new Date("2026-12-21T12:00:00Z")).SE.length,0);
});
