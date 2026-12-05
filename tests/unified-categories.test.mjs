import test from "node:test";
import assert from "node:assert/strict";
import { categoryFor } from "../base44/shared/catalogPolicy.js";
import { categoryLabel, filterOptions, filterCards } from "../src/lib/comparisonFilters.js";

const cases = [
  ["Kyllinglår", "Kjøtt", "meat"],
  ["Hamburgere", "meat", "meat"],
  ["Hamburgere", "Kjøtt", "meat"],
  ["Kycklingfilé", "Kött, Fågel & Chark > Kyckling & Fågel", "meat"],
  ["Revet økonomipakke", "Meieri & egg", "dairy"],
  ["Monster Ultra White", "Drikke", "drinks", "Monster"],
  ["Melkesjokolade", "Snacks & godteri", "sweets"],
  ["Grandiosa 4x ost", "Frysevarer", "pantry"],
  ["Opphøgde Potteter Ekstra Sprø", "Frysevarer", "pantry"],
  ["Kaffekapslar", "Dryck > Kaffe > Kapslar", "coffee"],
  ["Apelsinjuice", "Mejeri & Ost > Juice", "drinks"],
  ["Havregryn", "Pålegg & frokost", "pantry"],
  ["Libero Touch", "Barneprodukter", "baby"],
  ["Grøt", "Barn > Välling, Gröt & Mjölkersättning", "baby"],
  ["Ukjent", "other", "other"],
  ["Salami", "Kjøtt", "meat"],
  ["Pampers New Baby", "baby", "baby"],
  ["Banan", "Frukt og grønnsaker", "produce"],
  ["Sour cola skulls", "Dagligvare", "sweets"],
  ["Kattgodis", "Djur > Katt > Kattgodis", "other"],
  ["Pizzasten", "Fritid > Grill > Grillredskap > Grilla Pizza", "other"],
  ["Spel", "Barn > Leksaker > Spel & Pussel", "other"],
];
for (const [name, category, expected, brand] of cases) {
  test(`kategori: ${name} (${category})`, () => {
    const product = Object.freeze({ name, category, brand });
    assert.equal(categoryFor(product), expected);
    assert.equal(product.category, category);
  });
}

test("kjøttkategorier gir ett felles filter og gamle rå kategorilenker fungerer", () => {
  const cards = ["Kjøtt", "meat", "Kylling og fjærkre"].map(category => ({
    noSide: { product: { name: "Hamburgere", category } },
    seSide: { product: {} },
    price: { status: "confirmed" },
  }));
  assert.equal(categoryLabel(cards[0].noSide.product), "Kjøtt og bacon");
  assert.deepEqual(filterOptions(cards).categories, [{ id: "Kjøtt og bacon", count: 3 }]);
  assert.deepEqual(filterCards(cards, { category: "Kjøtt og bacon" }), cards);
  assert.deepEqual(filterCards(cards, { category: "Kjøtt" }), [cards[0]]);
});
