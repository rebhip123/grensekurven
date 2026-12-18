import test from "node:test";
import assert from "node:assert/strict";
import { appendManualFuelPrice, manualFuelRow } from "../src/lib/manualFuelPrices.js";
import { loadRecentFuelPrices } from "../src/lib/fuelPriceFeed.js";
import { readLinkedUserFuelPrice, FuelPriceLinkConflict } from "../base44/shared/fuelReportLink.js";
import { FUEL_USER_REPORT_SOURCE } from "../base44/shared/pricePolicy.js";
import { pickFuelPrice } from "../src/lib/fuelView.js";

const now=Date.parse("2026-12-18T15:00:00Z");
const input={country:"SE",fuel:"diesel",price:"19,95",area:"",isAverage:true,source:"Administrasjon",date:"2026-12-18"};
const observation=(extra={})=>({...manualFuelRow(input,now),id:"old",...extra});
function fixture(records=[],extra={}){
  const db=structuredClone(records);const before=structuredClone(db);const calls={create:0,update:0,delete:0,filter:0};
  let lastFilter;
  const entity={
    filter:async(filter,options)=>{
      calls.filter++;lastFilter={filter,options};
      return extra.response??{items:db.filter(r=>r.country===filter.country&&r.fuel===filter.fuel&&
        r.price_date>=filter.price_date.$gte&&r.price_date<filter.price_date.$lt)};
    },
    create:async row=>{calls.create++;if(extra.fail)throw Error("network");const added={...row,id:"new"};db.push(added);return added;},
    update:async()=>{calls.update++;throw Error("overwrite blocked");},
    delete:async()=>{calls.delete++;throw Error("delete blocked");},
  };
  return {db,before,entity,calls,getLastFilter:()=>lastFilter};
}
test("new manual price appends without overwriting historical official and local observations",async()=>{
  const f=fixture([observation({id:"ssb-old",source:"eu_weekly_oil_bulletin",price_date:"2026-12-14"}),observation({id:"local",is_average:false,station_or_area:"Strömstad",source:FUEL_USER_REPORT_SOURCE})]);
  const result=await appendManualFuelPrice(f.entity,input,now);
  assert.equal(result.status,"created");assert.equal(f.db.length,3);
  assert.deepEqual(f.db.slice(0,2),f.before);
  assert.deepEqual(f.calls,{create:1,update:0,delete:0,filter:1});
  assert.equal(f.db[2].price,19.95);
  assert.deepEqual(f.getLastFilter(),{filter:{country:"SE",fuel:"diesel",price_date:{$gte:"2026-12-18",$lt:"2026-12-19"}},options:{limit:100}});
});
test("same day identical manual price is unchanged; conflicting amount or source is held",async()=>{
  for(const [row,status] of [[observation({price_date:"2026-12-18T07:00:00Z"}),"unchanged"],
      [observation({price:21}),"review_required"],[observation({source:"eu_weekly_oil_bulletin"}),"review_required"],
      [observation({is_average:undefined}),"review_required"]]){
    const f=fixture([row]);assert.equal((await appendManualFuelPrice(f.entity,input,now)).status,status);
    assert.deepEqual(f.db,f.before);assert.equal(f.calls.create,0);
  }
});
test("local prices stay separate from national averages and other stations",async()=>{
  const local={...input,isAverage:false,area:"  Circle   K Strömstad "};
  const f=fixture([observation({id:"national"}),observation({id:"other",is_average:false,station_or_area:"OKQ8"})]);
  assert.equal((await appendManualFuelPrice(f.entity,local,now)).status,"created");
  assert.equal(f.db.at(-1).station_or_area,"Circle K Strömstad");
  assert.equal((await appendManualFuelPrice(f.entity,{...local,area:"circle k strömstad"},now)).status,"unchanged");
  const reported=fixture([observation({is_average:false,station_or_area:"Circle K Strömstad",source:FUEL_USER_REPORT_SOURCE})]);
  assert.equal((await appendManualFuelPrice(reported.entity,local,now)).status,"review_required");
  assert.equal(reported.calls.create,0);
});
test("reject malformed amount, date, source, country and ambiguous local input before reading",async()=>{
  for(const patch of [{price:"20kr"},{price:"NaN"},{price:"4,99"},{price:"10.123"},{date:"2026-02-30"},{date:"2026-12-19"},
      {country:"DK"},{fuel:"other"},{isAverage:false,area:""},{source:"USER_REPORT"},{source:FUEL_USER_REPORT_SOURCE},{source:"ssb"}]){
    const f=fixture();await assert.rejects(()=>appendManualFuelPrice(f.entity,{...input,...patch},now));
    assert.equal(f.calls.filter,0);assert.equal(f.calls.create,0);
  }
});
test("truncation, cursor and unexpected query results stop creation",async()=>{
  for(const response of [{items:[],has_more:true},{items:[],next_cursor:"next"},{items:Array.from({length:100},()=>observation())},
      {items:[observation({country:"NO"})]},{}]){
    const f=fixture([],{response});await assert.rejects(()=>appendManualFuelPrice(f.entity,input,now),/Ufullstendig/);
    assert.equal(f.calls.create,0);
  }
});
test("uncertain create is never retried",async()=>{
  const f=fixture([],{fail:true});await assert.rejects(()=>appendManualFuelPrice(f.entity,input,now),/kunne ikke bekreftes/);
  assert.equal(f.calls.create,1);assert.equal(f.calls.update,0);
});
test("public view reads newest 25 per country and fuel instead of one global history page",async()=>{
  const calls=[];
  const history=Array.from({length:130},(_,i)=>observation({id:"no-"+i,country:"NO",currency:"NOK",fuel:"bensin95",price_date:new Date(now-i*86400000).toISOString().slice(0,10)}));
  const other=[observation({id:"swedish-new",fuel:"bensin95"}),observation({id:"swedish-diesel",fuel:"diesel"}),observation({id:"norwegian-diesel",country:"NO",currency:"NOK"})];
  const entity={filter:async(group,options)=>{calls.push({group,options});return {items:[...history,...other].filter(r=>r.country===group.country&&r.fuel===group.fuel).sort((a,b)=>b.price_date.localeCompare(a.price_date)).slice(0,options.limit)};}};
  const rows=await loadRecentFuelPrices(entity);
  assert.equal(calls.length,4);assert.ok(calls.every(c=>c.options.sort==="-price_date"&&c.options.limit===25));
  assert.equal(rows.length,28);
  assert.equal(pickFuelPrice(rows,"SE","bensin95").id,"swedish-new");
  assert.equal(pickFuelPrice(rows,"NO","diesel").id,"norwegian-diesel");
  assert.equal(pickFuelPrice(rows,"NO","bensin95").id,"no-0");
  await assert.rejects(()=>loadRecentFuelPrices({filter:async()=>({})}),/Ufullstendig/);
});
test("moderation only accepts matching explicitly local user-report links; never national or manual rows",async()=>{
  const report={fuel_prices_id:"pub",country:"SE",fuel:"diesel"};
  const local=observation({id:"pub",source:FUEL_USER_REPORT_SOURCE,is_average:false});
  assert.equal(await readLinkedUserFuelPrice({get:async()=>local},report),local);
  for(const patch of [{is_average:true},{is_average:undefined},{source:"Administrasjon"},{source:"eu_weekly_oil_bulletin"},{country:"NO"},{fuel:"bensin95"},{currency:"NOK"},{id:"other"}]){
    await assert.rejects(()=>readLinkedUserFuelPrice({get:async()=>({...local,...patch})},report),FuelPriceLinkConflict);
  }
  assert.equal(await readLinkedUserFuelPrice({get:async()=>{throw Object.assign(Error("not found"),{status:404});}},report),null);
  await assert.rejects(()=>readLinkedUserFuelPrice({get:async()=>{throw Object.assign(Error("unavailable"),{status:503});}},report),/unavailable/);
});
