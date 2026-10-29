import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_LINKS } from "../src/lib/categoryLinks.js";
import { CATEGORIES } from "../base44/shared/catalogPolicy.js";

// Forsiden kan ikke importere fra base44/, så kategorilisten finnes også som
// frontendmodul. Denne testen er koblingen mellom de to: samme id-er, samme
// navn og samme rekkefølge, slik at kategorilenkene alltid treffer søkets filter.
test("kategorilenkene på forsiden matcher søkets kategorier", () => {
  assert.deepEqual(
    CATEGORY_LINKS.map((c) => ({ id: c.id, name: c.name })),
    CATEGORIES.map((c) => ({ id: c.id, name: c.name })),
  );
});

test("hver kategori har en id som kan brukes i søkelenken", () => {
  for (const category of CATEGORY_LINKS) {
    assert.match(category.id, /^[a-z]+$/, category.id);
    assert.ok(category.name.length > 0, category.id);
    assert.equal(
      `/sok?kategori=${category.id}`,
      `/sok?kategori=${encodeURIComponent(category.id)}`,
      "id-en skal ikke trenge koding i lenken",
    );
  }
});