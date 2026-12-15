import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { rateRow } from "./helpers.mjs";

test("actual product cards render bundle total, NOK, conditions and store without invented savings", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: ProductRow } = await server.ssrLoadModule(
      "/src/components/ProductRow.jsx",
    );
    const { buildCatalogRows } = await server.ssrLoadModule(
      "/src/lib/catalog.js",
    );
    const [vm] = buildCatalogRows({
      items: [
        {
          id: "drinks",
          name: "Testdrikke",
          country: "SE",
          quantity: 6.6,
          unit: "l",
        },
      ],
      observations: [
        {
          product_id: "drinks",
          store_id: "border-shop",
          store_name: "Testbutikk ved grensen",
          store_country: "SE",
          currency: "SEK",
          source: "store_offers",
          price_type: "multiprice",
          price_basis: "bundle",
          price: 399,
          min_packages: 5,
          deposit_extra: true,
          is_current: true,
          confirmed_at: new Date().toISOString(),
          valid_until: "2099-10-25",
        },
      ],
      rate: rateRow(100),
      matches: [],
    });
    const html = renderToStaticMarkup(
      React.createElement(ProductRow, { vm, onClick: () => {} }),
    );
    assert.match(html, /5 for 399,00 SEK/);
    assert.match(html, /399,00 NOK totalt/);
    assert.match(html, /Pant kommer i tillegg/);
    assert.match(html, /Testbutikk ved grensen/);
    assert.doesNotMatch(html, /Ca\. spart|Spar /);
  } finally {
    await server.close();
  }
});

test("actual product cards show the documented unit price only for certain packages", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: ProductRow } = await server.ssrLoadModule(
      "/src/components/ProductRow.jsx",
    );
    const { buildCatalogRows } = await server.ssrLoadModule(
      "/src/lib/catalog.js",
    );
    const now = new Date().toISOString();
    const render = (productOverrides) => {
      const [vm] = buildCatalogRows({
        items: [
          {
            id: "kaffe",
            name: "Testkaffe",
            country: "NO",
            quantity: 500,
            unit: "g",
            package_label: "500 g",
            ...productOverrides,
          },
        ],
        observations: [
          {
            product_id: "kaffe",
            store_name: "Meny",
            store_country: "NO",
            channel: "online",
            source: "meny",
            currency: "NOK",
            price_type: "regular",
            price: 39.9,
            unit_price: 79.8,
            unit_price_unit: "kg",
            is_current: true,
            confirmed_at: now,
            location_verified: true,
          },
        ],
        rate: rateRow(94),
        matches: [],
      });
      return renderToStaticMarkup(
        React.createElement(ProductRow, { vm, onClick: () => {} }),
      );
    };

    assert.match(render({}), /79,8 NOK\/kg/);
    // Usikker pakning: enhetsprisen ville vært misvisende og skal skjules.
    assert.doesNotMatch(render({ package_uncertain: true }), /NOK\/kg/);
  } finally {
    await server.close();
  }
});

