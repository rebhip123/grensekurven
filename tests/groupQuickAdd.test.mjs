import test from "node:test";
import assert from "node:assert/strict";
import { groupQuickAdd } from "../src/lib/groupQuickAdd.js";
const now=new Date("2026-12-10T20:00:00Z");
const p={id:"fixture-se",name:"Baconterninger",brand:"Majesty",country:"SE",quantity:500,unit:"g"};
const o={id:"fixture-price",product_id:p.id,store_id:"fixture-store",store_country:"SE",currency:"SEK",price:39.95,price_type:"offer",price_basis:"package",is_current:true,confirmed_at:"2026-12-10T05:00:00Z",valid_until:"2026-12-13"};
const row={product:p,obs:o,kg:79.9};
test("quick-add selects exactly the Swedish winning product and one known package",()=>{
 assert.deepEqual(groupQuickAdd(row,now),{productId:p.id,productName:"Majesty Baconterninger"});
});
test("no quick-add for loose weight, uncertain or invalid packages, and mismatched prices",()=>{
 for(const patch of [{sold_by_weight:true},{package_uncertain:true},{quantity:0},{unit:"stk"},{is_variant_group:true},{country:"NO"},{is_demo:true}])
  assert.equal(groupQuickAdd({...row,product:{...p,...patch}},now),null);
 assert.equal(groupQuickAdd({...row,variableWeight:true},now),null);
 assert.equal(groupQuickAdd({...row,kg:1},now),null);
 assert.equal(groupQuickAdd(null,now),null);
});
test("quick-add rejects expired, future, conditional, deposit and unit-price observations",()=>{
 for(const patch of [{price_basis:"unit"},{price_basis:"bundle"},{valid_until:"2026-12-09"},{confirmed_at:"2026-12-11T00:00:00Z"},{membership_required:true},{min_packages:2},{max_packages:3},{conditions:"Medlem"},{deposit_extra:true},{product_id:"other"},{currency:"NOK"},{is_current:false},{price:1},{store_id:null}])
  assert.equal(groupQuickAdd({...row,obs:{...o,...patch}},now),null,JSON.stringify(patch));
});
