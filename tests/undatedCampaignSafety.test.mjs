import test from "node:test";
import assert from "node:assert/strict";
import { campaignStatus, freshnessStatus, isUsablePrice, combinedFreshness } from "../base44/shared/pricePolicy.js";
import { pickPrice } from "../src/lib/pricing.js";

const now = Date.parse("2026-12-09T12:00:00Z");
const observation = (patch = {}) => ({ id:"offer", source:"oda", store_country:"NO",
  currency:"NOK", price_type:"offer", price:119.70, is_current:true,
  confirmed_at:"2026-12-04T12:00:00Z", ...patch });

test("a recently verified but undated offer is not a valid savings basis", () => {
  for (const source of ["oda","meny","mathem","manual","store_offers"]) {
    const o = observation({source});
    assert.equal(campaignStatus(o, now), "invalid");
    assert.equal(freshnessStatus(o, now).key, "missing");
    assert.equal(isUsablePrice(o, now), false);
    assert.equal(combinedFreshness([o], now).key, "missing");
  }
});
test("ordinary prices need no end date; dated campaigns retain normal rules", () => {
  const regular=observation({price_type:"regular"});
  assert.equal(freshnessStatus(regular, now).key,"fresh");
  assert.equal(freshnessStatus(observation({valid_until:"2026-12-13"}),now).key,"fresh");
  assert.equal(freshnessStatus(observation({valid_until:"2026-12-08"}),now).key,"missing");
  assert.equal(freshnessStatus(observation({valid_from:"2026-12-10",valid_until:"2026-12-13"}),now).key,"missing");
});
test("price picker cannot promote a fresh undated offer even without an alternative",()=>{
  const offer=observation({confirmed_at:new Date().toISOString()});
  const regular={...offer,id:"regular",price_type:"regular",price:126.50};
  assert.equal(pickPrice([offer],"NO"),null);
  assert.equal(pickPrice([offer,regular],"NO").base.id,"regular");
});
