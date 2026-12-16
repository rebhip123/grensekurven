import test from "node:test";
import assert from "node:assert/strict";
import { minceGroup, reviewedMince } from "../src/lib/minceGroup.js";
const now=new Date("2026-12-10T19:00:00Z");
const rate={rate:95.81,rate_date:"2026-12-07"};
const no={id:"6ae3416c92f7b4d0f7cffa52",country:"NO",name:"Kjøttdeig 14% Fett",brand:"First price",quantity:400,unit:"g",barcode:"7035620041709",variant_description:"Kjøp Kjøttdeig 14% Fett. 400g First Price hos MENY - 64,90 kr | MENY"};
const se={id:"6af002e4938fc5b93f2134dc",country:"SE",name:"Nötfärs 20% Irland",brand:"",quantity:1000,unit:"g",barcode:"2355022600003"};
const lean={id:"6af002e4938fc5b93f2134df",country:"SE",name:"Nötfärs 12% Sverige",brand:"Garant",quantity:500,unit:"g",barcode:"7340045504167"};
const row=(p,price,patch={})=>({id:p.id+"-price",product_id:p.id,store_id:"store-"+p.country,store_country:p.country,currency:p.country==="NO"?"NOK":"SEK",price,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:"2026-12-08T09:00:00Z",...patch});
test("group selects the lowest kg price rather than lowest package price, compares approximate products",()=>{
 const products=Object.freeze([Object.freeze(no),Object.freeze(se),Object.freeze(lean)]);
 const obs=[row(no,64.8),row(se,119),row(lean,78.9)];
 const g=minceGroup(products,obs,rate,now);
 assert.ok(Math.abs(g.no.kg-162)<1e-9);
 assert.equal(g.se.kg,119);
 assert.equal(g.se.fat,20);
 assert.equal(g.no.fat,14);
 assert.equal(g.percent,30);
 assert.equal(g.alternatives.SE.length,2);
});
test("different store offers are retained, unit prices not divided twice",()=>{
 const g=minceGroup([no,lean],[row(no,64.8),row(lean,78.9),row(lean,150,{id:"unit",store_id:"other",price_basis:"unit",unit_price_unit:"kg"})],rate,now);
 assert.equal(g.se.kg,150);
 assert.equal(g.alternatives.SE.length,2);
});
test("reject mixed meat, changed quantity, demo, variant, unknown identities",()=>{
 for(const patch of [{name:"Blandfärs"},{name:"Köttfärspaj"},{quantity:2000},{barcode:"wrong"},{is_demo:true},{is_sample:true},{package_uncertain:true},{sold_by_weight:true},{is_variant_group:true},{variant_description:"Kryddad med svin"},{id:"unknown"}])
  assert.equal(reviewedMince({...se,...patch}),null);
});
test("expired, stale, future, conditional and incorrectly denominated observations never win",()=>{
 const patches=[{confirmed_at:"2026-11-30T10:00:00Z"},{confirmed_at:"2026-12-11T10:00:00Z"},{confirmed_at:null},{price_type:"offer",valid_until:"2026-12-09"},{price_type:"offer"},{price_type:"member"},{membership_required:true},{min_packages:2},{max_packages:3},{conditions:"member"},{currency:"NOK"},{price_basis:"bundle"},{is_current:false},{is_sample:true},{store_country:"NO"},{price_basis:"unit",unit_price_unit:"l"}];
 for(const patch of patches){
  const g=minceGroup([no,se],[row(no,64.8),row(se,1,patch)],rate,now);
  assert.equal(g.se,null,JSON.stringify(patch));
  assert.equal(g.percent,null);
 }
});
test("a documented active campaign can win; an undated or malformed campaign cannot",()=>{
 const ordinary=row(se,119);
 for(const valid_until of [undefined,"not-a-date","2026-12-09"]){
  const offer=row(se,80,{id:"offer",price_type:"offer",valid_until});
  assert.equal(minceGroup([se],[ordinary,offer],rate,now).se.kg,119);
 }
 const active=row(se,80,{id:"offer",price_type:"offer",valid_until:"2026-12-13"});
 assert.equal(minceGroup([se],[ordinary,active],rate,now).se.kg,80);
});
test("newest observation per store wins, conflicting timestamps fail closed",()=>{
 const old=row(se,1,{id:"old",confirmed_at:"2026-12-05T09:00:00Z"});
 const current=row(se,119);
 assert.equal(minceGroup([se],[old,current],rate,now).se.kg,119);
 assert.equal(minceGroup([se],[current,{...current,id:"conflict",price:1}],rate,now).se,null);
});
test("missing or older exchange rate leaves SEK price but suppresses percentage",()=>{
 for(const r of [null,{rate:95.81,rate_date:"2026-11-20"},{rate:95.81,rate_date:"2026-12-11"}]){
  const g=minceGroup([no,se],[row(no,64.8),row(se,119)],r,now);
  assert.equal(g.se.kg,119);
  assert.equal(g.percent,null);
 }
});

