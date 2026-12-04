import test from "node:test";
import assert from "node:assert/strict";
import { readControlledPages } from "../src/lib/controlledPairPages.js";

test("leser alle 1431 observasjoner, også etter de første 1000", async () => {
  const source = Array.from({ length: 1431 }, (_, id) => ({ id }));
  const calls = [];
  const result = await readControlledPages(async ({ limit, cursor }) => {
    calls.push(cursor);
    const start = Number(cursor || 0);
    const end = start + limit;
    return { items: source.slice(start, end), next_cursor: end < source.length ? String(end) : null };
  });
  assert.deepEqual(result.items, source);
  assert.equal(calls.length, 6);
});

test("tomt resultat avsluttes korrekt", async () => {
  assert.deepEqual(await readControlledPages(async () => ({ items: [] })), { items: [] });
});

test("gjentatt cursor avvises", async () => {
  await assert.rejects(readControlledPages(async () => ({ items: [], next_cursor: "a" })), /Gjentatt/);
});

test("ufullstendig resultat ved sidegrense avvises", async () => {
  await assert.rejects(readControlledPages(async () => ({ items: [{ id: 1 }], next_cursor: "a" }), { maxPages: 1 }), /fullstendig/);
});

test("ugyldig svar avvises", async () => {
  await assert.rejects(readControlledPages(async () => ({})), /Ugyldig/);
});
