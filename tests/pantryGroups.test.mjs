import test from "node:test";
import assert from "node:assert/strict";
import { PANTRY_IDS, reviewedPantry, pantryGroup } from "../src/lib/pantryGroups.js";
import { MEAT_IDS } from "../src/lib/meatGroups.js";
const now=new Date("2026-12-10T20:00:00Z");
const rate={rate:95.81,rate_date:"2026-12-07"};
const no={id:"6b129cb5db099757738796be",country:"NO",name:"Mellanrost filtermalt",brand:"Löfbergs",quantity:450,unit:"g"};
const se={id:"6b17310bfd48f4950a991bcf",country:"SE",name:"Bryggkaffe Mellanrost",brand:"Löfbergs",quantity:450,unit:"g",variant_description:"450 g, mellanrost, bryggkaffe"};
const dark={...se,id:"6b17310bfd48f4950a991bce",name:"Bryggkaffe Kharisma",variant_description:"450 g, mörkrost, bryggkaffe"};
const fetaNO={id:"6ae3416c92f7b4d0f7cffa5a",country:"NO",name:"Fetaost Gresk",brand:"Jacobs utvalgte",quantity:150,unit:"g",barcode:"7035620059087",pack_count:1,variant_description:"Kjøp Fetaost Gresk. Pdo 150g Jacobs Utvalgte hos MENY - 65,50 kr | MENY"};
const fetaSE={id:"6add8d7bacf929552cd7f154",country:"SE",name:"Fetaost",brand:"Olympus",quantity:100,unit:"g",barcode:"5202178005060"};
const obs=(p,price,patch={})=>({id:p.id+"-obs",product_id:p.id,store_id:"store-"+p.country,store_country:p.country,currency:p.country==="NO"?"NOK":"SEK",price,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:"2026-12-07T22:20:02.753Z",...patch});
test("twenty-eight pantry identities are unique, separate from meat, and roast is visible",()=>{
 assert.equal(PANTRY_IDS.length,28);
 assert.equal(new Set([...PANTRY_IDS,...MEAT_IDS]).size,50);
 assert.match(reviewedPantry("coffee",dark).detail,/Mørkbrent/);
 for(const patch of [{name:"Kaffekapslar"},{name:"Kaffebönor"},{quantity:500},{is_variant_group:true},{variant_description:"450 g, hela bönor"}])assert.equal(reviewedPantry("coffee",{...se,...patch}),null);
 assert.equal(reviewedPantry("coffee",fetaSE),null);
});
test("coffee compares single-package regular prices and excludes limits and multibuy",()=>{
 const g=pantryGroup("coffee",[no,se,dark],[obs(no,118.9),obs(se,73.95),obs(dark,73.95),obs(no,95.12,{id:"no-offer",price_type:"offer",valid_until:"2026-12-19",max_packages:10,conditions:"Maks 10 per kunde"}),obs(se,139,{id:"bundle",price_basis:"bundle",price_type:"multiprice",min_packages:2})],rate,now);
 assert.equal(g.percent,40);
 assert.equal(g.alternatives.NO.length,1);
 assert.equal(g.alternatives.SE.length,2);
});
test("feta excludes salad cheese and compares package sizes correctly",()=>{
 const g=pantryGroup("feta",[fetaNO,fetaSE],[obs(fetaNO,65.5),obs(fetaSE,16.04)],rate,now);
 assert.ok(Math.abs(g.no.kg-436.6666666666667)<1e-8);
 assert.ok(Math.abs(g.se.kg-160.4)<1e-8);
 assert.equal(g.percent,65);
 assert.equal(reviewedPantry("feta",{...fetaSE,name:"Salladsost"}),null);
 assert.ok(reviewedPantry("feta",{...fetaNO,variant_description:fetaNO.variant_description.replace("65,50","69,90")}));
});

