import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const raw=await readFile(new URL("../base44/functions/moderateFuelReport/entry.ts",import.meta.url),"utf8");
const validation=await readFile(new URL("../base44/shared/fuelReportValidation.ts",import.meta.url),"utf8");
const names=["COUNTRIES","PRICE_LIMITS","PUBLIC_SOURCE","fuelLabel","normalizeStation","validateReport"];
const validators=new Function(validation.replace(/^export /gm,"")+"\nreturn ["+names.join(",")+"];")();
const handler=new Function("createClientFromRequest","LOCAL_FUEL_REPORTS_ENABLED",...names,raw.replace(/^import .*;\s*$/gm,"").replace("export default async function(req)","return async function(req)"));
const observed_at=new Date(Date.now()-3600000).toISOString();
const report={id:"r1",country:"SE",fuel:"bensin95",price:17.49,currency:"SEK",station_or_area:"Stasjon A",observed_at,status:"approved",source:"user_report",fuel_prices_id:"p1"};
const local={id:"p1",country:"SE",fuel:"bensin95",price:17.49,currency:"SEK",station_or_area:"Stasjon A",price_date:observed_at,is_average:false,source:"Brukerrapportert – godkjent for visning"};
function setup({r=report,p=local,role="admin",failDelete=false}={}){
  const writes=[];
  const api={auth:{me:async()=>({role})},asServiceRole:{entities:{
    FuelReports:{get:async()=>r,update:async(...args)=>writes.push(["report",...args])},
    FuelPrices:{get:async()=>p,create:async(data)=>{writes.push(["create",data]);return {id:"new"};},update:async(...args)=>writes.push(["price",...args]),delete:async(id)=>{if(failDelete)throw Error("test failure");writes.push(["delete",id]);}}
  }}};
  const call=handler(()=>api,true,...validators);
  return {writes,invoke:(action,fields)=>call({json:async()=>({id:"r1",action,fields})})};
}
test("national or mismatched linked prices are protected on every moderation action",async()=>{
  for(const p of [{...local,is_average:true},{...local,source:"ssb"},{...local,price:20},{...local,station_or_area:"Stasjon B"},null]){
    for(const action of ["approve","reject","update"]){
      const s=setup({p});
      assert.equal((await s.invoke(action)).status,409);
      assert.deepEqual(s.writes,[]);
    }
  }
});
test("non-admin cannot publish or delete a price",async()=>{
  const s=setup({role:"user"});
  assert.equal((await s.invoke("approve")).status,403);
  assert.deepEqual(s.writes,[]);
});
test("valid approval preserves the original observation time",async()=>{
  const s=setup({r:{...report,status:"pending",fuel_prices_id:null}});
  assert.equal((await s.invoke("approve")).status,200);
  assert.equal(s.writes[0][0],"create");
  assert.equal(s.writes[0][1].price_date,observed_at);
  assert.equal(s.writes[0][1].is_average,false);
  assert.equal(s.writes[1][2].status,"approved");
});
test("reject does not mark report rejected when linked deletion fails",async()=>{
  const s=setup({failDelete:true});
  assert.equal((await s.invoke("reject")).status,500);
  assert.deepEqual(s.writes,[]);
});
test("admin edits fail closed on impossible price and future date",async()=>{
  for(const fields of [{price:17.499},{observed_at:new Date(Date.now()+3600000).toISOString()}]){
    const s=setup();
    assert.equal((await s.invoke("update",fields)).status,400);
    assert.deepEqual(s.writes,[]);
  }
});
