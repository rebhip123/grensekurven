import test from "node:test";
import assert from "node:assert/strict";
import { COLA_OFFER_ID, COLA_OFFER_DEFINITION, reviewedColaOffer } from "../src/lib/colaLocalOffer.js";
import { visibleGroceryGroups } from "../src/lib/groceryGroupView.js";
import { reviewedDrink } from "../src/lib/drinkGroups.js";
const url="https://www.nordbysupermarket.se/ukens-tilbud",now=new Date("2026-12-11T14:00:00Z");
const p={id:COLA_OFFER_ID,country:"SE",name:"Coca-Cola / Cola-Cola Zero Sugar",brand:null,quantity:7.92,unit:"l",package_label:"24x0,33 liter",variant_description:"24x0,33 liter, Retro",is_variant_group:true,sold_by_weight:false,source:"store_offers",source_product_id:"nordby-supermarket:coca-cola / cola-cola zero sugar:24x0,33 liter, retro",source_url:url,is_demo:false,is_sample:false};
const o={id:"6b163deeb379e39c78c7e51d",product_id:p.id,store_id:"6addf2a324ba790c4ed98a82",store_name:"Nordby Supermarket",store_country:"SE",source:"store_offers",source_url:url,channel:"store",location_verified:true,currency:"SEK",price:79.95,price_type:"offer",price_basis:"package",unit_price:10.09,unit_price_unit:"l",deposit_extra:true,max_packages:5,min_packages:1,membership_required:false,valid_until:"2026-12-13",confirmed_at:"2026-12-11T05:01:16.561Z",is_current:true,is_demo:false,is_sample:false};
test("reviewed local mixed cola offer has correct litre price and no ordinary saving percentage",()=>{
 const g=reviewedColaOffer([p],[o],now);assert.ok(g);assert.equal(g.percent,null);assert.equal(g.obs.max_packages,5);assert.ok(Math.abs(g.unitPrice-79.95/7.92)<1e-9);
 assert.equal(reviewedDrink("original",p),null);assert.equal(reviewedDrink("zero",p),null);
});
test("expiry, changed terms, source, identity, duplicate current price and future time fail closed",()=>{
 for(const patch of [{max_packages:4},{deposit_extra:false},{location_verified:false},{membership_required:true},{price:1},{unit_price:1},{valid_until:"2026-12-20"},{conditions:"Medlem"},{min_packages:2},{confirmed_at:"2026-12-12T00:00:00Z"},{is_current:false}])assert.equal(reviewedColaOffer([p],[{...o,...patch}],now),null);
 for(const patch of [{quantity:24},{is_variant_group:false},{package_uncertain:true},{name:"Coca-Cola Zero"}])assert.equal(reviewedColaOffer([{...p,...patch}],[o],now),null);
 assert.equal(reviewedColaOffer([p],[o,{...o,id:"duplicate"}],now),null);
 assert.equal(reviewedColaOffer([p],[o],new Date("2026-12-14T00:01:00Z")),null);
});
test("local offer search works for Cola, Zero and Original, not Pepsi or meat",()=>{
 const g={...COLA_OFFER_DEFINITION,result:reviewedColaOffer([p],[o],now)};
 for(const query of ["Cola","Zero","Coca-Cola Original"])assert.equal(visibleGroceryGroups([g],{query,category:"Drikke"}).length,1);
 assert.equal(visibleGroceryGroups([g],{query:"Pepsi"}).length,0);
 assert.equal(visibleGroceryGroups([g],{category:"Kjøtt"}).length,0);
});

test("real Dec 20 successor survives expired historical row; future weeks require exact feed identity",()=>{
 const key="store_offers:df68631ef8760c2ca4616447bc223cabae589faa6e14f1ec688b034ff06ec8ec";
 const product={...p,dedup_key:key};
 const at=new Date("2026-12-15T12:00:00Z");
 const fresh={...o,id:"6b1f790117d7a2b06cdafe0d",confirmed_at:"2026-12-15T05:03:45.122Z",valid_until:"2026-12-20",dedup_key:key+":2026-12-20:offer",raw:JSON.stringify({name:p.name,description:p.variant_description,valid_until:"2026-12-20",url})};
 const run=(rows,clock=at,pr=product)=>reviewedColaOffer([pr],rows,clock);
 const g=run([o,fresh]);assert.ok(g);assert.equal(g.obs.id,fresh.id);assert.equal(g.percent,null);
 const next={...fresh,id:"next",price:89.95,unit_price:Math.round(89.95/7.92*100)/100,max_packages:3,confirmed_at:"2026-12-21T05:00:00Z",valid_until:"2026-12-27",dedup_key:key+":2026-12-27:offer",raw:JSON.stringify({name:p.name,description:p.variant_description,valid_until:"2026-12-27",url})};
 assert.equal(run([o,fresh,next],new Date("2026-12-21T12:00:00Z")).obs.max_packages,3);
 for(const patch of [{raw:"{}"},{raw:"invalid"},{dedup_key:"wrong"},{max_packages:null},{max_packages:0},{deposit_extra:false},{membership_required:undefined},{membership_required:true},{conditions:"Kun medlem"},{min_packages:2},{unit_price:1},{source:"mathem"},{valid_until:"2026-12-21"},{confirmed_at:"2026-12-16"}]){
  assert.equal(run([o,{...fresh,...patch}]),null,JSON.stringify(patch));
 }
 assert.equal(run([o,fresh,{...fresh,id:"conflict"}]),null);
 assert.equal(run([o,fresh],at,{...product,dedup_key:"wrong"}),null);
 assert.equal(run([o,fresh],new Date("2026-12-21T12:00:00Z")),null);
});