test("Coop unknown-fat products remain comparable without fabricated fat values",()=>{
 const p={id:"6add04183bc06e0c9aca4efa",country:"SE",name:"Nötfärs",brand:"Coop",quantity:800,unit:"g",barcode:"7300156573728"};
 const g=minceGroup([no,p],[row(no,64.8),row(p,124)],rate,now);
 assert.equal(g.se.kg,155);
 assert.equal(g.se.fat,null);
 assert.equal(g.percent,8);
});

 test("Grilstad 600 g shows documented fat and meat content, not pure beef",()=>{
 const g={id:"6b1301cfd2bdc624f21895d5",country:"NO",name:"Kjøttdeig av storfe",brand:"Grilstad",quantity:600,unit:"g",pack_count:1};
 const info=reviewedMince(g);assert.equal(info.fat,14);assert.equal(info.detail,"94 % storfekjøtt, tilsatt vann og salt");
 assert.equal(reviewedMince({...g,quantity:400}),null);
 const result=minceGroup([g,lean],[row(g,124.9),row(lean,78.9)],rate,now);
 assert.ok(Math.abs(result.no.kg-124.9/.6)<1e-8);assert.equal(result.no.detail,info.detail);
 assert.equal(reviewedMince(lean).detail,undefined);
 });

test("reviewed variable-weight Mathem observations contribute actual SEK/kg without relaxing other conditions",()=>{
 const at=new Date("2026-12-15T10:00:00Z"),fx={rate:95.38,rate_date:"2026-12-14"};
 const garant={id:"6af002e4938fc5b93f2134de",country:"SE",name:"Nötfärs 12% Sverige",brand:"Garant",quantity:1000,unit:"g",barcode:"2355022200005"};
 const scan={id:"6af002e4938fc5b93f2134d8",country:"SE",name:"Nötfärs 12%",brand:"Scan",quantity:1000,unit:"g",barcode:"7300205389003"};
 const rows=[
  {
    "store_id": "6b12c90ced0dfd03307d522e",
    "source": "mathem",
    "channel": "online",
    "price_type": "regular",
    "price_basis": "unit",
    "unit_price_unit": "kg",
    "confirmed_at": "2026-12-12T15:22:49.373Z",
    "currency": "SEK",
    "id": "6b1d66cba6045fb2bce9c8d1",
    "product_id": "6af002e4938fc5b93f2134de",
    "source_url": "https://www.mathem.se/se/products/33300-garant-notfars-svensk-12/",
    "price": 158,
    "conditions": "Mathem oppgir «ca 1 kg» med varierende vekt, og prisen justeres etter faktisk vekt på leveringsdagen. Registrert som pris per kg, ikke som fast pakkepris."
  },
  {
    "store_id": "6b12c90ced0dfd03307d522e",
    "source": "mathem",
    "channel": "online",
    "price_type": "regular",
    "price_basis": "unit",
    "unit_price_unit": "kg",
    "confirmed_at": "2026-12-12T15:22:49.373Z",
    "currency": "SEK",
    "id": "6b1d66ca2f211474cd1874a1",
    "product_id": "6af002e4938fc5b93f2134d8",
    "source_url": "https://www.mathem.se/se/products/2239-scan-notfars-12/",
    "price": 160,
    "conditions": "Mathem oppgir «ca 1000 g» med varierende vekt, og prisen justeres etter faktisk vekt på leveringsdagen. Registrert som pris per kg, ikke som fast pakkepris."
  }
].map(o=>({...o,store_country:"SE",is_current:true}));
 const result=minceGroup([no,garant,scan],[row(no,64.8,{confirmed_at:"2026-12-13T05:02:39.570Z"}),...rows],fx,at);
 assert.equal(result.se.kg,158);assert.equal(result.alternatives.SE.length,2);assert.equal(result.percent,7);
 const reconfirmed={...rows[1],confirmed_at:"2026-12-16T19:05:47.665Z"};
 const later=new Date("2026-12-16T20:00:00Z");
 assert.equal(minceGroup([scan],[reconfirmed],fx,later).se.kg,160);
 assert.equal(minceGroup([scan],[{...reconfirmed,price:1}],fx,later).se,null);
 for(const patch of [{conditions:"Medlemspris"},{price:1},{id:"unreviewed"},{confirmed_at:"2026-12-12T15:22:48.000Z"},{confirmed_at:"2026-12-15T11:00:00Z"},{confirmed_at:"invalid"},{source:"primat"},{membership_required:true}]){
  assert.equal(minceGroup([garant],[{...rows[0],...patch}],fx,at).se,null,JSON.stringify(patch));
 }
});


