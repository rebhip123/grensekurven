import test from "node:test";
import assert from "node:assert/strict";
import { priceInfo, offerAlternative } from "../src/lib/pricing.js";

const regular = () => ({
  id: "ordinary", source: "oda", store_id: "oda", store_name: "Oda",
  store_country: "NO", currency: "NOK", price_type: "regular",
  price_basis: "package", price: 136, is_current: true,
  confirmed_at: new Date().toISOString(),
});
const deal = (base, changes = {}) => ({
  ...base, id: "bundle", price_type: "multiprice", price_basis: "bundle",
  price: 136, min_packages: 2, max_packages: 4, ...changes,
});

test("ordinary price remains the basis; 2-for-1 is visible as a conditional alternative", () => {
  const base = regular();
  const info = priceInfo([base, deal(base)], "NO");
  assert.equal(info.obs.id, base.id);
  assert.equal(info.nok, 136);
  const text = offerAlternative(info);
  assert.match(text, /Flerkjøp: 2 pakker/);
  assert.match(text, /68,00 NOK\/pakke/);
  assert.match(text, /Maks 4 pakker/);
  assert.match(text, /ikke i beregningen/);
});

test("member, expired, demo and invalid-limit deals are not promoted", () => {
  const base = regular();
  for (const changes of [
    { membership_required: true }, { valid_until: "2000-01-01" },
    { is_demo: true }, { max_packages: 1 }, { currency: "SEK" },
    { price: 300 }, { min_packages: 2.5 },
  ]) {
    assert.equal(offerAlternative(priceInfo([base, deal(base, changes)], "NO")), null);
  }
});

test("multiple package quantities do not silently change the ordinary calculation", () => {
  const base = regular();
  for (const packages of [1, 2, 4, 5]) {
    const info = priceInfo([base, deal(base)], "NO", { packages });
    assert.equal(info.obs.id, base.id);
    assert.equal(info.nok, 136);
  }
});
