import test from "node:test";
import assert from "node:assert/strict";
import { quickAddProduct, bestVisibleCola } from "../src/lib/mobileCards.js";

const now = Date.parse("2026-12-08T12:00:00Z");
const rate = { rate: 95.66, rate_date: "2026-12-04" };
const make = (id, barcode, quantity, price, extra = {}) => ({
  product: { id, barcode, country: "SE", quantity, unit: "ml", ...extra.product },
  display: { id: "obs-" + id, product_id: id, store_country: "SE", currency: "SEK",
    price, price_type: "regular", price_basis: "package", is_current: true,
    confirmed_at: "2026-12-08T09:00:00Z", ...extra.display }
});
test("visible ranking uses numeric price per litre, not price per package", () => {
  const small = make("small", "5000112636833", 500, 10);
  const large = make("large", "5000112636864", 1500, 15);
  const zero = make("zero", "5000112636840", 500, 1);
  const winner = bestVisibleCola([small, large, zero], rate, "Original", "SE", now);
  assert.equal(winner.product.id, "large");
  assert.equal(winner.compared, 2);
  assert.equal(bestVisibleCola([small, zero], rate, "Zero", "SE", now).product.id, "zero");
  assert.equal(bestVisibleCola([small], rate, "Original", "NO", now), null);
});
test("ranking excludes membership, multi-buy, stale, sample and uncertain rows", () => {
  const good = make("good", "5000112636833", 500, 10);
  for (const extra of [
    { display: { membership_required: true } },
    { display: { min_packages: 2 } },
    { display: { is_sample: true } },
    { display: { confirmed_at: "2026-10-01T00:00:00Z" } },
    { display: { currency: "NOK" } },
    { product: { package_uncertain: true } },
  ]) {
    const bad = make("bad", "5000112636864", 1500, 1, extra);
    assert.equal(bestVisibleCola([good, bad], rate, "Original", "SE", now).product.id, "good");
  }
});
test("quick-add blocks ambiguous products and conditioned prices", () => {
  const vm = make("one", "5000112636833", 500, 10);
  for (const extra of [
    { product: { country: "NO" } }, { product: { sold_by_weight: true } },
    { product: { is_variant_group: true } }, { product: { package_uncertain: true } },
    { display: { min_packages: 2 } }, { display: { membership_required: true } },
    { display: { conditions: "Kun med kupong" } }, { display: { product_id: "different" } },
  ]) assert.equal(quickAddProduct({ product: { ...vm.product, ...extra.product },
    display: { ...vm.display, ...extra.display } }), null);
  const current = { ...vm, display: { ...vm.display, confirmed_at: new Date().toISOString() } };
  assert.equal(quickAddProduct(current)?.id, "one");
});
