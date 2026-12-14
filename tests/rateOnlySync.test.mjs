import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runRateOnlySync} from "../base44/shared/rateOnlySync.js";

test("scheduled sync requires admin and does not call rate source otherwise", async () => {
  let calls=0;
  for (const [user,status] of [[null,401],[{role:"user"},403]]) {
    const result=await runRateOnlySync({user,updateRate:async()=>{calls++;}});
    assert.equal(result.httpStatus,status);
  }
  assert.equal(calls,0);
});
test("rate-only success performs one operation and skips all grocery sources",async()=>{
  let calls=0;
  const r=await runRateOnlySync({user:{role:"admin"},updateRate:async()=>{calls++;return {rate:95.1,rate_date:"2026-12-11",action:"unchanged"};}});
  assert.equal(calls,1);
  assert.equal(r.httpStatus,200);
  assert.equal(r.body.rate,"95.1 (2026-12-11)");
  assert.equal(r.body.rate_action,"unchanged");
  for (const k of ["primat","kassalapp","meny","store_offers"]) assert.equal(r.body[k].status,"skipped");
});
test("source failure surfaces as failed job rather than refreshing old data",async()=>{
  let calls=0;
  const r=await runRateOnlySync({user:{role:"admin"},updateRate:async()=>{calls++;throw Error("Source unavailable");}});
  assert.equal(calls,1);
  assert.equal(r.httpStatus,500);
  assert.equal(r.body.status,"error");
  assert.equal(r.body.rate,null);
});
test("existing scheduled workflow calls only rate-only entry point on weekdays",()=>{
  const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");
  const workflow=JSON.parse(read("../base44/workflows/DailyPriceSync.jsonc"));
  assert.equal(workflow.trigger.config.cron_expression,"30 16 * * 1-5");
  assert.equal(workflow.trigger.config.timezone,"Europe/Oslo");
  assert.equal(workflow.definition.do.length,1);
  assert.equal(workflow.definition.do[0].sync_all.with.function_name,"syncAllPrices");
  const entry=read("../base44/functions/syncAllPrices/entry.ts");
  assert.match(entry,/runRateOnlySync/);
  assert.match(entry,/fetchAndStoreRate/);
  assert.doesNotMatch(entry,/syncKassalapp|syncMenyPrices|syncSwedishOffers|notifySyncError|SendEmail|SyncLogs/);
});
