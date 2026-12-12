import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const validation=await readFile(new URL("../base44/shared/fuelReportValidation.ts",import.meta.url),"utf8");
const validationUrl="data:text/javascript;base64,"+Buffer.from(validation).toString("base64");
const code=(await readFile(new URL("../base44/shared/fuelReviewQueue.ts",import.meta.url),"utf8")).replace("./fuelReportValidation.ts",validationUrl);
const {reviewCandidates}=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
const now=Date.parse("2026-12-12T12:00:00Z");
const a={country:"SE",fuel:"bensin95",currency:"SEK",price:17.49,station_or_area:"Stasjon A, Nordby",observed_at:"2026-12-12T11:00:00.000Z",status:"pending",source:"user_report",created_by_id:"account-a"};
const b={...a,station_or_area:" STASJON A, NORDBY ",created_by_id:"account-b",observed_at:"2026-12-12T11:30:00.000Z"};
test("matching fresh reports from two accounts are suggestions only",()=>{
  const [row]=reviewCandidates([a,b],now);
  assert.equal(row.status,"suggest_review");
  assert.equal(row.account_count,2);
  assert.equal(row.observed_at,b.observed_at);
  assert.equal(row.publication_allowed,false);
  assert.ok(!JSON.stringify(row).includes("account-a"));
});
test("repeated reports by one account do not count twice",()=>{
  assert.equal(reviewCandidates([a,{...b,created_by_id:a.created_by_id}],now)[0].status,"await_second_account");
});
test("conflicting valid price blocks suggestion even if accounts otherwise agree",()=>{
  const [row]=reviewCandidates([a,b,{...a,price:18.49,created_by_id:"account-c",status:"approved"}],now);
  assert.equal(row.status,"conflicting_prices");
  assert.equal(row.price,null);
  assert.equal(row.publication_allowed,false);
});
test("missing reporter identity blocks suggestion",()=>{
  assert.equal(reviewCandidates([a,b,{...a,created_by_id:""}],now)[0].status,"unknown_reporter");
});
test("different countries, fuel types and stations do not combine",()=>{
  const rows=reviewCandidates([a,{...b,country:"NO",currency:"NOK"},{...b,fuel:"diesel"},{...b,station_or_area:"Nordby"}],now);
  assert.equal(rows.length,4);
  assert.ok(rows.every(r=>r.status==="await_second_account"));
});
test("stale, rejected, malformed, future and wrong currency records are ignored",()=>{
  const rows=reviewCandidates([a,{...b,status:"rejected"},{...b,observed_at:"2026-12-12T05:00:00.000Z"},{...b,observed_at:"2026-12-12T13:00:00.000Z"},{...b,currency:"NOK"},{...b,source:"manual"}],now);
  assert.equal(rows.length,1);
  assert.equal(rows[0].account_count,1);
  assert.equal(reviewCandidates([{...a,status:"approved"}],now).length,0);
});
test("reports between two and six hours old still require a fresh observation",()=>{
  const rows=reviewCandidates([{...a,observed_at:"2026-12-12T08:00:00.000Z"},{...b,observed_at:"2026-12-12T09:00:00.000Z"}],now);
  assert.equal(rows[0].status,"await_fresh_report");
});
