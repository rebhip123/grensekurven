import test from "node:test";
import assert from "node:assert/strict";
import { parseBundlePrice } from "../base44/shared/swedishOfferParsing.js";

for (const [text, cents, count, price] of [
  ["2 for 50", null, 2, 50],
  ["3 for 49⁹⁵", null, 3, 49.95],
  ["3 för 49,95", null, 3, 49.95],
  ["3 for 49.95", null, 3, 49.95],
  ["3 for 49", "95", 3, 49.95],
  ["3 for 0⁰⁵", null, 3, 0.05],
  ["10 for 100", null, 10, 100],
]) {
  test("explicit bundle: " + text + " / " + cents, () => {
    assert.deepEqual(parseBundlePrice(text, cents), { count, price });
  });
}

for (const [text, cents] of [
  ["2 for 50 kr", null], ["2 for 50:-", null],
  ["3 for 49⁹", null], ["3 for 49", "9"],
  ["3 for 49,9", null], ["3 for 49,95", "95"],
  ["3 for 49⁹⁵", "95"], ["0 for 50", null],
  ["1 for 50", null], ["3 for 0", null],
  ["3 for", null], ["49,95", null],
]) {
  test("reject ambiguous bundle: " + text + " / " + cents, () => {
    assert.equal(parseBundlePrice(text, cents), null);
  });
}
