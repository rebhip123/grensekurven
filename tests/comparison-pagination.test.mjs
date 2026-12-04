import test from "node:test";
import assert from "node:assert/strict";
import { loadAll } from "../src/lib/comparisonPagination.js";

test("henter også sider etter den gamle grensen på seks", async () => {
  let calls = 0;
  const query = { status: "approved" };
  const entity = { filter: async (q, opts) => {
    calls++;
    assert.deepEqual(q, query);
    assert.equal(opts.limit, 50);
    assert.equal(opts.cursor, calls === 1 ? undefined : String(calls - 1));
    return { items: [calls], has_more: calls < 9, next_cursor: calls < 9 ? String(calls) : null };
  }};
  assert.deepEqual(await loadAll(entity, query, { limit: 50 }), [1,2,3,4,5,6,7,8,9]);
});

test("avviser gjentatt sidepeker", async () => {
  await assert.rejects(loadAll({ filter: async () => ({ items: [1], has_more: true, next_cursor: "same" }) }, {}, {}), /sidepeker/);
});

test("avviser manglende sidepeker når flere sider finnes", async () => {
  await assert.rejects(loadAll({ filter: async () => ({ items: [1], has_more: true }) }, {}, {}), /sidepeker/);
});

test("returnerer ikke en umerket delliste ved sikkerhetsgrensen", async () => {
  await assert.rejects(loadAll({ filter: async () => ({ items: [1], has_more: true, next_cursor: "a" }) }, {}, {}, 1), /Sidegrensen/);
});

test("avviser ugyldig API-svar", async () => {
  await assert.rejects(loadAll({ filter: async () => ({ has_more: false }) }, {}, {}), /Ugyldig svar/);
});

test("tomt gyldig resultat er tillatt", async () => {
  assert.deepEqual(await loadAll({ filter: async () => ({ items: [], has_more: false }) }, {}, {}), []);
});
