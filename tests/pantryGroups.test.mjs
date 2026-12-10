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
test("eight pantry identities are unique, separate from meat, and roast is visible",()=>{
 assert.equal(PANTRY_IDS.length,8);
 assert.equal(new Set([...PANTRY_IDS,...MEAT_IDS]).size,30);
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
