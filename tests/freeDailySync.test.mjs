import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sync = readFileSync(new URL("../base44/functions/syncAllPrices/entry.ts", import.meta.url), "utf8");
const workflow = JSON.parse(readFileSync(new URL("../base44/workflows/DailyPriceSync.jsonc", import.meta.url), "utf8"));
test("daily sync never calls optional paid sources even with legacy credentials", () => {
  assert.doesNotMatch(sync, /syncKassalappQuery|getKassalKey|syncPrimat|SendEmail/);
  assert.match(sync, /primat:\s*\{\s*status:\s*"not_configured"/);
  assert.match(sync, /kassalapp:\s*\{\s*status:\s*"not_configured"/);
  for (const fn of ["fetchAndStoreRate", "syncSwedishOffers", "syncMenyPrices"])
    assert.match(sync, new RegExp("await "+fn+"\\("));
  assert.match(sync, /user\.role !== "admin"/);
});
test("scheduled workflow has no email or paid-source step", () => {
  assert.equal(workflow.trigger.config.cron_expression, "0 6 * * *");
  assert.equal(workflow.trigger.config.timezone, "Europe/Oslo");
  assert.equal(workflow.definition.do.length, 1);
  assert.equal(workflow.definition.do[0].sync_all.with.function_name,"syncAllPrices");
  assert.equal(workflow.definition.do[0].sync_all.then,"end");
  assert.doesNotMatch(JSON.stringify(workflow.definition), /notifySyncError|SendEmail|kassalapp|primat/i);
});