const jarNO={id:"6b129f4ebea9e04792c1a940",country:"NO",name:"Jarlsberg",brand:"TINE",quantity:700,unit:"g",pack_count:1,sold_by_weight:false,variant_description:"Hel bit, 700 g"};
const jarSE={id:"6b03c95443a0f2fbf0762c34",country:"SE",name:"Jarlsberg",brand:"Tine",quantity:1,unit:"kg",sold_by_weight:true,variant_description:"Tine, hel bit (ca. 830 g)"};
const jarOffer={price_basis:"unit",unit_price_unit:"kg",price_type:"offer",valid_until:"2026-12-13",confirmed_at:"2026-12-10T05:01:25.745Z"};
test("Jarlsberg compares actual package price and explicit loose-weight kg price",()=>{
 const g=pantryGroup("jarlsberg",[jarNO,jarSE],[obs(jarNO,133.5),obs(jarSE,89.95,jarOffer)],rate,now);
 assert.ok(Math.abs(g.no.kg-190.71428571428572)<1e-8);
 assert.equal(g.se.kg,89.95);
 assert.equal(g.percent,55);
 assert.equal(g.se.variableWeight,true);
});
test("loose-weight price must explicitly be per kg and current; sliced is excluded",()=>{
 for(const patch of [{price_basis:"package"},{unit_price_unit:"g"},{unit_price_unit:null},{valid_until:"2026-12-06"},{conditions:"Medlem"},{confirmed_at:"2026-12-11T00:00:00Z"}]){
  assert.equal(pantryGroup("jarlsberg",[jarSE],[obs(jarSE,1,{...jarOffer,...patch})],rate,now).se,null);
 }
 for(const patch of [{sold_by_weight:false},{variant_description:"Skivet, 600 g"},{brand:"Skivet"},{quantity:0.83},{package_uncertain:true}]){
  assert.equal(reviewedPantry("jarlsberg",{...jarSE,...patch}),null);
 }
});

const oatsNO={id:"6ae3416c92f7b4d0f7cffa5b",country:"NO",name:"Havregryn",brand:"Urkraft",quantity:1.2,unit:"kg",barcode:"7020655841165",pack_count:1,variant_description:"Kjøp Havregryn. Lettkokte 1,2kg Urkraft hos MENY - 29,90 kr | MENY"};
const oatsSE={id:"6add044aa1bbb99de4fbcebe",country:"SE",name:"Havregryn",brand:"GARANT",quantity:1500,unit:"g",barcode:"7311043026838"};
const oatsPrice={"id":"6b19c3cb94552536f907376e","product_id":"6add044aa1bbb99de4fbcebe","store_id":"6b12c90ced0dfd03307d522e","store_country":"SE","source":"mathem","channel":"online","source_url":"https://www.mathem.se/se/products/47859-garant-havregryn/","price_type":"regular","price_basis":"package","confirmed_at":"2026-12-09T21:10:32.089Z","price":20.77,"currency":"SEK","conditions":"Ordinær nettpris hos Mathem, 1,5 kg. Ikke en fysisk grensebutikkpris.","is_current":true};
test("oats accepts only the reviewed informational source note, computes same kg basis",()=>{
 const g=pantryGroup("oats",[oatsNO,oatsSE],[obs(oatsNO,24.9),oatsPrice],rate,now);
 assert.ok(Math.abs(g.no.kg-20.75)<1e-8);
 assert.ok(Math.abs(g.se.kg-20.77/1.5)<1e-8);
 assert.equal(g.percent,36);
 assert.match(reviewedPantry("oats",oatsNO).detail,/Lettkokte/);
});
test("informational-note exception cannot authorize changed source or purchase requirements",()=>{
 for(const patch of [{id:"other"},{conditions:oatsPrice.conditions+" Maks 2"},{source:"store_offers"},{store_id:"other"},{channel:"physical"},{source_url:"https://example.invalid"},{price:1},{confirmed_at:"2026-12-10T19:00:00Z"},{membership_required:true},{max_packages:3},{min_packages:2},{price_type:"offer",valid_until:"2026-12-13"}]){
  const g=pantryGroup("oats",[oatsSE],[{...oatsPrice,...patch}],rate,now);
  assert.equal(g.se,null,JSON.stringify(patch));
 }
 assert.equal(reviewedPantry("oats",{...oatsSE,name:"Havregryn Fiber"}),null);
 assert.equal(reviewedPantry("oats",{...oatsSE,name:"Havregryn Eko"}),null);
});

