import test from "node:test";
import assert from "node:assert/strict";
import { loadHomeOffers } from "../src/lib/homeOffersData.js";
import { selectOffers } from "../src/lib/offersView.js";

const now = new Date("2026-12-15T10:00:00Z");
const offer = (id, extra = {}) => ({
  id, product_id: id, store_id: "store", store_name: "Testbutikk",
  store_country: "SE", location_verified: true, channel: "store",
  currency: "SEK", price: 39, price_basis: "package", price_type: "offer",
  is_current: true, source: "store_offers", confirmed_at: now.toISOString(),
  valid_until: "2026-12-20", ...extra,
});
const rate = { currency: "SEK", rate: 95, rate_date: "2026-12-15" };

test("home offers read every page, avoid unnecessary products and retain upcoming offers", async () => {
  const productCalls = [];
  const entities = {
    PriceObservations: { filter: async (q, opts) => opts.cursor
      ? { items: [offer("second"), offer("upcoming", { valid_from: "2026-12-16" })], has_more: false }
      : { items: [offer("first"), offer("expired", { valid_until: "2026-12-14" }),
          offer("online", { channel: "online" })], has_more: true, next_cursor: "next" } },
    Products: { filter: async q => {
      productCalls.push(q.id.$in);
      return { items: q.id.$in.map(id => ({ id, name: id })), has_more: false };
    } },
    ExchangeRates: { filter: async () => ({ items: [rate] }) },
  };
  const data = await loadHomeOffers(entities, now);
  assert.deepEqual(productCalls, [["first", "second", "upcoming"]]);
  assert.equal(data.observations.length, 4);
  assert.equal(data.rate, rate);
  const active = selectOffers({ ...data, now, expandAll: true });
  assert.deepEqual(active.items.map(x => x.obs.id), ["first", "second"]);
});

test("a rate failure leaves SEK offers visible without a fabricated NOK value", async () => {
  const data = await loadHomeOffers({
    PriceObservations: { filter: async () => ({ items: [offer("first")] }) },
    Products: { filter: async () => ({ items: [{ id: "first", name: "Testvare" }] }) },
    ExchangeRates: { filter: async () => { throw Error("rate unavailable"); } },
  }, now);
  assert.equal(data.rate, null);
  const selected = selectOffers({ ...data, now });
  assert.equal(selected.items.length, 1);
  assert.equal(selected.items[0].view.priceHeadline, "39,00 SEK");
  assert.equal(selected.items[0].view.nokLine, null);
});

test("no product requests for expired or non-local offers", async () => {
  const data = await loadHomeOffers({
    PriceObservations: { filter: async () => ({ items: [offer("expired", { valid_until: "2026-12-14" }), offer("online", { location_verified: false })] }) },
    Products: { filter: async () => { throw Error("unexpected product lookup"); } },
    ExchangeRates: { filter: async () => ({ items: [rate] }) },
  }, now);
  assert.deepEqual(data.productsById, {});
  assert.equal(selectOffers({ ...data, now }).items.length, 0);
});

test("invalid continuation is a visible load failure, not a misleading partial list", async () => {
  await assert.rejects(loadHomeOffers({
    PriceObservations: { filter: async () => ({ items: [offer("first")], has_more: true }) },
    Products: { filter: async () => { throw Error("unexpected product lookup"); } },
    ExchangeRates: { filter: async () => ({ items: [rate] }) },
  }, now), /sidepeker/);
});
