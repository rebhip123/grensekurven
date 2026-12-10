import test from "node:test";
import assert from "node:assert/strict";
import { MEAT_IDS, reviewedMeat, meatGroup } from "../src/lib/meatGroups.js";
const now=new Date("2026-12-10T20:00:00Z");
const rate={rate:95.81,rate_date:"2026-12-07"};
const no={id:"6b129cb5db099757738796c1",country:"NO",name:"Ternet bacon",brand:"Nordfjord",quantity:250,unit:"g"};
const se={id:"6af154576e8a94c2739bbe16",country:"SE",name:"Baconterninger",brand:"Majesty",quantity:500,unit:"g",variant_description:"Majesty, 500 g"};
const other={...se,id:"6af15458e97fffe652df51f6"};
const chicken={id:"6b163df0f3832bbe70fd341e",country:"SE",name:"Kyllingbrystfilet",brand:"Guldfågeln",quantity:2,unit:"kg",variant_description:"Guldfågeln, fryst, 2 kg"};
const y={id:"6b1301ebb0d71fdc6627c88f",country:"NO",name:"Kyllingfilet naturell, saktevoksende",brand:"Ytterøy",quantity:1400,unit:"g",pack_count:1};
const sliced={id:"6ae3416c92f7b4d0f7cffa56",country:"NO",name:"Stjernebacon",brand:"Gilde",quantity:140,unit:"g",barcode:"7037204303258",variant_description:"Kjøp Stjernebacon. skivet 140g Gilde hos MENY - 43,90 kr | MENY",pack_count:1};
const slicedSE={id:"6ae576df15f349849f7c656c",country:"SE",name:"Bacon Skivat",brand:"GARANT",quantity:420,unit:"g",barcode:"7340083497353"};
const obs=(p,price,patch={})=>({id:p.id+"-obs",product_id:p.id,store_id:p.id+"-store",store_country:p.country,currency:p.country==="NO"?"NOK":"SEK",price,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:"2026-12-04T10:00:00Z",...patch});
const offer={price_type:"offer",confirmed_at:"2026-12-10T05:01:25.745Z",valid_until:"2026-12-13"};
test("22 unique reviewed product IDs and separate group identities",()=>{
 assert.equal(MEAT_IDS.length,22);
 assert.equal(new Set(MEAT_IDS).size,22);
 assert.ok(reviewedMeat("diced",se));
 assert.equal(reviewedMeat("sliced",se),null);
 assert.equal(reviewedMeat("chicken",se),null);
 for(const patch of [{name:"Kalkonbacon"},{quantity:600},{is_demo:true},{is_sample:true},{sold_by_weight:true},{package_uncertain:true},{is_variant_group:true},{variant_description:"Kycklingbacon"},{pack_count:2}]){
  assert.equal(reviewedMeat("diced",{...se,...patch}),null);
 }
 assert.equal(reviewedMeat("chicken",{...chicken,name:"Strimlet kyllingbrystfilet"}),null);
});
test("diced bacon keeps two valid local store offers and compares per kg",()=>{
 const g=meatGroup("diced",[no,se,other,sliced],[obs(no,48.9),obs(se,39.95,offer),obs(other,39.95,{...offer,valid_until:"2026-12-20"}),obs(sliced,1)],rate,now);
 assert.ok(Math.abs(g.no.kg-195.6)<1e-9);
 assert.equal(g.se.kg,79.9);
 assert.equal(g.percent,61);
 assert.equal(g.alternatives.SE.length,2);
});
test("chicken uses kg and grams and rejects expired local offers",()=>{
 const g=meatGroup("chicken",[chicken,y,se],[obs(chicken,169.95,offer),obs(y,185.7),obs(se,1,offer)],rate,now);
 assert.equal(g.se.kg,84.975);
 assert.equal(g.percent,39);
 assert.equal(meatGroup("chicken",[chicken,y],[obs(chicken,169.95,{...offer,valid_until:"2026-12-06"}),obs(y,185.7)],rate,now).se,null);
 assert.match(reviewedMeat("chicken",chicken).detail,/Fryst/);
});
test("sliced bacon preserves identity when only MENY title price changes",()=>{
 assert.ok(reviewedMeat("sliced",{...sliced,variant_description:sliced.variant_description.replace("43,90","44,90")}));
 assert.equal(reviewedMeat("sliced",{...sliced,variant_description:sliced.variant_description.replace("skivet","terninger")}),null);
 const g=meatGroup("sliced",[sliced,slicedSE,se],[obs(sliced,43.9),obs(slicedSE,38.5),obs(se,1)],rate,now);
 assert.equal(g.percent,72);
 assert.equal(g.alternatives.SE.length,1);
});
