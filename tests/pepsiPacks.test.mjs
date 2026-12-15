import test from "node:test";
import assert from "node:assert/strict";
import { colaPack, colaOptions, colaGroups, colaLabel, drinkTitle } from "../src/lib/colaPacks.js";
import { bestVisibleCola } from "../src/lib/mobileCards.js";
const now = Date.parse("2026-12-08T12:00:00Z");
const rate = { rate: 95.66, rate_date: "2026-12-04" };
const no = { id: "no", name: "Pepsi Max", brand: "Pepsi", country: "NO",
  barcode: "7044618874687", quantity: 6, unit: "l", pack_count: 4 };
const se = { id: "6b0d03b5ffa5c9afdef1e6c2", name: "Pepsi Max", country: "SE",
  quantity: 12, unit: "l" };
const obs = (p, patch={}) => ({ id: p.id + "-price", product_id: p.id,
  store_country: p.country, currency: p.country === "SE" ? "SEK" : "NOK",
  price: 100, is_current: true, price_type: "regular", price_basis: "package",
  confirmed_at: "2026-12-07", ...patch });
test("reviewed Pepsi packages retain exact volume and name", () => {
  assert.equal(colaLabel(colaPack(no)), "4 × 1,5 l");
  assert.equal(colaLabel(colaPack(se)), "8 × 1,5 l");
  assert.equal(drinkTitle(colaPack(se).variant), "Pepsi Max");
  for (const patch of [{ name: "Pepsi Max Lemon" }, { name: "Pepsi Max Lime" },
    { name: "Pepsi Max Caffeine Free" }, { is_variant_group: true },
    { quantity: 1.5 }, { pack_count: 1 }, { package_uncertain: true },
    { barcode: "unknown" }, { brand: "Other" }])
    assert.equal(colaPack({ ...no, ...patch }), null);
});
test("Pepsi and Coca-Cola never share rankings or group IDs", () => {
  const cola = { id: "cola", barcode: "5000112636833", quantity: 500, unit: "ml", country: "SE" };
  const tray = { id: "6b163deedafcbdf2cbc2162a", is_variant_group: true, quantity: 7.92, unit: "l", country: "SE" };
  const products = [no, se, cola, tray];
  const rows = colaOptions(products, products.map(p => obs(p)), rate, "Pepsi Max", "Alle", 12000, now);
  assert.deepEqual(rows.map(r => r.product.id).sort(), [no.id, se.id].sort());
  assert.equal(rows.find(r => r.product.id === no.id).qty, 2);
  assert.deepEqual(colaGroups(products.map(product => ({product}))).map(g=>g.variant), ["Pepsi Max", "Original", null]);
});
test("expired or conditioned Pepsi offer never wins", () => {
  const expired = obs(se, { price_type: "offer", price: 79.95, valid_until: "2026-12-06" });
  const visible = { product: se, display: expired };
  assert.equal(bestVisibleCola([visible], rate, "Pepsi Max", "SE", now), null);
  assert.equal(colaOptions([se], [expired], rate, "Pepsi Max", "Alle", 1, now).length, 0);
  assert.equal(colaOptions([se], [obs(se, { conditions: "Kun med kupong" })], rate, "Pepsi Max", "Alle", 1, now).length, 0);
  assert.equal(bestVisibleCola([{ product: se, display: obs(se) }], rate, "Pepsi Max", "SE", now)?.product.id, se.id);
});