test("Philadelphia Original compares the same 200 g product, excludes light or flavoured variants",()=>{
 const n={id:"6b17310bfd48f4950a991bcc",country:"NO",name:"Philadelphia Original",brand:"Philadelphia",quantity:200,unit:"g",variant_description:"Original, 200 g, Philadelphia"};
 const s={id:"6b17310bfd48f4950a991bd0",country:"SE",name:"Färskost Original 21%",brand:"Philadelphia",quantity:200,unit:"g",variant_description:"200 g, färskost 21 %, Philadelphia"};
 const g=pantryGroup("philadelphia",[n,s],[obs(n,36.5),obs(s,20.95)],rate,now);
 assert.equal(g.no.kg,182.5);assert.ok(Math.abs(g.se.kg-104.75)<1e-9);assert.equal(g.percent,45);
 assert.equal(reviewedPantry("philadelphia",{...s,name:"Färskost Light"}),null);
 assert.equal(reviewedPantry("philadelphia",{...n,variant_description:"Vitløk, 200 g, Philadelphia"}),null);
});
test("Norwegian Kharisma is included without admitting different coffee variants",()=>{
 const n={id:"6b129cb5db099757738796bf",country:"NO",name:"Kharisma filtermalt",brand:"Löfbergs",quantity:450,unit:"g"};
 const g=pantryGroup("coffee",[n,dark],[obs(n,124),obs(dark,73.95)],rate,now);
 assert.equal(g.percent,43);assert.match(reviewedPantry("coffee",n).detail,/Mørkbrent/);
 assert.equal(reviewedPantry("coffee",{...n,name:"Kharisma hele bønner"}),null);
});

const turkeyNO={id:"6b129f4ebea9e04792c1a945",country:"NO",name:"Frossent kalkunfilet i form",brand:"Stange",quantity:700,unit:"g",pack_count:1,sold_by_weight:true,variant_description:"Kalkunbryst uten ben og med skinn, fryst, ca. 700 g, variabel vekt"};
const turkeySE={id:"6b0d03b49da4133af3668189",country:"SE",name:"Kalkunstek med skinn",brand:"Granhøj",quantity:1,unit:"kg",sold_by_weight:true,is_variant_group:false,variant_description:"Granhøj, benfri, fryst"};
const turkeyNow=new Date("2026-12-11T12:00:00Z");
const turkeyOffer=obs(turkeySE,99.95,{id:"6b163deeb379e39c78c7e525",price_basis:"unit",unit_price_unit:"kg",price_type:"offer",valid_until:"2026-12-13",confirmed_at:"2026-12-11T05:01:16.561Z",store_id:"6addf2a324ba790c4ed98a82"});
const turkeyOld=obs(turkeyNO,303.5,{id:"6b129f4f979cebe4348f0756",store_id:"6adcd4d57ea641c2daf52b2c",price_basis:"package",unit_price:433.57,unit_price_unit:"kg",confirmed_at:"2026-12-04T09:57:39.343Z"});
test("turkey export has explicit Swedish kg price but estimated Norwegian package must not qualify",()=>{
 const g=pantryGroup("turkey",[turkeyNO,turkeySE],[turkeyOld,turkeyOffer],rate,turkeyNow);
 assert.equal(g.no,null);assert.equal(g.se.kg,99.95);assert.equal(g.percent,null);
});
test("only a corrected explicit kg price activates comparison, and no marinades or uncertain packages",()=>{
 const corrected={...turkeyOld,id:"fixture-new-unit-not-live",price:433.57,price_basis:"unit",confirmed_at:"2026-12-11T11:00:00Z"};
 const g=pantryGroup("turkey",[turkeyNO,turkeySE],[{...turkeyOld,is_current:false},corrected,turkeyOffer],rate,turkeyNow);
 assert.equal(g.no.kg,433.57);assert.equal(g.percent,78);
 for(const patch of [{variant_description:"Granhøj, smørmarinert"},{sold_by_weight:false},{package_uncertain:true},{is_variant_group:true},{quantity:0}])assert.equal(reviewedPantry("turkey",{...turkeySE,...patch}),null);
 assert.equal(pantryGroup("turkey",[turkeyNO,turkeySE],[corrected,turkeyOffer],rate,new Date("2026-12-14T01:00:00Z")).se,null);
});
