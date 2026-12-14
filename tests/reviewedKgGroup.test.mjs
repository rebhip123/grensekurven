import test from "node:test";
import assert from "node:assert/strict";
import { reviewedKgGroup } from "../src/lib/reviewedKgGroup.js";

// Synthetic fixtures only, not prices or identities for the live catalogue.
const now = new Date("2026-12-10T19:00:00Z");
const rate = {rate:95.81,rate_date:"2026-12-07"};
const p = (id,country,quantity,name) => ({id,country,quantity,unit:"g",name});
const no = p("fixture-no","NO",250,"Baconterninger");
const se = p("fixture-se","SE",500,"Tärnat bacon");
const sliced = p("fixture-slice","SE",500,"Skivat bacon");
const chicken = p("fixture-chicken","SE",2000,"Kycklingfilé");
const review = product => [no,se].some(x => x.id===product.id && x.name===product.name && x.country===product.country && x.quantity===product.quantity && x.unit===product.unit) ? {} : null;
const obs = (product,price,patch={}) => ({id:product.id+"-obs",product_id:product.id,store_id:"store-"+product.country,store_country:product.country,currency:product.country==="NO"?"NOK":"SEK",price,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:"2026-12-08T09:00:00Z",...patch});
test("generic group uses explicit reviewed membership and unit price across package sizes",()=>{
 const g=reviewedKgGroup([no,se,sliced,chicken],[obs(no,50),obs(se,40),obs(sliced,1),obs(chicken,1)],rate,review,now);
 assert.equal(g.no.kg,200);
 assert.equal(g.se.kg,80);
 assert.equal(g.alternatives.SE.length,1);
 assert.equal(g.percent,62);
});
test("same-time conflicting package and unit observations do not qualify",()=>{
 const base=obs(se,40);
 const g=reviewedKgGroup([no,se],[obs(no,50),base,{...base,id:"conflict",price_basis:"unit",unit_price_unit:"kg"}],rate,review,now);
 assert.equal(g.se,null);
 assert.equal(g.percent,null);
});
test("upcoming local offer and conditional prices do not win",()=>{
 for(const patch of [{price_type:"offer",valid_from:"2026-12-11",valid_until:"2026-12-13"},{membership_required:true},{min_packages:2},{confirmed_at:"2026-12-11T09:00:00Z"}]){
  const g=reviewedKgGroup([no,se],[obs(no,50),obs(se,1,patch)],rate,review,now);
  assert.equal(g.se,null);
  assert.equal(g.percent,null);
 }
});
test("a missing comparator is not replaced by an unrelated item",()=>{
 const g=reviewedKgGroup([se,sliced],[obs(se,40),obs(sliced,1)],rate,review,now);
 assert.equal(g.no,null);
 assert.equal(g.percent,null);
});
