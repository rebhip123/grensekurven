import test from "node:test";
import assert from "node:assert/strict";
import { rankProductCounterparts } from "../src/lib/productCounterparts.js";
import { rateRow } from "./helpers.mjs";

const no = { id: "no", country: "NO", quantity: 10, unit: "stk" };
const small = { id: "small", country: "SE", quantity: 10, unit: "stk" };
const large = { id: "large", country: "SE", quantity: 36, unit: "st" };
const match = (other, extra = {}) => ({ id: "m-" + other.id, no_product_id: no.id, se_product_id: other.id, status: "approved", ...extra });
const price = (p, amount, extra = {}) => ({
  id: "p-" + p.id, product_id: p.id, store_id: "shop-" + p.id,
  store_country: p.country, currency: p.country === "NO" ? "NOK" : "SEK",
  price: amount, price_type: "regular", price_basis: "package",
  is_current: true, confirmed_at: new Date().toISOString(), ...extra,
});
const args = () => ({
  product: no, obs: [price(no, 63.90)], others: [small, large],
  otherObs: [price(small, 54.42), price(large, 146.70)],
  matches: [match(small), match(large)], rate: rateRow(95.1),
});
test("lowest confirmed price per capsule wins regardless of input order", () => {
  const a = args();
  for (const [others, matches] of [[a.others, a.matches], [[...a.others].reverse(), a.matches], [a.others, [...a.matches].reverse()]]) {
    const ranked = rankProductCounterparts({ ...a, others, matches });
    assert.equal(ranked[0].other.id, "large");
    assert.equal(ranked[0].match.se_product_id, "large");
    assert.deepEqual(ranked[0].counterpartPrices.map(p => p.product_id), ["large"]);
    assert.equal(ranked[0].comparison.status, "ok");
    assert.equal(ranked[0].comparison.savingPct, 39);
  }
});
test("fresh confirmed price wins over cheaper older reference", () => {
  const a = args();
  a.otherObs[1] = price(large, 100, { confirmed_at: new Date(Date.now() - 12 * 86400000).toISOString() });
  assert.equal(rankProductCounterparts(a)[0].other.id, "small");
});
test("pending and rejected matches, wrong countries and unrelated prices do not win", () => {
  const a = args();
  const wrong = { ...large, id: "wrong", country: "NO" };
  a.others.push(wrong);
  a.matches = [match(large, { status: "pending" }), match(large, { status: "rejected" }), match(wrong), match(small)];
  a.otherObs.push(price({ ...small, id: "unrelated" }, 0.01));
  const ranked = rankProductCounterparts(a);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].other.id, "small");
  assert.equal(ranked[0].counterpartPrices.length, 1);
});
test("uncertain or incompatible packaging cannot displace a valid unit comparison", () => {
  for (const patch of [{ package_uncertain: true }, { unit: "kg" }, { is_variant_group: true }]) {
    const a = args();
    a.others[1] = { ...large, ...patch };
    assert.equal(rankProductCounterparts(a)[0].other.id, "small");
  }
});
test("Swedish detail uses its own SKU and cheapest comparable Norwegian counterpart", () => {
  const alternative = { ...no, id: "no2", quantity: 20 };
  const ranked = rankProductCounterparts({
    product: large, obs: [price(large, 146.70)],
    others: [no, alternative], otherObs: [price(no, 63.90), price(alternative, 100)],
    matches: [match(large), match(large, { id: "m-other", no_product_id: alternative.id })],
    rate: rateRow(95.1),
  });
  assert.equal(ranked[0].other.id, alternative.id);
  assert.equal(ranked[0].match.no_product_id, alternative.id);
});
test("missing match returns no counterpart and duplicate matches are deduplicated", () => {
  const a = args();
  assert.deepEqual(rankProductCounterparts({ ...a, matches: [] }), []);
  assert.equal(rankProductCounterparts({ ...a, matches: [...a.matches, match(small, { id: "duplicate" })] }).length, 2);
});
