import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {LOCAL_FUEL_REPORTS_ENABLED} from "../base44/shared/fuelReportFeature.js";
const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");
test("local report feature is paused for launch",()=>assert.equal(LOCAL_FUEL_REPORTS_ENABLED,false));
for(const name of ["submitFuelReport","moderateFuelReport"]){
 test(name+" cannot access database or authenticate while paused",async()=>{
 const raw=await read("base44/functions/"+name+"/entry.ts");
 const handler=new Function("createClientFromRequest","LOCAL_FUEL_REPORTS_ENABLED",raw.replace(/^import .*;\s*$/gm,"").replace("export default async function(req)","return async function(req)"));
 let calls=0;
 const invoke=handler(()=>{calls++;throw Error("unexpected SDK access")},LOCAL_FUEL_REPORTS_ENABLED);
 for(const action of ["approve","reject","update"]){
 const result=await invoke({json:async()=>({id:"any",action})});
 assert.equal(result.status,503);
 }
 assert.equal(calls,0);
 });
}
test("customer and moderation UI use same gate; national sync is independent",async()=>{
 const fuel=await read("src/pages/Fuel.jsx"),admin=await read("src/pages/AdminPanel.jsx"),sync=await read("base44/functions/syncFuelPrices/entry.ts");
 assert.ok(fuel.includes("...(LOCAL_FUEL_REPORTS_ENABLED ?"));
 assert.ok(fuel.includes("LOCAL_FUEL_REPORTS_ENABLED && <section"));
 assert.ok(fuel.includes("LOCAL_FUEL_REPORTS_ENABLED && <button"));
 assert.ok(fuel.includes("LOCAL_FUEL_REPORTS_ENABLED && isAuthenticated && reportDraft"));
 assert.ok(admin.includes("LOCAL_FUEL_REPORTS_ENABLED && <FuelReportAdmin"));
 assert.ok(!sync.includes("LOCAL_FUEL_REPORTS_ENABLED"));
});
