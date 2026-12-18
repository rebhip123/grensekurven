import test from "node:test";
import assert from "node:assert/strict";
import { handleExchangePreview } from "../base44/shared/exchangePreviewHandler.js";
import { checkExchangePreview } from "../src/lib/exchangePreviewResult.js";
const now=Date.parse("2026-12-18T15:00:00Z");
const incoming={currency:"SEK",source:"norges-bank",rate:95.1,rate_date:"2026-12-17"};
const request=(data={mode:"preview"})=>new Request("https://fixture.invalid",{method:"POST",body:JSON.stringify(data)});
function fixture({user={role:"admin"},authError=null,rows=[],sourceError=false,page=null}={}){
 const calls={readSource:0,readRows:0,writes:0};
 const write=()=>{calls.writes++;throw Error("Write forbidden");};
 const deps={
  createClientFromRequest:()=>({auth:{me:async()=>{if(authError)throw authError;return user;}},entities:{ExchangeRates:{
   filter:async(filter,opts)=>{assert.deepEqual(filter,{currency:"SEK"});assert.deepEqual(opts,{sort:"-rate_date",limit:2});calls.readRows++;return page??{items:rows};},
   create:write,update:write,delete:write,
  }}}),
  readRate:async()=>{calls.readSource++;if(sourceError)throw Error("Source unavailable");return incoming;},
  clock:()=>now,
 };
 return {calls,deps};
}
test("admin preview returns proposed action without writing for new, newer, same date",async()=>{
 for(const [rows,action] of [[[],"create"],[[{...incoming,id:"old",rate_date:"2026-12-16"}],"update"],[[{...incoming,id:"old"}],"unchanged"]]){
  const f=fixture({rows});const response=await handleExchangePreview(request(),f.deps);
  assert.equal(response.status,200);const result=checkExchangePreview(await response.json());
  assert.equal(result.action,action);assert.equal(result.rate,incoming.rate);
  assert.deepEqual(f.calls,{readSource:1,readRows:1,writes:0});
 }
});
test("non-admin, signed-out session, invalid payload and apply requests are stopped before reading",async()=>{
 for(const [options,body,status] of [[{user:null},{mode:"preview"},401],[{authError:Object.assign(Error("auth"),{status:401})},{mode:"preview"},401],[{user:{role:"user"}},{mode:"preview"},403],[{},{mode:"apply"},403],[{},{mode:"invalid"},400],[{},null,400]]){
  const f=fixture(options);assert.equal((await handleExchangePreview(request(body),f.deps)).status,status);
  assert.deepEqual(f.calls,{readSource:0,readRows:0,writes:0});
 }
});
test("source failure, same-date conflict, duplicates, partial reads, and older source cannot write",async()=>{
 const failure=fixture({sourceError:true});const r=await handleExchangePreview(request(),failure.deps);
 assert.equal(r.status,500);assert.equal((await r.json()).stage,"source");
 assert.deepEqual(failure.calls,{readSource:1,readRows:0,writes:0});
 for(const options of [{rows:[{...incoming,id:"a",rate:97}]},{rows:[{...incoming,id:"a"},{...incoming,id:"b"}]},
   {rows:[{...incoming,id:"a",rate_date:"2026-12-18"}]},{page:{items:[],next_cursor:"cursor"}}]){
  const f=fixture(options);const r=await handleExchangePreview(request(),f.deps);
  assert.equal(r.status,409);assert.equal((await r.json()).status,"review_required");assert.equal(f.calls.writes,0);
 }
});
test("UI refuses a write-mode, wrong-unit or malformed success response",()=>{
 const result={status:"ok",mode:"preview",action:"unchanged",...incoming};
 assert.equal(checkExchangePreview(result),result);
 for(const invalid of [null,{...result,mode:"apply"},{...result,rate:0.951},{...result,rate_date:"2026-02-30"},{...result,currency:"NOK"},{...result,status:"review_required"},{...result,action:"saved"}]){
  assert.throws(()=>checkExchangePreview(invalid));
 }
});
