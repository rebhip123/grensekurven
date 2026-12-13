import test from "node:test";
import assert from "node:assert/strict";
import { rankProductCounterparts, indexApprovedMatches } from "../src/lib/productCounterparts.js";
import { rateRow, memoryClient } from "./helpers.mjs";
import { productPackOptions } from "../src/lib/productPackOptions.js";
import { buildShoppingRows, savingTotals, swedishEstimate } from "../src/lib/shopping.js";
import { loadListSummary } from "../src/lib/homeListSummary.js";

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

test("quantity-aware ranking does not apply a bundle to the wrong number of packs", () => {
  const a = args();
  a.otherObs[1] = price(large, 180, { price_type: "multiprice", price_basis: "bundle", min_packages: 3 });
  const four = rankProductCounterparts({ ...a, packages: 4 });
  assert.equal(four[0].other.id, "small");
  const eight = rankProductCounterparts({ ...a, packages: 8 });
  assert.equal(eight[0].other.id, "large");
  assert.equal(eight[0].otherPackages, 3);
});

function shoppingFixture() {
  const a = args();
  return {
    products: Object.fromEntries([a.product, ...a.others].map(p => [p.id, p])),
    observations: Object.fromEntries([...a.obs, ...a.otherObs].map(p => [p.product_id, [p]])),
    matches: a.matches,
    rate: a.rate,
  };
}

test("shopping selects the same SKU in either order and separates reference saving from actual outlay", () => {
  const a = shoppingFixture();
  for (const matches of [a.matches, [...a.matches].reverse()]) {
    const item = { id: "item", product_id: "no", quantity: 1 };
    const [row] = buildShoppingRows([item], a.products, a.observations, indexApprovedMatches(matches), a.rate);
    assert.equal(row.seProduct.id, "large");
    assert.equal(row.item.product_id, "no");
    assert.equal(row.sePackages, 1);
    assert.equal(row.seAmount.qty, 36);
    assert.equal(row.selectedAmount.qty, 10);
    assert.equal(row.seReferenceCost, 38.75);
    assert.ok(Math.abs(row.seCost - 139.5117) < 0.0001);
    assert.equal(savingTotals([row]).saving, 25.15);
    assert.ok(Math.abs(swedishEstimate([row]).estimate - 139.5117) < 0.0001);
    assert.ok(row.extraNote.includes("26"));
  }
});

test("explicit amount uses whole opposite packs; saved Swedish SKU stays fixed", () => {
  const a = shoppingFixture();
  const rows = buildShoppingRows([
    { id: "item1", product_id: "no", quantity: 1, desired_quantity: 40, desired_unit: "stk" },
    { id: "item2", product_id: "small", quantity: 2 },
  ], a.products, a.observations, indexApprovedMatches(a.matches), a.rate);
  assert.equal(rows[0].seProduct.id, "large");
  assert.equal(rows[0].sePackages, 2);
  assert.equal(rows[0].seAmount.qty, 72);
  assert.equal(rows[0].selectedAmount.qty, 40);
  assert.equal(rows[1].seProduct.id, "small");
  assert.equal(rows[1].sePackages, 2);
});

test("home summary loads every match and price page and agrees with shopping calculations", async () => {
  const a = shoppingFixture();
  const item = { id: "item", list_id: "list", product_id: "no", quantity: 1 };
  const { entities } = memoryClient({
    ShoppingLists: [{ id: "list", created_by_id: "user" }],
    ShoppingListItems: [item],
    Products: Object.values(a.products),
    ProductMatches: a.matches,
    PriceObservations: Object.values(a.observations).flat(),
    ExchangeRates: [a.rate],
  }, 1);
  const result = await loadListSummary(entities, "user");
  assert.equal(result.raw.matchByProduct.no.length, 2);
  assert.equal(result.summary.compared, 1);
  assert.equal(result.summary.saving, 25.15);
  assert.ok(Math.abs(result.summary.estimate - 139.5117) < 0.0001);
});

test("compact alternatives retain the exact SKU, package price, channel and quantity", () => {
  const a = args();
  a.others[0] = { ...small, brand: "Starbucks", name: "Espresso Roast", package_label: "10 stk" };
  a.otherObs[0] = price(small, 54.42, { source: "mathem", channel: "online", store_name: "Mathem", location_verified: false });
  const options = productPackOptions(a.product, rankProductCounterparts({ ...a, packages: 2 }), a.rate);
  assert.equal(options.length, 1);
  assert.equal(options[0].id, "small");
  assert.equal(options[0].pack, "10 stk");
  assert.equal(options[0].status, "Bekreftet sammenligning");
  assert.match(options[0].view.sourceLine, /Mathem.*nettpris/);
  assert.match(options[0].total, /103,51.*2 pakker/);
  assert.equal(options[0].comparable, true);
});

test("alternative views preserve guided status and do not invent a total for incompatible or uncertain packages", () => {
  const a = args();
  a.otherObs[0] = price(small, 54.42, { confirmed_at: new Date(Date.now() - 12 * 86400000).toISOString() });
  const [guided] = productPackOptions(a.product, rankProductCounterparts(a), a.rate);
  assert.equal(guided.id, "small");
  assert.match(guided.status, /Veiledende/);
  for (const patch of [{ unit: "kg" }, { package_uncertain: true }]) {
    const b = args();
    b.others[0] = { ...small, ...patch };
    const [blocked] = productPackOptions(b.product, rankProductCounterparts(b), b.rate);
    assert.equal(blocked.comparable, false);
    assert.equal(blocked.total, null);
  }
});

test("single approved counterpart has no redundant alternative panel", () => {
  const a = args();
  assert.deepEqual(productPackOptions(a.product, rankProductCounterparts({ ...a, matches: [match(large)] }), a.rate), []);
});
