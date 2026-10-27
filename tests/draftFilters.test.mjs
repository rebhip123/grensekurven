import test from "node:test";
import assert from "node:assert/strict";
import {
  saveProductDraft,
  takeProductDraft,
} from "../src/lib/productDraft.js";
import { changeFilter } from "../src/lib/catalogFilters.js";

function installStorage() {
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  return store;
}

test("vareutkastet leses nøyaktig én gang", () => {
  installStorage();
  saveProductDraft("p1", { qty: 3, personalPrice: "24,90" });
  assert.deepEqual(takeProductDraft("p1"), { qty: 3, personalPrice: "24,90" });
  // Andre gangs lesing gir ingenting – utkastet skal ikke gjenoppstå senere.
  assert.equal(takeProductDraft("p1"), null);
  assert.equal(takeProductDraft("p1"), null);
});

test("utkast per vare blandes ikke, og ødelagt innhold gir null", () => {
  const store = installStorage();
  saveProductDraft("p1", { qty: 2 });
  saveProductDraft("p2", { qty: 5 });
  assert.deepEqual(takeProductDraft("p2"), { qty: 5 });
  assert.deepEqual(takeProductDraft("p1"), { qty: 2 });
  store.set("vare-utkast:p3", "{ikke json");
  assert.equal(takeProductDraft("p3"), null);
  store.set("vare-utkast:p4", "42");
  assert.equal(takeProductDraft("p4"), null);
});

test("uten lagring eller uten vare-ID skjer ingenting", () => {
  installStorage();
  saveProductDraft("", { qty: 2 });
  assert.equal(takeProductDraft(""), null);
  delete globalThis.sessionStorage;
  assert.doesNotThrow(() => saveProductDraft("p9", { qty: 1 }));
  assert.equal(takeProductDraft("p9"), null);
});

test("landbytte nullstiller butikkvalget, men beholder resten", () => {
  const params = new URLSearchParams(
    "land=SE&butikk=willys&kategori=kaffe&q=ost&fra=48",
  );
  const next = changeFilter(params, "land", "NO");
  assert.equal(next.get("land"), "NO");
  assert.equal(next.get("butikk"), null);
  assert.equal(next.get("kategori"), "kaffe");
  assert.equal(next.get("q"), "ost");
  assert.equal(next.get("fra"), null);
  // Originalen skal ikke muteres.
  assert.equal(params.get("land"), "SE");
  assert.equal(params.get("butikk"), "willys");
});

test("butikkvalg uten landbytte beholder landet", () => {
  const next = changeFilter(new URLSearchParams("land=SE"), "butikk", "ica");
  assert.equal(next.get("land"), "SE");
  assert.equal(next.get("butikk"), "ica");
  // Tom verdi fjerner filteret i stedet for å sette en tom butikk.
  assert.equal(changeFilter(next, "butikk", "").get("butikk"), null);
});