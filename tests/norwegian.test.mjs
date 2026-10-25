import test from "node:test";
import assert from "node:assert/strict";
import { syncMenyPrices } from "../base44/shared/norwegian.ts";
import { memoryClient } from "./helpers.mjs";

test("MENY import works without a paid key, preserves GTIN and archives changed prices without duplicates", async () => {
  const db = memoryClient();
  const originalFetch = globalThis.fetch;
  const url = "https://meny.no/varer/ost/testost-0000000000001";
  let price = 49.9;
  globalThis.fetch = async (input) => {
    const endpoint = String(input);
    if (endpoint.includes("norges-bank"))
      return new Response(
        JSON.stringify({
          data: {
            dataSets: [
              { series: { "0:0:0:0": { observations: { 0: ["94"] } } } },
            ],
            structure: {
              dimensions: { observation: [{ values: [{ id: "2026-10-23" }] }] },
            },
          },
        }),
      );
    if (endpoint.includes("/sitemap/"))
      return new Response(`<urlset><url><loc>${url}</loc></url></urlset>`);
    assert.equal(endpoint, url);
    return new Response(
      `<title>Testost 900 g</title><script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "Testost 900 g", gtin13: "0000000000001", brand: { name: "Testmerke" }, offers: { price, priceCurrency: "NOK" } })}</script>`,
    );
  };
  try {
    const first = await syncMenyPrices(db, {
      keywords: ["testost"],
      maxProducts: 5,
    });
    const second = await syncMenyPrices(db, {
      keywords: ["testost"],
      maxProducts: 5,
    });
    assert.equal(first.summary.products_created, 1);
    assert.equal(second.summary.products_created, 0);
    assert.equal(db.data.Products[0].barcode, "0000000000001");
    assert.equal(db.data.Products[0].quantity, 900);
    assert.equal(db.data.PriceObservations.length, 1);
    assert.equal(db.data.PriceObservations[0].channel, "online");
    assert.equal(db.data.PriceObservations[0].source_url, url);
    assert.ok(db.data.PriceObservations[0].fetched_at);
    price = 54.9;
    await syncMenyPrices(db, { keywords: ["testost"], maxProducts: 5 });
    assert.equal(db.data.PriceObservations.length, 2);
    assert.equal(
      db.data.PriceObservations.filter((o) => o.is_current).length,
      1,
    );
    assert.equal(
      db.data.PriceObservations.find((o) => o.is_current).price,
      54.9,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
