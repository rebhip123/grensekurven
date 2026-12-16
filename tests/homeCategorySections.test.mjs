import test from "node:test";
import assert from "node:assert/strict";
import { categoryHighlights } from "../src/lib/homeCategorySections.js";

function card(id, name = "Coca-Cola", patch = {}) {
  const side = country => ({ product: { id: country + id, country, name },
    primary: { obs: { price_type: "regular" }, freshness: { key: "fresh" } } });
  return { match_id: id, match: { status: "approved" }, pair: { suitable: true },
    price: { status: "confirmed", saving: { kr: 10 } },
    noSide: side("NO"), seSide: side("SE"),
    view: { diffText: "10 kr lavere per l i Sverige", no: { available: true, unitValue: 20, unit: "l" },
      se: { available: true, unitValue: 10, unit: "l" } }, ...patch };
}
const drinks = groups => groups.find(g => g.id === "drinks").cards;
test("six stable categories; at most three, preserves existing order and excludes repeated cards", () => {
  const rows = ["a","b","c","d","e"].map(id => card(id));
  rows.push(card("meat","Bacon"), card("baby","Pampers Premium Protection"));
  const groups = categoryHighlights(rows, ["a"]);
  assert.deepEqual(groups.map(g => g.id), ["drinks","meat","dairy","sweets","coffee","baby"]);
  assert.deepEqual(drinks(groups).map(c => c.match_id), ["b","c","d"]);
  assert.equal(groups[1].cards[0].match_id, "meat");
  assert.equal(groups[5].cards[0].match_id, "baby");
  assert.equal(rows.length, 7);
});
test("no promotion of negative, guided, conditional, demo, uncertain or unsuitable cards", () => {
  const base = card("bad");
  const patches = [
    { price: { status: "confirmed", saving: { kr: -10 } } },
    { price: { status: "guided", saving: { kr: 10 } } },
    { price: { status: "conditional", saving: { kr: 10 } } },
    { match: { status: "pending" } }, { pair: { suitable: false } },
    { noSide: { ...base.noSide, product: { ...base.noSide.product, is_demo: true } } },
    { seSide: { ...base.seSide, product: { ...base.seSide.product, package_uncertain: true } } },
    { seSide: { ...base.seSide, product: { ...base.seSide.product, name: "Bacon" } } },
    { seSide: { ...base.seSide, primary: { ...base.seSide.primary, conditional: true } } },
    { seSide: { ...base.seSide, primary: { ...base.seSide.primary, obs: { price_type: "offer" } } } },
  ];
  for (const patch of patches) assert.deepEqual(drinks(categoryHighlights([card("bad","Coca-Cola",patch)])), []);
});
test("empty categories stay available without invented products", () => {
  const groups = categoryHighlights([]);
  assert.equal(groups.length, 6);
  assert.ok(groups.every(g => !g.cards.length));
});

test("documented bottle and can pairs do not appear in category promotions",()=>{
 const mixed=card("mixed");mixed.noSide.product.variant_description="0,33l boks";mixed.seSide.product.variant_description="8 flasker";
 const similar=card("similar");similar.noSide.product.variant_description="1,5l flaske";similar.seSide.product.variant_description="8 flaskor";
 assert.deepEqual(drinks(categoryHighlights([mixed,similar])).map(c=>c.match_id),["similar"]);
});
