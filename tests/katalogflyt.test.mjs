import test from "node:test";
import assert from "node:assert/strict";
import { buildCatalogRows, mergeCatalogPages } from "../src/lib/catalog.js";
import { swedishEstimate } from "../src/lib/shopping.js";
import {
  rememberCatalogReturn,
  takeCatalogReturn,
} from "../src/lib/catalogReturn.js";
import { rateRow } from "./helpers.mjs";

// Disse testene gjelder kildetekst og pakning, og trenger ferske testpriser.
// Aldersgrensene kontrolleres separat i klokketestene.
const now = new Date().toISOString();

function observation(overrides = {}) {
  return {
    id: "obs-1",
    product_id: "p1",
    store_id: "shop",
    store_name: "Testbutikk",
    store_country: "SE",
    source: "store_offers",
    price_type: "regular",
    price: 20,
    currency: "SEK",
    price_date: now.slice(0, 10),
    confirmed_at: now,
    is_current: true,
    channel: "store",
    location_verified: true,
    ...overrides,
  };
}

function rowsFor(obs, productOverrides = {}) {
  return buildCatalogRows({
    items: [
      {
        id: "p1",
        name: "Testkaffe",
        country: "SE",
        quantity: 500,
        unit: "g",
        package_label: "500 g",
        ...productOverrides,
      },
    ],
    observations: [obs],
    related_products: [],
    related_observations: [],
    matches: [],
    rate: rateRow(94),
  });
}

test("svensk prisoverslag og prisdekning teller samme varer", () => {
  const result = swedishEstimate([
    { seCost: 20, seInfo: {} },
    { seCost: 30, seInfo: {} },
    { seCost: null, seInfo: {} },
    { seCost: 99, seInfo: { demo: true } },
  ]);
  assert.equal(result.estimate, 50);
  assert.equal(result.coverage, 2);
  assert.equal(result.total, 4);
});

test("svensk prisoverslag er tomt når ingen varer har pris", () => {
  const result = swedishEstimate([{ seCost: null }, { seCost: 10, seInfo: { demo: true } }]);
  assert.equal(result.estimate, null);
  assert.equal(result.coverage, 0);
  assert.equal(result.total, 2);
});

test("sammenslåing beholder alle innlastede varer og sidemarkering", () => {
  const merged = mergeCatalogPages([
    { items: [{ id: "a" }, { id: "b" }], total: 50, has_more: true, stores: [{ id: "s" }] },
    { items: [{ id: "b" }, { id: "c" }], total: 50, has_more: false },
  ]);
  assert.deepEqual(
    merged.items.map((item) => item.id),
    ["a", "b", "c"],
  );
  assert.equal(merged.total, 50);
  assert.equal(merged.has_more, false);
  assert.equal(merged.stores.length, 1);
  assert.equal(mergeCatalogPages([]), null);
});

test("norsk nettbutikk merkes som nettpris, ikke som svensk kjedepris", () => {
  const [row] = rowsFor(
    observation({
      source: "meny",
      channel: "online",
      store_country: "NO",
      currency: "NOK",
    }),
    { country: "NO" },
  );
  assert.equal(row.sourceLine, "Norsk referansepris · nettpris");
});

test("uverifisert svensk kjedepris merkes tydelig", () => {
  const [row] = rowsFor(
    observation({ source: "primat", location_verified: false }),
  );
  assert.equal(row.sourceLine, "Testbutikk – kjedereferanse");
});

test("verifisert butikkpris merkes som dokumentert lokal pris", () => {
  const [row] = rowsFor(observation({ source: "primat" }));
  assert.equal(row.sourceLine, "Testbutikk · dokumentert butikkpris");
});

test("usikker pakning skjuler dokumentert enhetspris", () => {
  const withUnit = observation({
    source: "primat",
    unit_price: 40,
    unit_price_unit: "kg",
  });
  const [sikker] = rowsFor(withUnit);
  const [usikker] = rowsFor(withUnit, { package_uncertain: true });
  assert.ok(sikker.unitText);
  assert.equal(usikker.unitText, null);
});

test("retur til katalogen gjelder bare samme filtervalg", () => {
  rememberCatalogReturn("kaffe|SE", [{ items: [{ id: "a" }] }], 640);
  assert.equal(takeCatalogReturn("kaffe|NO"), null);
  const restored = takeCatalogReturn("kaffe|SE");
  assert.equal(restored.scrollY, 640);
  assert.equal(restored.pages.length, 1);
  // Brukes bare én gang – neste besøk henter ferske data.
  assert.equal(takeCatalogReturn("kaffe|SE"), null);
});
