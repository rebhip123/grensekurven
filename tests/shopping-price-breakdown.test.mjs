import test from "node:test";
import assert from "node:assert/strict";
import { swedishPriceBreakdown } from "../src/lib/shoppingPriceBreakdown.js";
const store = { channel: "store", location_verified: true };
const online = { channel: "online", location_verified: true };
const reference = { channel: "store", location_verified: false };
const row = (seCost, obs, parts = [], demo = false) => ({
  seCost, seInfo: { obs, parts: parts.map(obs => ({ obs })), demo },
});
const compact = rows => swedishPriceBreakdown(rows).map(x => [x.key, x.count, x.amount]);

test("tom handleliste gir ingen grupper", () => assert.deepEqual(compact([]), []));
test("fordeler eksisterende prisoverslag uten demo eller manglende pris", () => {
  assert.deepEqual(compact([row(90, store), row(80, online), row(20, reference), row(null, store), row(500, store, [], true)]),
    [["store", 1, 90], ["online", 1, 80], ["reference", 1, 20]]);
});
test("blandet prisgrunnlag presenteres konservativt som øvrig", () => {
  assert.deepEqual(compact([row(100, store, [store, online]), row(40, store, [store, reference])]), [["reference", 2, 140]]);
});
test("alle prisledd må ha samme dokumenterte kanal", () => {
  assert.deepEqual(compact([row(100, store, [store, store]), row(40, online, [online, online])]), [["store", 1, 100], ["online", 1, 40]]);
});
test("manglende kilde blir aldri dokumentert butikkpris", () => {
  assert.deepEqual(compact([row(10, undefined)]), [["reference", 1, 10]]);
});
test("dekning og beløp bevares også ved nullbeløp", () => {
  assert.deepEqual(compact([row(0, store), row(25, store)]), [["store", 2, 25]]);
});
