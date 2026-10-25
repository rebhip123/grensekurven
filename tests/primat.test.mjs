import test from "node:test";
import assert from "node:assert/strict";
import { syncPrimatQueries } from "../base44/shared/primat.ts";
import { memoryClient } from "./helpers.mjs";

test("one GTIN retains prices from every store and retires removed price tiers", async () => {
  const db = memoryClient({}, 1);
  const originalFetch = globalThis.fetch;
  let items = [
    {
      gtin: "0000000000001",
      product_id: "one",
      name: "Testost",
      chain: "coop",
      store_id: "coop-shop",
      amount: 500,
      unit: "g",
      confirmed_at: "2026-10-25T08:00:00Z",
      changed_at: "2026-08-01",
      prices: {
        regular: 20,
        member: 10,
        multiprice: { price: 8, quantity: 3 },
        comparison: { price: 40, unit: "kg" },
      },
    },
    {
      gtin: "0000000000001",
      product_id: "two",
      name: "Testost",
      chain: "willys",
      store_id: "willys-shop",
      amount: 500,
      unit: "g",
      confirmed_at: "2026-10-25T08:00:00Z",
      changed_at: "2026-08-01",
      prices: { regular: 18 },
    },
  ];
  globalThis.fetch = async (url) =>
    new Response(
      JSON.stringify(
        String(url).includes("norges-bank")
          ? {
              data: {
                dataSets: [
                  { series: { "0:0:0:0": { observations: { 0: ["94"] } } } },
                ],
                structure: {
                  dimensions: {
                    observation: [{ values: [{ id: "2026-10-23" }] }],
                  },
                },
              },
            }
          : { data: items },
      ),
    );
  try {
    await syncPrimatQueries(db, ["test"]);
    assert.equal(db.data.Products.length, 1);
    assert.equal(db.data.Products[0].barcode, "0000000000001");
    assert.equal(db.data.Stores.length, 2);
    assert.equal(db.data.PriceObservations.length, 4);
    const multi = db.data.PriceObservations.find(
      (o) => o.price_type === "multiprice",
    );
    assert.equal(multi.price, 8);
    assert.equal(multi.price_basis, "package");
    assert.equal(multi.unit_price, 16);
    assert.equal(
      db.data.PriceObservations.find((o) => o.price_type === "member")
        .unit_price,
      20,
    );
    items = [{ ...items[0], prices: { regular: 20 } }, items[1]];
    await syncPrimatQueries(db, ["test"]);
    assert.equal(db.data.Products.length, 1);
    assert.equal(
      db.data.PriceObservations.filter((o) => o.is_current).length,
      2,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
