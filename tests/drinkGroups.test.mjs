import test from "node:test";
import assert from "node:assert/strict";
import { DRINK_IDS, reviewedDrink, drinkGroup } from "../src/lib/drinkGroups.js";
const now=new Date("2026-12-10T20:00:00Z"), rate={rate:95.81,rate_date:"2026-12-07"};
const no={id:"6b1301cd2a5d16d0b3f89c34",country:"NO",name:"Pepsi Max 4 x 1,5 l",brand:"Pepsi",quantity:6,unit:"l",pack_count:1};
const se={id:"6b163df272ae8f61a58947e6",country:"SE",name:"Pepsi Max",brand:"",quantity:12,unit:"l",variant_description:"8x1,5 liter"};
const z={id:"6add04310d48451d913300af",country:"SE",name:"Coca-Cola Zero",brand:"Coca-Cola",quantity:1500,unit:"ml",barcode:"5000112689792"};
const orig={id:"6ade5f4368f17840d106c251",country:"NO",name:"Coca-cola",brand:"Coca-cola",quantity:6,unit:"l",barcode:"7090000248093",pack_count:4,variant_description:"Kjøp Coca-cola. 1,5lx4 flaske hos MENY - 109,00 kr | MENY"};
const obs=(p,price,patch={})=>({id:"price-"+p.id,product_id:p.id,store_id:"store-"+p.country,store_country:p.country,currency:p.country==="NO"?"NOK":"SEK",price,price_type:"regular",price_basis:"package",is_current:true,confirmed_at:"2026-12-10T05:00:00Z",deposit_extra:true,...patch});
const noObs=obs(no,94.9,{id:"6b19c298ae52078ba52503ea",store_id:"6adcd4d57ea641c2daf52b2c",source:"oda",channel:"online",confirmed_at:"2026-12-09T21:05:28.305Z",source_url:"https://oda.com/no/products/12592-pepsi-pepsi-max-4-x-15l/",conditions:"Pant 12,00 kr kommer i tillegg og er ikke med i prisen eller literprisen."});
const seObs=obs(se,79.95,{price_type:"offer",valid_until:"2026-12-20"});
test("37 distinct identities keep original, zero and other flavours separate",()=>{
 assert.equal(DRINK_IDS.length,37);assert.equal(new Set(DRINK_IDS).size,37);
 assert.ok(reviewedDrink("zero",z));assert.equal(reviewedDrink("original",z),null);
 assert.ok(reviewedDrink("original",orig));
 for(const patch of [{name:"Pepsi Max Lime"},{quantity:1.5},{is_variant_group:true},{variant_description:"Pepsi Max/Zingo"},{package_uncertain:true}])assert.equal(reviewedDrink("pepsi",{...se,...patch}),null);
});
test("Pepsi Max 6 vs 12 litres, before separate deposit, uses actual package volume",()=>{
 const g=drinkGroup("pepsi",[no,se],[noObs,seObs],rate,now);
 assert.equal(g.unit,"l");assert.ok(Math.abs(g.no.unitPrice-94.9/6)<1e-9);
 assert.ok(Math.abs(g.se.unitPrice-79.95/12)<1e-9);
 assert.equal(g.percent,60);assert.match(g.no.depositLabel,/12 NOK/);
 assert.match(g.se.depositLabel,/beløp ikke oppgitt/);
});
test("unknown deposit basis suppresses percentage but keeps recorded price",()=>{
 const g=drinkGroup("pepsi",[no,se],[noObs,{...seObs,deposit_extra:null}],rate,now);
 assert.equal(g.percent,null);assert.ok(g.se);assert.match(g.missingReason,/pantgrunnlag/);
});
test("expired or conditional prices and altered informational notes never win",()=>{
 for(const patch of [{valid_until:"2026-12-09"},{min_packages:2},{max_packages:3},{price_type:"multiprice",price_basis:"bundle"},{membership_required:true},{conditions:"Medlem"},{confirmed_at:"2026-12-11T05:00:00Z"}])assert.equal(drinkGroup("pepsi",[se],[{...seObs,...patch}],rate,now).se,null);
 assert.equal(drinkGroup("pepsi",[no],[{...noObs,price:1}],rate,now).no,null);
});
test("ml is converted to litres and missing exchange rate suppresses savings",()=>{
 const g=drinkGroup("zero",[z],[obs(z,22.5)],null,now);assert.equal(g.se.unitPrice,15);assert.equal(g.seNok,null);assert.equal(g.percent,null);
});
