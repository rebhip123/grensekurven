import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { MemoryRouter } from "react-router-dom";
import { rateRow } from "./helpers.mjs";
import { buildFrontPageCards } from "../src/lib/frontPageComparisons.js";
import { amountUnitSuffix } from "../src/lib/comparisonPreview.js";

const DAY = 86400000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();
const KJOTT = "6ae3420838179ffc3980ba73";
const BACON = "6ae3420838179ffc3980ba77";
const BARILLA = "6ae3416e0b261eff03ba6f7a";
const MUTTI = "6ae3416e0b261eff03ba6f79";

const product = (over) => ({
  quantity: 400,
  unit: "g",
  package_label: "400 g",
  package_uncertain: false,
  ...over,
});
const obs = (over) => ({
  price_type: "regular",
  is_current: true,
  confirmed_at: daysAgo(1),
  ...over,
});

// Syntetiske data: begge sider har en brukbar pris, slik at kortet tegnes.
// Bare prisgrunnlaget varierer mellom tilfellene.
function cardFor({ match, no, se }) {
  const products = {
    no_product: {
      id: "no_product",
      country: "NO",
      source: "meny",
      ...product(no.product),
    },
    se_product: {
      id: "se_product",
      country: "SE",
      source: "primat",
      ...product(se.product),
    },
  };
  const list = buildFrontPageCards(
    [
      {
        id: match,
        no_product_id: "no_product",
        se_product_id: "se_product",
        status: "approved",
      },
    ],
    products,
    [
      obs({
        id: "no-obs",
        product_id: "no_product",
        store_name: "MENY (nettbutikk)",
        store_chain: "meny",
        store_country: "NO",
        channel: "online",
        source: "meny",
        currency: "NOK",
        ...no.obs,
      }),
      obs({
        id: "se-obs",
        product_id: "se_product",
        store_name: "Coop",
        store_chain: "coop",
        store_country: "SE",
        channel: "store",
        source: "primat",
        currency: "SEK",
        location_verified: false,
        ...se.obs,
      }),
    ],
    rateRow(93.58),
  );
  return list.find((c) => c.match_id === match) || null;
}

const text = (html) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const KG = {
  match: KJOTT,
  label: "kg",
  no: {
    product: { name: "Kjøttdeig", brand: "Test", quantity: 1, unit: "kg", package_label: "1 kg" },
    obs: { price: 75, price_basis: "unit", unit_price_unit: "kg" },
  },
  se: {
    product: { name: "Nötfärs", brand: "Test", quantity: 1, unit: "kg", package_label: "1 kg" },
    obs: { price: 60, price_basis: "unit", unit_price_unit: "kg" },
  },
};

const LITER = {
  match: BARILLA,
  label: "liter",
  no: {
    product: { name: "Testdrikke", brand: "Test", quantity: 1, unit: "l", package_label: "1 l" },
    obs: { price: 20, price_basis: "unit", unit_price_unit: "l" },
  },
  se: {
    product: { name: "Testdryck", brand: "Test", quantity: 1, unit: "l", package_label: "1 l" },
    obs: { price: 15, price_basis: "unit", unit_price_unit: "l" },
  },
};

const PACKAGE = {
  match: MUTTI,
  label: "pakkepris",
  no: {
    product: { name: "Pastasaus", brand: "Test" },
    obs: { price: 30, price_basis: "package", unit_price_unit: "kg" },
  },
  se: {
    product: { name: "Pastasås", brand: "Test" },
    obs: { price: 25, price_basis: "package", unit_price_unit: "kg" },
  },
};

const BUNDLE = {
  match: BACON,
  label: "flerkjøp",
  no: {
    product: { name: "Bacon", brand: "Test", quantity: 140, package_label: "140 g" },
    obs: { price: 40, price_basis: "package", unit_price_unit: "kg" },
  },
  se: {
    product: { name: "Bacon", brand: "Test", quantity: 625, package_label: "5x125 g" },
    obs: {
      price: 45,
      price_basis: "bundle",
      price_type: "multiprice",
      min_packages: 3,
      unit_price_unit: "kg",
    },
  },
};

test("enhetsetiketten følger prisobservasjonens prisgrunnlag", () => {
  // En pris dokumentert per kg/l er aldri «per pakke», selv uten vareflagg.
  assert.equal(
    amountUnitSuffix({ price_basis: "unit", unit_price_unit: "kg" }, {}),
    " /kg",
  );
  assert.equal(
    amountUnitSuffix({ price_basis: "unit", unit_price_unit: "l" }, {}),
    " /l",
  );
  // Pakkepris med dokumentert enhetsenhet (som MENY lagrer) er per pakke.
  assert.equal(
    amountUnitSuffix({ price_basis: "package", unit_price_unit: "kg" }, {}),
    " per pakke",
  );
  // Flerkjøp vises per pakke; vilkåret står som egen linje på kortet.
  assert.equal(
    amountUnitSuffix(
      { price_basis: "bundle", unit_price_unit: "kg", min_packages: 3 },
      {},
    ),
    " per pakke",
  );
  // Eldre rad uten grunnlag: vareflagget avgjør, som før.
  assert.equal(amountUnitSuffix({}, { sold_by_weight: true }), " /kg");
  assert.equal(amountUnitSuffix({}, {}), " per pakke");
});

test("det faktiske kortet merker kg, liter, pakkepris og flerkjøp riktig", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: HomeComparisonCard } = await server.ssrLoadModule(
      "/src/components/home/HomeComparisonCard.jsx",
    );
    const render = (scenario) => {
      const card = cardFor(scenario);
      assert.ok(card, `${scenario.label}: kortet ble ikke tegnet`);
      return text(
        renderToStaticMarkup(
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(HomeComparisonCard, { card }),
          ),
        ),
      );
    };

    // kg: 75 kr/kg må aldri bli «75,00 kr per pakke».
    const kg = render(KG);
    assert.match(kg, /ca\. 75 kr \/kg/);
    assert.equal((kg.match(/75 kr\s*\/kg/g)||[]).length,1, "ikke gjenta samme enhetsbeløp");
    assert.doesNotMatch(kg, /75 kr per pakke/);
    assert.doesNotMatch(kg, /per pakke/);

    // liter: støtter l, og merkes aldri per pakke.
    const liter = render(LITER);
    assert.match(liter, /20,00 kr \/l/);
    assert.doesNotMatch(liter, /per pakke/);

    // Vanlig pakkepris: per pakke, selv når observasjonen har enhetsenhet kg.
    const packagePrice = render(PACKAGE);
    assert.match(packagePrice, /ca\. 30 kr per pakke/);
    assert.doesNotMatch(packagePrice, /30 kr \/kg/);

    // Flerkjøp: beløpet er per pakke, og vilkåret står fortsatt på kortet.
    const bundle = render(BUNDLE);
    assert.match(bundle, /ca\. 14,04 kr per pakke/);
    assert.match(bundle, /Minst 3 pakker/);
  } finally {
    await server.close();
  }
});