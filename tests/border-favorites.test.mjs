import test from "node:test";
import assert from "node:assert/strict";
import { categoryFor } from "../base44/shared/catalogPolicy.js";
import { CATEGORY_LINKS, BORDER_FAVORITES } from "../src/lib/categoryLinks.js";

for (const [name, category, expected] of [
  ["Blandfärs", "other", "meat"],
  ["Andebryst", "", "meat"],
  ["Brie", "", "dairy"],
  ["Cordon Bleu Schnitzel", "other", "meat"],
  ["Angusburger", "other", "meat"],
  ["Frosne hamburgere", "", "meat"],
  ["Kokt juleskinke", "", "meat"],
  ["Karbonadedeig", "", "meat"],
  ["Jarlsberg", "other", "dairy"],
  ["Lagret irsk cheddar", "", "dairy"],
  ["Melange margarin", "", "dairy"],
  ["Sur Mix Vingummi", "", "sweets"],
  ["Sild i glass", "other", "pantry"],
]) {
  test(`restkategori: ${name}`, () => {
    const product = Object.freeze({ name, category });
    assert.equal(categoryFor(product), expected);
  });
}

test("Grensehandelfavoritter retains all existing category IDs exactly once", () => {
  const ids = BORDER_FAVORITES.map(c => c.id);
  assert.deepEqual(ids.slice(0, 4), ["meat", "drinks", "dairy", "sweets"]);
  assert.deepEqual(ids.slice().sort(), CATEGORY_LINKS.map(c => c.id).sort());
  assert.equal(new Set(ids).size, CATEGORY_LINKS.length);
  for (const c of BORDER_FAVORITES) assert.equal(c, CATEGORY_LINKS.find(x => x.id === c.id));
});
