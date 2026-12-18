import test from "node:test";
import assert from "node:assert/strict";
import { handleFuelPreview } from "../base44/shared/fuelPreviewHandler.js";
const now = Date.parse("2026-12-18T12:00:00Z");
const rows = ["NO", "SE"].flatMap(country => ["bensin95", "diesel"].map(fuel => ({
  country, fuel, currency:country==="NO"?"NOK":"SEK", price:20,
  is_average:true, station_or_area:country==="NO"?"Norge":"Sverige",
  source:country==="NO"?"ssb":"eu_weekly_oil_bulletin",
  price_date:country==="NO"?"2026-10-31":"2026-12-14",
})));
const request = (body={mode:"preview"}) => new Request("https://fixture.invalid", {
  method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)
});
function fixture({user={role:"admin"}, authError=null, existing=[], sourceError=false, response=null}={}) {
  const seen = {source:0, read:[], writes:0};
  const forbiddenWrite = () => { seen.writes++; throw Error("Write not permitted"); };
  const deps = {
    createClientFromRequest:() => ({
      auth:{me:async()=>{if(authError)throw authError;return user;}},
      entities:{FuelPrices:{
        filter:async (filter, options) => {
          seen.read.push({filter,options});
          return response ?? {items:existing.filter(row=>row.country===filter.country&&row.fuel===filter.fuel&&row.is_average===true)};
        },
        create:forbiddenWrite, update:forbiddenWrite, delete:forbiddenWrite,
      }}
    }),
    fetchSsb:async()=>{seen.source++;if(sourceError)throw Error("SSB unavailable");return rows.filter(row=>row.country==="NO");},
    fetchSweden:async()=>{seen.source++;return rows.filter(row=>row.country==="SE");},
    clock:()=>now,
  };
  return {seen,deps};
}
test("admin preview compares all four national prices without writes",async()=>{
  const {seen,deps}=fixture({existing:[rows[0],{...rows[1],is_average:false}]});
  const response=await handleFuelPreview(request(),deps);
  assert.equal(response.status,200);
  const result=await response.json();
  assert.equal(result.mode,"preview");assert.equal(result.status,"ok");
  assert.deepEqual(result.created,[]);
  assert.equal(result.plan.filter(row=>row.action==="unchanged").length,1);
  assert.equal(result.plan.filter(row=>row.action==="create").length,3);
  assert.equal(seen.source,2);assert.equal(seen.read.length,4);
  assert.ok(seen.read.every(({filter,options})=>filter.is_average===true&&options.limit===200&&options.sort==="-price_date"));
  assert.equal(seen.writes,0);
});
test("identical prices yield four unchanged and conflicting prices require review",async()=>{
  const f=fixture({existing:rows});const result=await (await handleFuelPreview(request(),f.deps)).json();
  assert.ok(result.plan.every(row=>row.action==="unchanged"));assert.equal(f.seen.writes,0);
  const bad=fixture({existing:[{...rows[0],price:21},...rows.slice(1)]});const review=await (await handleFuelPreview(request(),bad.deps)).json();
  assert.equal(review.status,"review_required");assert.deepEqual(review.created,[]);assert.equal(bad.seen.writes,0);
});
test("anonymous, expired session and non-admin cannot fetch sources or database",async()=>{
  for (const [options,status] of [[{user:null},401],[{authError:Object.assign(Error("Unauthorized"),{status:401})},401],[{user:{role:"user"}},403]]) {
    const {seen,deps}=fixture(options);
    assert.equal((await handleFuelPreview(request(),deps)).status,status);
    assert.deepEqual(seen,{source:0,read:[],writes:0});
  }
});
test("apply is always refused and malformed mode cannot reach sources",async()=>{
  const {seen,deps}=fixture();
  for(const [body,status] of [[{mode:"apply"},403],[{mode:"force"},400],[null,400],[[],400]]) {
    assert.equal((await handleFuelPreview(request(body),deps)).status,status);
  }
  const malformed=new Request("https://fixture.invalid",{method:"POST",body:"{"});
  assert.equal((await handleFuelPreview(malformed,deps)).status,400);
  assert.deepEqual(seen,{source:0,read:[],writes:0});
});
test("source failure never reaches database and incomplete database response never succeeds",async()=>{
  const f=fixture({sourceError:true});
  const failure=await handleFuelPreview(request(),f.deps);assert.equal(failure.status,500);
  assert.equal((await failure.json()).stage,"sources");assert.equal(f.seen.read.length,0);
  const db=fixture({response:{items:Array.from({length:200},()=>({}))}});
  const invalid=await handleFuelPreview(request(),db.deps);assert.equal(invalid.status,500);
  assert.equal((await invalid.json()).stage,"database");assert.equal(db.seen.writes,0);
});
