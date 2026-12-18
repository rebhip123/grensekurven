import test from "node:test";
import assert from "node:assert/strict";
import {parseNbRate,ratePlan,syncExchange} from "../base44/shared/exchangeSafety.js";
const now=Date.parse("2026-12-12T12:00:00Z");
const data=(rate=95.1,date="2026-12-11")=>({data:{dataSets:[{series:{"0:0:0:0":{observations:{"0":[rate]}}}}],structure:{dimensions:{observation:[{values:[{id:date}]}]}}}});
const incoming=parseNbRate(data(),now);
function fixture(rows=[]){
 let writes=0;
 const entity={filter:async()=>({items:rows}),create:async r=>{writes++;rows.push({...r,id:"1"})},update:async(id,r)=>{writes++;const index=rows.findIndex(x=>x.id===id);rows[index]={...rows[index],...r}}};
 return {entity,rows,get writes(){return writes}};
}
const opts={fetcher:async()=>({ok:true,json:async()=>data()}),now,preview:false};
test("parse exact NOK per 100 SEK and reject stale, future, impossible and malformed values",()=>{
 assert.equal(incoming.rate,95.1);
 assert.equal(parseNbRate(data("95.1000"),now).rate,95.1);
 for(const j of [data("95.1 NOK"),data(" 95.1"),data("95,1"),data(""),data(null),data(-2),data(0.95),data(950),data(95.1,"2026-12-13"),data(95.1,"2026-11-01"),data(95.1,"2026-02-30"),{}])assert.throws(()=>parseNbRate(j,now));
});
test("preview never writes; first apply creates; repeated apply unchanged",async()=>{
 const f=fixture();
 assert.equal((await syncExchange(f.entity,{...opts,preview:true})).action,"create");
 assert.equal(f.writes,0);
 assert.equal((await syncExchange(f.entity,opts)).action,"create");
 assert.equal((await syncExchange(f.entity,opts)).action,"unchanged");
 assert.equal(f.writes,1);
});
test("newer date updates same ID; duplicate, same-date conflict and newer stored course stop",async()=>{
 const old={...incoming,id:"old",rate_date:"2026-12-10"};
 const f=fixture([old]);
 assert.equal((await syncExchange(f.entity,opts)).action,"update");
 assert.equal(f.rows[0].id,"old");
 for(const rows of [[old,old],[{...incoming,id:"x",rate:96}],[{...incoming,id:"x",rate_date:"2026-12-12"}]]){
 const g=fixture(rows);await assert.rejects(()=>syncExchange(g.entity,opts));assert.equal(g.writes,0);
 }
});
test("source failure leaves old rate untouched",async()=>{
 const f=fixture([{...incoming,id:"x"}]);
 await assert.rejects(()=>syncExchange(f.entity,{...opts,fetcher:async()=>({ok:false,status:429})}));
 assert.equal(f.writes,0);
});

test("default mode is read-only and partial database responses cannot pass",async()=>{
 const f=fixture();
 const output=await syncExchange(f.entity,{fetcher:opts.fetcher,now});
 assert.equal(output.mode,"preview");assert.equal(f.writes,0);
 for(const page of [{items:[],has_more:true},{items:[],next_cursor:"cursor"}]){
  assert.throws(()=>ratePlan(incoming,page),/Uavklart/);
  await assert.rejects(()=>syncExchange({...f.entity,filter:async()=>page},opts));
 }
 assert.equal(f.writes,0);
});
