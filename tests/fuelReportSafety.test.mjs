import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
// The shared .ts module intentionally contains plain JS. Import via a data
// URL to run these tests without a TypeScript loader.
const source=await readFile(new URL("../base44/shared/fuelReportValidation.ts",import.meta.url),"utf8");
const {validateReport,recentOwnDuplicate,normalizeStation}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const now=Date.parse("2026-12-12T12:00:00Z");
const body={country:"SE",fuel:"bensin95",price:17.49,station_or_area:"Stasjon A, Nordby",observed_at:"2026-12-12T11:59:00.000Z"};
test("accept a well-formed local observation",()=>{
  assert.equal(validateReport(body,now),null);
  assert.equal(validateReport({...body,country:"NO",fuel:"diesel",price:23.25},now),null);
});
test("reject invalid prices and non-enum countries and fuels",()=>{
  for(const patch of [{price:"17.49"},{price:null},{price:17.499},{price:Infinity},{price:0},{price:100},{country:"toString"},{country:"DK"},{fuel:"petrol"}])
    assert.notEqual(validateReport({...body,...patch},now),null);
});
test("reject forged, future, malformed and outdated timestamps",()=>{
  for(const observed_at of ["2026-12-12T12:00:01.000Z","2026-12-04T11:59:00.000Z","2026-12-12","2026-02-30T00:00:00.000Z","",null])
    assert.notEqual(validateReport({...body,observed_at},now),null);
  assert.equal(validateReport({...body,observed_at:"2026-12-05T12:00:00.000Z"},now),null);
});
test("reject empty and invalid station names and malformed payloads",()=>{
  for(const station_or_area of [" ","x".repeat(101),123,"a\nb"])assert.notEqual(validateReport({...body,station_or_area},now),null);
  assert.notEqual(validateReport(null,now),null);
});
test("block same account re-reporting unchanged price even when force is set",()=>{
  const record={...body,station_or_area:" STASJON  A, NORDBY ",created_date:"2026-12-12T11:30:00.000Z",status:"pending"};
  assert.equal(recentOwnDuplicate([record],{...body,force:true},now),true);
  assert.equal(recentOwnDuplicate([record],{...body,price:17.59},now),false);
  assert.equal(recentOwnDuplicate([record],{...body,fuel:"diesel"},now),false);
  assert.equal(recentOwnDuplicate([{...record,status:"rejected"}],body,now),false);
  assert.equal(recentOwnDuplicate([{...record,created_date:"2026-12-12T10:59:00.000Z"}],body,now),false);
  assert.equal(normalizeStation("  Ａ  B "), "a b");
});
test("direct client creation is restricted and submit handler creates pending only",async()=>{
  const schema=JSON.parse(await readFile(new URL("../base44/entities/FuelReports.jsonc",import.meta.url),"utf8"));
  assert.equal(schema.rls.create.user_condition.role,"admin");
  assert.equal(schema.rls.update.user_condition.role,"admin");
  const server=await readFile(new URL("../base44/functions/submitFuelReport/entry.ts",import.meta.url),"utf8");
  assert.ok(server.includes("base44.asServiceRole.entities.FuelReports.create"));
  assert.ok(server.includes('status: "pending"'));
  assert.ok(server.indexOf("recentOwnDuplicate(mine.items")<server.indexOf("body.force !== true"));
});
