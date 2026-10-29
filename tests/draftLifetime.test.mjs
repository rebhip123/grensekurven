import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  saveProductDraft,
  takeProductDraft,
  clearProductDrafts,
} from "../src/lib/productDraft.js";

const MINUTE = 60 * 1000;

// Sessionlagring med samme flate som nettleseren, inkludert length/key, slik at
// oppryddingen testes mot det ekte API-et og ikke en forenklet attrap.
function installStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  globalThis.sessionStorage = {
    get length() {
      return store.size;
    },
    key: (index) => [...store.keys()][index] ?? null,
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  return store;
}

function at(millis, run) {
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(millis);
      else super(...args);
    }
    static now() {
      return millis;
    }
  }
  globalThis.Date = FakeDate;
  try {
    return run();
  } finally {
    globalThis.Date = RealDate;
  }
}

// Hele reisen: gjesten lagrer antall og egen pris, innloggingen går, og varen
// åpnes igjen. Utkastet skal komme tilbake uendret – uten å ha vært i adressen.
test("utkastet overlever innloggingsrunden og gir samme antall og egenpris", () => {
  installStorage();
  saveProductDraft("p1", { qty: 3, personalPrice: "24,90" });
  const restored = takeProductDraft("p1");
  assert.deepEqual(restored, { qty: 3, personalPrice: "24,90" });
  // Nøyaktig én lagring: utkastet kan ikke gjenoppstå ved en senere rendring.
  assert.equal(takeProductDraft("p1"), null);
});

test("et utkast eldre enn 30 minutter brukes aldri", () => {
  installStorage();
  saveProductDraft("p1", { qty: 4 });
  assert.equal(
    at(Date.now() + 30 * MINUTE - 1000, () => takeProductDraft("p1")).qty,
    4,
    "innenfor levetiden",
  );

  saveProductDraft("p2", { qty: 7 });
  assert.equal(
    at(Date.now() + 31 * MINUTE, () => takeProductDraft("p2")),
    null,
    "utløpt utkast skal ikke havne i skjemaet",
  );
});

test("utkast uten tidsstempel fra en eldre versjon forkastes", () => {
  installStorage({ "vare-utkast:gammel": JSON.stringify({ qty: 9 }) });
  assert.equal(takeProductDraft("gammel"), null);
});

test("utlogging rydder alle private utkast, men ingenting annet", () => {
  const store = installStorage({
    "vare-utkast:a": JSON.stringify({ draft: { qty: 1 }, savedAt: Date.now() }),
    "vare-utkast:b": JSON.stringify({ draft: { qty: 2 }, savedAt: Date.now() }),
    "annet": "beholdes",
  });
  clearProductDrafts();
  assert.deepEqual([...store.keys()], ["annet"]);
  assert.equal(takeProductDraft("a"), null);
});

test("opprydding uten sessionStorage kaster ikke", () => {
  delete globalThis.sessionStorage;
  assert.doesNotThrow(() => clearProductDrafts());
});

// Handlelisten skal revurdere pris og kurs når fanen blir aktiv igjen, uten at
// radene hentes på nytt – en ny henting ville kunne overskrive mengder som
// fortsatt ligger i skrivekøen.
test("handlelisten abonnerer på faneaktivering og henter ikke radene på nytt", () => {
  const source = readFileSync("src/pages/ShoppingList.jsx", "utf8");
  assert.match(source, /import \{ useTabActiveTick \} from "@\/lib\/useTabActiveTick"/);
  assert.match(source, /useTabActiveTick\(\);/);
  // Faneaktiveringen skal ikke trigge en ny innlasting av radene.
  const hookArea = source.slice(source.indexOf("useTabActiveTick();"));
  assert.doesNotMatch(hookArea.slice(0, 400), /reloadItems\(/);
});