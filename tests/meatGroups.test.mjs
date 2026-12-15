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
test("26 unique reviewed product IDs and separate group identities",()=>{
 assert.equal(MEAT_IDS.length,26);
 assert.equal(new Set(MEAT_IDS).size,26);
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

test("turkey bacon keeps four reviewed products separate from pork and chicken",()=>{
 const n={id:"6ae2d397cf27009fc7bf960c",country:"NO",name:"Kalkunbacon",brand:"Prior",quantity:140,unit:"g",barcode:"7039610026233",pack_count:1,variant_description:"Kjøp Kalkunbacon. skivet 140g Prior hos MENY - 46,90 kr | MENY"};
 const single={id:"6add04183bc06e0c9aca4f08",country:"SE",name:"Kalkonbacon",brand:"INGELSTAKALKON",quantity:100,unit:"g",barcode:"7331044002839"};
 const triple={id:"6b1249256797ebdaaf746305",country:"SE",name:"Kalkonbacon 3-pack",brand:"Ingelsta Kalkon",quantity:300,unit:"g",barcode:"7331044080394",pack_count:3};
 const tulip={id:"6add04183bc06e0c9aca4f0c",country:"SE",name:"Kalkonbacon",brand:"TULIP",quantity:110,unit:"g",barcode:"5707196171938"};
 const clock=new Date("2026-12-11T18:30:00Z");
 const common={confirmed_at:"2026-12-11T17:06:49Z",source:"mathem",channel:"online"};
 const g=meatGroup("turkeyBacon",[n,single,triple,tulip],[obs(n,46.9,{confirmed_at:"2026-12-09T05:03:21.422Z"}),obs(single,19.95,common),obs(triple,53.5,common),obs(tulip,22.67,common)],rate,clock);
 assert.ok(Math.abs(g.no.kg-335)<1e-9);assert.ok(Math.abs(g.se.kg-53.5/.3)<1e-9);assert.equal(g.se.product.id,triple.id);assert.equal(g.percent,49);
 assert.equal(g.alternatives.SE.length,3);
 for(const product of [n,single,triple,tulip]){assert.ok(reviewedMeat("turkeyBacon",product));assert.equal(reviewedMeat("sliced",product),null);assert.equal(reviewedMeat("diced",product),null);}
 for(const patch of [{name:"Kycklingbacon"},{name:"Bacon Skivat"},{quantity:100},{pack_count:1},{barcode:"wrong"},{is_demo:true}])assert.equal(reviewedMeat("turkeyBacon",{...triple,...patch}),null);
 assert.equal(meatGroup("turkeyBacon",[triple],[obs(triple,10,{...common,price_type:"multiprice",min_packages:2})],rate,clock).se,null);
});

test("reviewed sliced bacon online campaign remains separate and expires without timestamp changes",async()=>{
 const o={id:"6b1d3d6e0b76166fdd00378b",product_id:slicedSE.id,store_id:"6b12c90ced0dfd03307d522e",store_name:"Mathem",store_country:"SE",source:"mathem",channel:"online",location_verified:false,currency:"SEK",price:37.95,price_type:"offer",price_basis:"package",min_packages:1,membership_required:false,deposit_extra:false,valid_until:"2026-12-31",confirmed_at:"2026-12-12T12:26:22.367Z",source_url:"https://www.mathem.se/se/products/64338-garant-bacon-skivat-3x140g/",conditions:"Kampanje til 31.12.2026 eller så lenge lageret rekker.",is_current:true};
 const at=new Date("2026-12-15T12:00:00Z");
 const run=(rows=[o],products=[sliced,slicedSE],clock=at)=>meatGroup("sliced",products,[obs(sliced,43.9,{confirmed_at:"2026-12-13T05:00:00Z"}),...rows],rate,clock);
 const g=run();
 assert.equal(g.se,null);assert.equal(g.percent,null);assert.equal(g.alternatives.SE.length,0);
 assert.equal(g.conditionalOffer.obs.id,o.id);assert.equal(g.conditionalOffer.obs.confirmed_at,o.confirmed_at);
 assert.ok(Math.abs(g.conditionalOffer.kg-37.95/.42)<1e-9);
 const {borderGroupResult}=await import("../src/lib/borderGroupView.js");
 assert.equal(borderGroupResult(g,at).conditionalOffer,null);
 for(const patch of [{price:35},{max_packages:2},{membership_required:true},{deposit_extra:true},{channel:"store"},{confirmed_at:"2026-12-15"},{conditions:"Kun medlem"},{is_demo:true},{is_current:false}]){
  assert.equal(run([{...o,...patch}]).conditionalOffer,null);
 }
 assert.equal(run([o,{...o,id:"conflict"}]).conditionalOffer,null);
 assert.equal(run([o],[sliced,{...slicedSE,quantity:400}]).conditionalOffer,null);
 assert.equal(run([o],undefined,new Date("2026-12-21")).conditionalOffer,null);
 assert.equal(run([o],undefined,new Date("2027-01-01")).conditionalOffer,null);
});
