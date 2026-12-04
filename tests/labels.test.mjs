import test from "node:test";
import assert from "node:assert/strict";
import { buildCatalogRows, storeOptionLabel } from "../src/lib/catalog.js";
import { osloDate } from "../base44/shared/pricePolicy.js";

// Prisen skal være fersk når testen kjører. En fast dato ville blitt utdatert
// etter 30 dager, og testen ville da målt alderen i stedet for etiketten.
const now = new Date().toISOString();

function obs(overrides = {}) {
  return {
    id: "o1",
    product_id: "no1",
    store_id: "meny-online",
    store_name: "Meny",
    store_country: "NO",
    source: "meny",
    channel: "online",
    price_type: "regular",
    price: 39.9,
    currency: "NOK",
    confirmed_at: now,
    is_current: true,
    location_verified: true,
    ...overrides,
  };
}

const noProduct = {
  id: "no1",
  name: "Kaffe",
  country: "NO",
  quantity: 500,
  unit: "g",
  package_label: "500 g",
};
const seProduct = {
  id: "se1",
  name: "Kaffe",
  country: "SE",
  quantity: 500,
  unit: "g",
  package_label: "500 g",
};

function rowsFor(product, extra = {}) {
  return buildCatalogRows({
    items: [product],
    observations: extra.observations || [],
    related_products: extra.related_products || [],
    related_observations: extra.related_observations || [],
    matches: extra.matches || [],
    // En kurs uten kursdato gir ingen omregning – testdata har alltid dato.
    rate: { rate: 94, rate_date: osloDate() },
  });
}

test("butikkvalgene skiller norsk nettpris, uverifisert kjedepris og verifisert butikk", () => {
  assert.equal(
    storeOptionLabel({
      name: "Meny",
      store_country: "NO",
      channel: "online",
      source: "meny",
    }),
    "Meny · norsk nettpris",
  );
  assert.equal(
    storeOptionLabel({
      name: "Willys",
      country: "SE",
      source: "primat",
      location_verified: false,
    }),
    "Willys · svensk kjedepris, sted ikke verifisert",
  );
  assert.equal(
    storeOptionLabel({
      name: "Willys Strömstad",
      country: "SE",
      source: "store_offers",
      location_verified: true,
    }),
    "Willys Strömstad",
  );
  assert.equal(storeOptionLabel(null), "");
});

test("referanseetiketten følger referansens land, ikke varens", () => {
  const [noRow] = rowsFor(noProduct, {
    observations: [obs()],
    related_products: [seProduct],
    related_observations: [
      obs({
        id: "o2",
        product_id: "se1",
        store_id: "willys",
        store_name: "Willys",
        store_country: "SE",
        source: "primat",
        channel: "store",
        price: 29.9,
        currency: "SEK",
        location_verified: true,
      }),
    ],
    matches: [
      { status: "approved", no_product_id: "no1", se_product_id: "se1" },
    ],
  });
  assert.equal(noRow.pair.no.sourceLine, "Norsk referansepris · nettpris");
  assert.doesNotMatch(noRow.pair.no.sourceLine, /meny/i);
  assert.equal(noRow.pair.se.sourceLine, "Willys · dokumentert butikkpris");
  assert.match(noRow.pair.se.original, /SEK/);

  const [seRow] = rowsFor(
    seProduct,
    {
      observations: [
        obs({
          id: "o2",
          product_id: "se1",
          store_id: "willys",
          store_name: "Willys",
          store_country: "SE",
          source: "primat",
          channel: "store",
          price: 29.9,
          currency: "SEK",
          location_verified: true,
        }),
      ],
      related_products: [noProduct],
      related_observations: [obs()],
      matches: [
        { status: "approved", no_product_id: "no1", se_product_id: "se1" },
      ],
    },
  );
  assert.equal(seRow.pair.se.sourceLine, "Willys · dokumentert butikkpris");
  assert.equal(seRow.pair.no.sourceLine, "Norsk referansepris · nettpris");
  assert.match(seRow.pair.no.amountText, /kr/);
});

test("uten godkjent varepar finnes ingen referanseetiket", () => {
  const [row] = rowsFor(noProduct, {
    observations: [obs()],
    matches: [
      { status: "pending", no_product_id: "no1", se_product_id: "se1" },
    ],
  });
  assert.equal(row.pair, null);
  assert.equal(row.missingNote, "Svensk sammenligningspris mangler");
});