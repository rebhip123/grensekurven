import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {handleSyncAlert} from "../base44/shared/syncAlert.js";
const workflow=JSON.parse(readFileSync(new URL("../docs/fuel-weekly-workflow.base44-snapshot.json",import.meta.url),"utf8"));
test("Base44 captured workflow remains preview only and weekly Oslo time",()=>{
 const config=workflow.trigger.config;
 assert.equal(config.cron_expression,"0 7 * * 5");
 assert.equal(config.timezone,"Europe/Oslo");
 const steps=workflow.definition.do;
 assert.equal(steps[0].hent_drivstoff.with.function_name,"syncFuelPrices");
 assert.deepEqual(steps[0].hent_drivstoff.with.args,{mode:"preview"});
 assert.equal(steps[1].vurder_status.switch[0].when,'${ .hent_drivstoff.status == "ok" }');
 assert.equal(steps[1].vurder_status.switch[1].then,"varsle_avvik");
 assert.equal(steps[2].varsle_avvik.with.function_name,"notifySyncError");
});
test("fuel review and error alert to server-selected admin; ok does not send",async()=>{
 const sent=[];
 const opts={user:{role:"admin"},findAdminEmail:async()=>"admin@example.com",sendEmail:async msg=>sent.push(msg)};
 for(const status of ["review_required","error","ok"]){
  const result=await handleSyncAlert({...opts,sync:{status,errors_text:"Drivstoff: kontroller kjøreloggen"}});
  assert.equal(result.body.notified,status!=="ok");
 }
 assert.equal(sent.length,2);
 assert.equal(sent[0].variables.status,"review_required");
 assert.equal(sent[0].variables.errors_text,"Drivstoff: kontroller kjøreloggen");
 assert.equal(sent[0].to,"admin@example.com");
});
test("fuel alert failure does not report email sent",async()=>{
 const r=await handleSyncAlert({user:{role:"admin"},sync:{status:"review_required"},findAdminEmail:async()=>"admin@example.com",sendEmail:async()=>{throw Error("mail unavailable")}});
 assert.equal(r.body.notified,false);
 assert.equal(r.body.notify_reason,"email_failed");
 assert.equal(r.body.sync_status,"review_required");
});

test("proposed fuel workflow is log-only, preview, weekly and contains no email call",()=>{
 const draft=JSON.parse(readFileSync(new URL("../docs/fuel-weekly-workflow.log-only-preview.json",import.meta.url),"utf8"));
 assert.equal(draft.trigger.config.cron_expression,"0 7 * * 5");
 assert.equal(draft.trigger.config.timezone,"Europe/Oslo");
 assert.equal(draft.definition.do.length,1);
 const step=draft.definition.do[0].hent_drivstoff;
 assert.equal(step.with.function_name,"syncFuelPrices");
 assert.deepEqual(step.with.args,{mode:"preview"});
 assert.equal(step.then,"end");
 assert.equal(JSON.stringify(draft.definition).includes("notifySyncError"),false);
});
