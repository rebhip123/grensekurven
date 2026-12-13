import test from "node:test";
import assert from "node:assert/strict";
import { tripEstimate } from "../src/lib/tripEstimate.js";
import { nationalEstimate } from "../src/lib/fuelView.js";
import { readFileSync } from "node:fs";
const now=Date.parse("2026-12-12T12:00:00Z");
const rate={currency:"SEK",rate:96,rate_date:"2026-12-11"};
const no={country:"NO",fuel:"bensin95",currency:"NOK",price:22,is_average:true,source:"ssb",price_date:"2026-10-31"};
const se={country:"SE",fuel:"bensin95",currency:"SEK",price:17,is_average:true,source:"eu_weekly_oil_bulletin",price_date:"2026-12-07"};
const base={groceries:{count:4,saving:840},totalRows:4,no,se,rate,liters:40,extraCost:95,now};
test("trip estimate includes signed fuel difference and subtracts incremental cost exactly once",()=>{
  assert.deepEqual(tripEstimate(base),{grocerySaving:840,fuelSaving:227.2,extraCost:95,net:972.2,count:4,totalRows:4,partial:false,estimated:true});
});
test("partial grocery coverage remains explicit and no food input is mutated",()=>{
  const groceries=Object.freeze({count:2,saving:100});
  const result=tripEstimate({...base,groceries});
  assert.equal(result.partial,true);
  assert.equal(result.count,2);
  assert.equal(groceries.saving,100);
});
test("higher Swedish fuel and grocery costs cannot be treated as savings",()=>{
  const result=tripEstimate({...base,groceries:{count:4,saving:-50},se:{...se,price:30}});
  assert.equal(result.fuelSaving,-272);
  assert.equal(result.net,-417);
});
test("missing, demo, local or old prices and missing or guided rates block total",()=>{
  for(const patch of [{no:null},{se:null},{se:{...se,source:"demo"}},{se:{...se,is_average:false}},{se:{...se,price_date:"2026-11-01"}},{rate:null},{rate:{...rate,rate_date:"2026-11-26"}},{se:{...se,fuel:"diesel"}}])
    assert.equal(tripEstimate({...base,...patch}),null);
});
test("reject invalid quantity, costs and grocery coverage",()=>{
  for(const patch of [{liters:0},{liters:.5},{liters:201},{liters:"40"},{extraCost:-1},{extraCost:NaN},{extraCost:"95"},{groceries:{count:0,saving:0}},{groceries:{count:5,saving:100}},{groceries:{count:4,saving:null}},{totalRows:0}])
    assert.equal(tripEstimate({...base,...patch}),null);
});
test("same fuel price difference can be zero and cost defaults to zero",()=>{
  const result=tripEstimate({...base,no:{...no,price:16.32},extraCost:undefined});
  assert.equal(result.fuelSaving,0);
  assert.equal(result.net,840);
});

test("one comparable grocery combines normally; zero or unavailable groceries keep standalone fuel estimate",()=>{
  const one=tripEstimate({...base,groceries:{count:1,saving:40},totalRows:1});
  assert.equal(one.net,172.2);
  assert.equal(one.count,1);
  for(const groceries of [null,{count:0,saving:null}]){
    assert.equal(tripEstimate({...base,groceries,totalRows:0}),null);
    assert.ok(Math.abs(nationalEstimate(no,se,rate,40,now).difference-227.2)<1e-8);
  }
});
test("add fuel action is independent of grocery count and present before list creation",()=>{
  const component=readFileSync(new URL("../src/components/shopping/ShoppingTripEstimate.jsx",import.meta.url),"utf8");
  const page=readFileSync(new URL("../src/pages/ShoppingList.jsx",import.meta.url),"utf8");
  assert.match(component,/Legg til drivstoff/);
  assert.match(component,/<Link to="\/drivstoff"/);
  assert.match(component,/onClick=\{remove\}/);
  assert.doesNotMatch(component,/if\s*\(!groceries\?\.count\)\s*return null/);
  assert.match(page,/<ShoppingTripEstimate groceries=\{null\} totalRows=\{0\}/);
  assert.match(page,/<ShoppingTripEstimate key=\{list.id\}/);
});
