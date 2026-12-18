import test from "node:test";
import assert from "node:assert/strict";
import { syncNationalFuel, rowsFromResponse } from "../base44/shared/fuelSync.js";
const now=Date.parse("2026-12-12T12:00:00Z");
const incoming=["NO","SE"].flatMap(country=>["bensin95","diesel"].map(fuel=>({country,fuel,currency:country==="NO"?"NOK":"SEK",source:country==="NO"?"ssb":"eu_weekly_oil_bulletin",is_average:true,station_or_area:country==="NO"?"Norge":"Sverige",price:20,price_date:country==="NO"?"2026-10-31":"2026-12-07"})));
const fixture=()=>{const db=[{id:"local",country:"NO",fuel:"diesel",is_average:false,price:19}];let calls=0;return {db,read:async r=>({items:db.filter(x=>x.country===r.country&&x.fuel===r.fuel&&x.is_average===true)}),create:async r=>{const x={...r,id:"new"+(++calls)};db.push(x);return x}}};
test("preview never writes; apply appends four and repeat appends none",async()=>{const f=fixture();const opts={incoming,...f,now};assert.equal((await syncNationalFuel(opts)).created.length,0);assert.equal(f.db.length,1);assert.equal((await syncNationalFuel({...opts,apply:true})).created.length,4);assert.equal((await syncNationalFuel({...opts,apply:true})).created.length,0);assert.equal(f.db.length,5);assert.equal(f.db[0].id,"local")});
test("revision and duplicate halt whole batch",async()=>{for(const bad of [[{...incoming[0],price:21}],[incoming[0],incoming[0]]]){const f=fixture();f.db.push(...bad);const result=await syncNationalFuel({incoming,...f,now,apply:true});assert.equal(result.status,"review_required");assert.equal(result.created.length,0)}});
test("missing or truncated read and incomplete source batch stop writes",async()=>{const f=fixture();assert.throws(()=>rowsFromResponse({}));assert.throws(()=>rowsFromResponse(Array(200).fill({})));await assert.rejects(()=>syncNationalFuel({incoming:incoming.slice(0,3),...f,now,apply:true}));assert.equal(f.db.length,1)});

test("uncertain write stops further writes and preserves confirmed IDs",async()=>{
  const f=fixture();let calls=0;
  const create=async row=>{calls++;const record=await f.create(row);if(calls===2)throw Error("response lost");return record};
  const r=await syncNationalFuel({incoming,read:f.read,create,apply:true,now});
  assert.equal(r.status,"review_required");
  assert.equal(r.created.length,1);
  assert.equal(r.failure.stage,"create");
  assert.equal(r.failure.write_may_have_committed,true);
  assert.equal(calls,2);
  assert.equal(f.db.length,3);
});
test("read-back failure stops writes and retains created ID",async()=>{
  const f=fixture();let calls=0;
  const read=async row=>{calls++;if(calls===6)throw Error("read-back unavailable");return f.read(row)};
  const r=await syncNationalFuel({incoming,read,create:f.create,apply:true,now});
  assert.equal(r.status,"review_required");
  assert.equal(r.created.length,1);
  assert.equal(r.failure.stage,"read_after_write");
  assert.equal(f.db.length,2);
});

test("partial pages cannot confirm a safe import or trigger writes",async()=>{
  for(const page of [{items:[],has_more:true},{items:[],next_cursor:"next"}]){
    assert.throws(()=>rowsFromResponse(page),/Ufullstendig/);
    const f=fixture();
    await assert.rejects(()=>syncNationalFuel({incoming,read:async()=>page,create:f.create,apply:true,now}),/Ufullstendig/);
    assert.equal(f.db.length,1);
  }
});
