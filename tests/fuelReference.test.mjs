import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { swedishRows, planImport } from "../base44/shared/fuelImport.js";
import { nationalEstimate, fuelPeriodLabel, sourceInfo } from "../src/lib/fuelView.js";
const ref=JSON.parse(await readFile(new URL("../docs/fuel-reference-2026-12-12.json",import.meta.url),"utf8"));
const now=Date.parse("2026-12-12T15:00:00Z");
// Historical reference data was transcribed from source webpages; not an API response.
// Synthetic SEK/NOK rate only, to make the arithmetic deterministic.
const rate={currency:"SEK",rate:96,rate_date:"2026-12-11"};
const norway=["bensin95","diesel"].map(fuel=>({country:"NO",fuel,currency:"NOK",price:ref.norway[fuel],source:"ssb",price_date:ref.norway.price_date,is_average:true,station_or_area:"Norge"}));
const sweden=swedishRows(ref.sweden,now);
test("dated reference prices form four distinct import candidates without DB writes",()=>{
  assert.equal(ref.purpose,"review_only_not_live_data");
  assert.equal(ref.sweden.price_date,"2026-12-07");
  const plan=planImport([...norway,...sweden],[],now);
  assert.equal(plan.length,4);
  assert.ok(plan.every(r=>r.action==="create"));
});
test("actual reference prices calculate correctly at a synthetic rate for both fuel types",()=>{
  const petrol=nationalEstimate(norway[0],sweden[0],rate,40,now);
  const diesel=nationalEstimate(norway[1],sweden[1],rate,40,now);
  assert.ok(Math.abs(petrol.difference-327.536)<1e-8);
  assert.ok(Math.abs(diesel.difference-210.656)<1e-8);
  assert.equal(petrol.estimated,true);
  assert.equal(diesel.estimated,true);
});
test("show the source month, week date and intermediary rather than a fake update date",()=>{
  assert.equal(fuelPeriodLabel(norway[0]),"oktober 2026");
  assert.ok(fuelPeriodLabel(sweden[0]).includes("7"));
  assert.equal(sourceInfo(sweden[0]).url,ref.sweden.source_url);
});
test("reference data expires rather than silently becoming current",()=>{
  const later=Date.parse("2027-01-01T12:00:00Z");
  assert.equal(nationalEstimate(norway[0],sweden[0],{...rate,rate_date:"2026-12-31"},40,later),null);
});