test("søkeresultatet viser aldri en umerket grønn forskjell fra veiledende eller eksempeldata", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: ProductRow } = await server.ssrLoadModule(
      "/src/components/ProductRow.jsx",
    );
    const { buildCatalogRows } = await server.ssrLoadModule(
      "/src/lib/catalog.js",
    );
    const now = new Date().toISOString();
    const old = new Date(Date.now() - 10 * 86400000).toISOString();
    const render = ({ noConfirmed = now, seConfirmed = now, se = {} }) => {
      const [vm] = buildCatalogRows({
        items: [
          {
            id: "no_vare",
            name: "Testvare",
            country: "NO",
            quantity: 500,
            unit: "g",
            package_label: "500 g",
          },
        ],
        observations: [
          {
            product_id: "no_vare",
            store_name: "Meny",
            store_country: "NO",
            channel: "online",
            source: "meny",
            currency: "NOK",
            price_type: "regular",
            price: 40,
            is_current: true,
            location_verified: true,
            confirmed_at: noConfirmed,
          },
          {
            product_id: "se_vare",
            store_name: "Coop",
            store_country: "SE",
            channel: "store",
            source: "primat",
            currency: "SEK",
            price_type: "regular",
            price: 30,
            is_current: true,
            confirmed_at: seConfirmed,
            ...se,
          },
        ],
        related_products: [
          {
            id: "se_vare",
            name: "Testvara",
            country: "SE",
            quantity: 500,
            unit: "g",
            package_label: "500 g",
          },
        ],
        matches: [
          {
            id: "m1",
            no_product_id: "no_vare",
            se_product_id: "se_vare",
            status: "approved",
          },
        ],
        rate: rateRow(100),
      });
      return {
        vm,
        html: renderToStaticMarkup(
          React.createElement(ProductRow, { vm, onClick: () => {} }),
        ),
      };
    };

    // Bekreftet grunnlag: forskjellen er grønn og uten merking.
    const confirmed = render({});
    assert.equal(confirmed.vm.status, "ok");
    assert.match(confirmed.html, /text-\[#165D39\]">Ca\./);

    // Veiledende: merkes, og aldri som grønn besparelse.
    const guided = render({ noConfirmed: old });
    assert.equal(guided.vm.status, "guided");
    assert.equal((guided.html.match(/data-testid="search-pair-photo"/g) || []).length, 1, "detaljerte kort bruker ett eksisterende bilde");

    assert.match(guided.html, /Veiledende – ikke bekreftet · Ca\./);
    assert.doesNotMatch(guided.html, /text-\[#165D39\]">Ca\./);

    // Eksempeldata: alltid tydelig eksempelmerking, uansett hvem som er billigst.
    const demo = render({ se: { is_demo: true } });
    assert.equal(demo.vm.status, "demo");
    assert.match(demo.html, /Eksempeldata – ikke ekte priser · Ca\./);
    assert.doesNotMatch(demo.html, /text-\[#165D39\]">Ca\./);
  } finally {
    await server.close();
  }
});

test("produktsidens besparelsesboks merker veiledende og eksempeldata", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: ComparisonSaving } = await server.ssrLoadModule(
      "/src/components/product/ComparisonSaving.jsx",
    );
    const { comparePair } = await server.ssrLoadModule("/src/lib/pricing.js");
    const now = new Date().toISOString();
    const old = new Date(Date.now() - 12 * 86400000).toISOString();
    const base = { price: 100, currency: "NOK", price_type: "regular", is_current: true };
    const noObs = { ...base, confirmed_at: old };
    const seObs = { ...base, price: 150, currency: "SEK", confirmed_at: now };
    const sizes = {
      rate: rateRow(100),
      noSize: { qty: 1, unit: "kg" },
      seSize: { qty: 1, unit: "kg" },
    };
    const comparison = comparePair(
      { obs: noObs, nok: 100, parts: [{ obs: noObs, packages: 1 }] },
      { obs: seObs, nok: 150, parts: [{ obs: seObs, packages: 1 }] },
      sizes,
    );
    assert.equal(comparison.status, "guided");
    const html = renderToStaticMarkup(
      React.createElement(ComparisonSaving, {
        comparison,
        noInfo: { obs: noObs },
        seInfo: { obs: seObs },
        relation: { kind: "similar" },
        rate: rateRow(100),
      }),
    );
    // Norge er billigst, men boksen er veiledende – og prosenten sier at
    // Sverige er dyrere.
    assert.match(html, /Veiledende – ikke bekreftet/);
    assert.match(html, /Sverige 50 % dyrere/);
    assert.doesNotMatch(html, /Norge 50 % billigere/);

    const demoComparison = comparePair(
      { obs: noObs, nok: 100, parts: [{ obs: noObs, packages: 1 }], demo: true },
      { obs: seObs, nok: 150, parts: [{ obs: seObs, packages: 1 }] },
      sizes,
    );
    assert.equal(demoComparison.status, "demo");
    const demoHtml = renderToStaticMarkup(
      React.createElement(ComparisonSaving, {
        comparison: demoComparison,
        noInfo: { obs: noObs },
        seInfo: { obs: seObs },
        relation: { kind: "similar" },
        rate: null,
      }),
    );
    assert.match(demoHtml, /Eksempeldata – ikke ekte priser/);
    assert.match(demoHtml, /\(eksempel\)/);
  } finally {
    await server.close();
  }
});