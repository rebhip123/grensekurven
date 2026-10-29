import test from "node:test";
import assert from "node:assert/strict";
import { syncMenyPrices } from "../base44/shared/norwegian.ts";
import { memoryClient } from "./helpers.mjs";

test("daglig kjøring bruker balansert utvalg på tvers av grupper", async () => {
  const db = memoryClient();
  const originalFetch = globalThis.fetch;
  const urls = [
    "https://meny.no/varer/meieri/ost/jarlsberg-1000000000001",
    "https://meny.no/varer/meieri/ost/norvegia-1000000000002",
    "https://meny.no/varer/kjott/bacon/bacon-1000000000003",
    "https://meny.no/varer/kolonial/havregryn/havregryn-1000000000004",
    "https://meny.no/varer/barn/morsmelkerstatning/mme-1000000000005",
    "https://meny.no/varer/drikke/brus/coca-cola-1000000000006",
  ];
  globalThis.fetch = async (input) => {
    const endpoint = String(input);
    if (endpoint.includes("norges-bank"))
      return new Response(
        JSON.stringify({
          data: {
            dataSets: [{ series: { "0:0:0:0": { observations: { 0: ["94"] } } } }],
            structure: {
              dimensions: { observation: [{ values: [{ id: "2026-10-23" }] }] },
            },
          },
        }),
      );
    if (endpoint.includes("/sitemap/"))
      return new Response(
        `<urlset>${urls.map((u) => `<url><loc>${u}</loc></url>`).join("")}</urlset>`,
      );
    const gtin = endpoint.slice(-13);
    return new Response(
      `<title>Testvare 500 g</title><script type="application/ld+json">${JSON.stringify({
        "@type": "Product",
        name: "Testvare 500 g",
        gtin13: gtin,
        offers: { price: 20, priceCurrency: "NOK" },
      })}</script>`,
    );
  };
  try {
    // Den daglige jobben sender fortsatt de faste søkeordene.
    const run = await syncMenyPrices(db, {
      keywords: ["melk", "brød", "egg", "cola", "kaffe"],
      maxProducts: 5,
    });
    assert.equal(run.summary.products_created, 5);
    const groups = new Set(
      db.data.Products.map((p) => p.source_url.split("/varer/")[1].split("/")[0]),
    );
    assert.ok(groups.size >= 4, `forventet spredning over grupper: ${[...groups]}`);
    assert.equal(run.summary.rotation.run, 0);
    const second = await syncMenyPrices(db, {
      keywords: ["melk", "brød", "egg", "cola", "kaffe"],
      maxProducts: 5,
    });
    // Ny kjøring fortsetter rotasjonen uten å lage dubletter.
    assert.equal(second.summary.rotation.run, 1);
    const keys = db.data.Products.map((p) => p.dedup_key);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(db.data.Products.length <= urls.length);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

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

test("synkloggen lagrer både opprettede og oppdaterte produkter", async () => {
  const db = memoryClient();
  const originalFetch = globalThis.fetch;
  const url = "https://meny.no/varer/ost/loggost-0000000000002";
  let name = "Loggost 900 g";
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
    return new Response(
      `<title>${name}</title><script type="application/ld+json">${JSON.stringify({ "@type": "Product", name, gtin13: "0000000000002", offers: { price: 30, priceCurrency: "NOK" } })}</script>`,
    );
  };
  try {
    await syncMenyPrices(db, { keywords: ["loggost"], maxProducts: 5 });
    name = "Loggost 1 kg";
    await syncMenyPrices(db, { keywords: ["loggost"], maxProducts: 5 });
    const logs = db.data.SyncLogs;
    assert.equal(logs.length, 2);
    assert.equal(logs[0].products_created, 1);
    assert.equal(logs[0].products_updated, 0);
    assert.equal(logs[1].products_created, 0);
    assert.equal(logs[1].products_updated, 1);
    assert.equal(db.data.Products[0].quantity, 1);
    assert.equal(db.data.Products[0].unit, "kg");
  } finally {
    globalThis.fetch = originalFetch;
  }
});