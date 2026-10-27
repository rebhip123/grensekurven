import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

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
      rate: { rate: 100 },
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
        rate: { rate: 94 },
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