test("reviewed Norwegian lean beef mince joins existing beef group, not mixed mince",()=>{
 const products=[
  {
    "id": "6b1d66c9bccf02c5865d3ee3",
    "country": "NO",
    "name": "Karbonadedeig av storfe 5%",
    "brand": "Vår Laveste Pris",
    "quantity": 400,
    "unit": "g",
    "barcode": null,
    "variant_description": "Karbonadedeig av storfe, 400 g, levert av Grilstad AS. Ingredienser: storfekjøtt (94 %), vann, salt. Næringsdeklarasjonen oppgir 4,7 g fett per 100 g og 1 g salt per 100 g, mens produktnavnet angir 5 %. Produsert i Norge.",
    "pack_count": 1,
    "source": "oda",
    "source_product_id": "63589",
    "source_url": "https://oda.com/no/products/63589-var-laveste-pris-karbonadedeig-av-storfe-5/"
  },
  {
    "id": "6b1d66c997b2b301930d1ba0",
    "country": "NO",
    "name": "Karbonadedeig 100% storfe uten salt og vann",
    "brand": "Gilde",
    "quantity": 400,
    "unit": "g",
    "barcode": null,
    "variant_description": "Gilde Karbonadedeig av 100 % storfekjøtt, 400 g. Eneste ingrediens er storfekjøtt, uten tilsatt salt og vann. Næringsdeklarasjonen oppgir 5 g fett per 100 g. Produsert i Norge.",
    "pack_count": 1,
    "source": "oda",
    "source_product_id": "70184",
    "source_url": "https://oda.com/no/products/70184-gilde-karbonadedeig-100-storfe-uten-salt-og-vann-5/"
  }
];
 for(const p of products){
  assert.equal(reviewedMince(p).fat,5);
  for(const patch of [{name:"Blandfärs"},{source:"unknown"},{pack_count:2},{variant_description:"Svinekjøtt"},{quantity:500}]) assert.equal(reviewedMince({...p,...patch}),null);
 }
 const [cheap,gilde]=products;
 const result=minceGroup(products,[row(cheap,75.5),row(gilde,102.5)],rate,now);
 assert.equal(result.alternatives.NO.length,2);
 assert.equal(result.no.product.id,cheap.id);
 assert.equal(result.no.kg,75.5/.4);
 assert.match(result.no.detail,/94 %/);
});
