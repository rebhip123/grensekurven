import test from "node:test";
import assert from "node:assert/strict";
import { productMatchesQuery } from "../base44/shared/catalogPolicy.js";
import { readCatalog } from "../base44/shared/catalog.js";
import { memoryClient } from "./helpers.mjs";

test("flere norske søkeord finner svensk vare selv om ordene står i ulike felt", () => {
  const product = {
    name: "Kycklingfilé minutstrimlor",
    brand: "Kronfågel",
    package_label: "550 g",
  };
  assert.equal(productMatchesQuery(product, "kyllingfilet strimlet"), true);
  assert.equal(productMatchesQuery(product, "Kronfågel kyllingfilet"), true);
  assert.equal(productMatchesQuery(product, "kyllingfilet bacon"), false);
});

test("norske og svenske søkeord virker begge veier", () => {
  assert.equal(productMatchesQuery({ name: "Kalkunbacon", brand: "Prior" }, "kalkonbacon"), true);
  assert.equal(productMatchesQuery({ name: "Kjøttdeig storfe" }, "nötfärs"), true);
  assert.equal(productMatchesQuery({ name: "Mjölk laktosfri" }, "laktosefri melk"), true);
});

test("MME finner dokumentert produkttype og kjente produktserier", () => {
  for (const name of ["BabySemp 2 SensiPro+", "HiPP Combiotik 2", "NAN Pro 2", "Tillskottsnäring 2"])
    assert.equal(productMatchesQuery({ name }, "mme 2"), true, name);
  assert.equal(productMatchesQuery({ name: "Combiotik 2", brand: "HiPP" }, "mme 2"), true);
  assert.equal(productMatchesQuery({ name: "Barnmat rotfrukter med lax", brand: "HiPP" }, "mme"), false);
});

test("MME-søk beholder merke, trinn og oppgitt variant som separate krav", () => {
  const product = { name: "BabySemp 2 SensiPro+", brand: "Semper" };
  assert.equal(productMatchesQuery(product, "MME Semper 2 SensiPro"), true);
  assert.equal(productMatchesQuery(product, "MME Semper 1"), false);
  assert.equal(productMatchesQuery(product, "MME HiPP 2"), false);
  assert.equal(productMatchesQuery(product, "MME Semper 2 Sensisoft"), false);
});

test("MME-trinn kommer fra varenavnet, ikke antallet i en flerpakning", () => {
  const product = {
    name: "NAN Pro 1 pulver",
    package_label: "2 x 400 g",
    variant_description: "Leveres i 2 bokser",
  };
  assert.equal(productMatchesQuery(product, "MME NAN 2 pulver"), false);
  assert.equal(productMatchesQuery(product, "NAN2"), false);
  assert.equal(productMatchesQuery(product, "MME NAN 1 pulver 2 x 400 g"), true);
  assert.equal(productMatchesQuery({ name: "NAN Pro pulver", package_label: "2 x 400 g" }, "MME NAN 2"), false);
  assert.equal(productMatchesQuery({ name: "NAN Pro pulver", variant_description: "Trinn 2", package_label: "800 g" }, "MME NAN 2"), true);
});

test("HiPP/NAN-pulversøk krever oppgitt pulver og beholder riktig trinn", () => {
  for (const series of ["HiPP Combiotik", "NAN Pro"]) {
    const product = { name: `${series} 2 pulver`, package_label: "800 g" };
    assert.equal(productMatchesQuery(product, `MME ${series} 2 pulver`), true);
    assert.equal(productMatchesQuery({ ...product, name: `${series} 1 pulver`, package_label: "2 x 400 g" }, `MME ${series} 2 pulver`), false);
    assert.equal(productMatchesQuery({ name: `${series} 2 drickfärdig`, package_label: "200 ml" }, `MME ${series} 2 pulver`), false);
    assert.equal(productMatchesQuery({ name: `${series} 2`, package_label: "800 g" }, `MME ${series} 2 pulver`), false);
  }
  assert.equal(productMatchesQuery({ name: "NAN Pro 2 pulver", package_label: "1 kg" }, "NAN 2 pulver 1 kg"), true);
});

test("bleier og buksebleier finner svenske navn uten å miste størrelsen", () => {
  const product = { name: "Libero Touch 5 byxblöja", brand: "Libero", package_label: "30 st" };
  assert.equal(productMatchesQuery(product, "Libero bleier 5"), true);
  assert.equal(productMatchesQuery(product, "buksebleier 5"), true);
  assert.equal(productMatchesQuery(product, "Libero bleier 6"), false);
  assert.equal(productMatchesQuery({ name: "Libero våtservetter" }, "bleier"), false);
});

test("korte merkenavn treffes som hele ord, ikke NAN inne i banan", () => {
  assert.equal(productMatchesQuery({ name: "Bananer", brand: "Test" }, "nan"), false);
  assert.equal(productMatchesQuery({ name: "Bananer", brand: "Test" }, "mme"), false);
  assert.equal(productMatchesQuery({ name: "NAN Pro 2" }, "nan"), true);
  assert.equal(productMatchesQuery({ name: "NAN Pro 2" }, "NAN2"), true);
});

test("laktosefri og melkefri er forskjellige søkekrav", () => {
  assert.equal(productMatchesQuery({ name: "Laktosfri mjölk" }, "melkefri"), false);
  assert.equal(productMatchesQuery({ name: "Mjölkfri havredryck" }, "melkefri"), true);
  assert.equal(productMatchesQuery({ name: "Mjölkfri havredryck" }, "laktosefri"), false);
});

test("pakning, mellomrom og norske/svenske tegn tåles uten at tall blir deltreff", () => {
  const product = { name: "Kycklingfilé", brand: "Kronfågel", package_label: "550 g" };
  assert.equal(productMatchesQuery(product, "  KYLLINGFILET   550g  "), true);
  assert.equal(productMatchesQuery(product, "kyllingfilet 50g"), false);
  assert.equal(productMatchesQuery({ name: "NAN Pro 12" }, "nan 2"), false);
});

test("full strekkode slås opp nøyaktig, også når den begynner med null", () => {
  const product = { name: "Testvare", barcode: "07035620069598" };
  assert.equal(productMatchesQuery(product, "07035620069598"), true);
  assert.equal(productMatchesQuery(product, "07035620069599"), false);
  assert.equal(productMatchesQuery(product, "0703562006959"), false);
  assert.equal(productMatchesQuery({ name: "Vare 07035620069598" }, "07035620069598"), false);
});

test("tomt søk, bokstavelige tegn og vanlig innskriving håndteres uten regex", () => {
  assert.equal(productMatchesQuery({ name: "Mjölk" }, "  "), true);
  for (const query of [".*", "[", "\\", "^$"])
    assert.equal(productMatchesQuery({ name: "Mjölk" }, query), false, query);
  assert.equal(productMatchesQuery({ name: "Kronfågel Kycklingfilé" }, "kron"), true);
  assert.equal(productMatchesQuery({ name: "Kronfågel Kycklingfilé" }, "kro"), true);
  assert.equal(productMatchesQuery({ name: "Egg" }, "e"), true);
  assert.equal(productMatchesQuery({ name: "Coca-Cola Zero" }, "cola zero"), true);
  assert.equal(productMatchesQuery({ name: "Mjölk" }, "melk"), true);
});

test("flerordssøk beholder sideinndeling, butikk, land og bare godkjente koblinger", async () => {
  const now = new Date("2026-11-01T12:00:00Z");
  const Products = [
    { id: "a", name: "Kycklingfilé minutstrimlor A", country: "SE" },
    { id: "b", name: "Kycklingfilé minutstrimlor B", country: "SE" },
    { id: "other-store", name: "Kycklingfilé minutstrimlor C", country: "SE" },
    { id: "expired", name: "Kycklingfilé minutstrimlor D", country: "SE" },
    { id: "no", name: "Strimlet kyllingfilet", country: "NO" },
  ];
  const initial = {
    Products,
    PriceObservations: Products.map((p) => ({
      id: `obs-${p.id}`, product_id: p.id, store_country: p.country,
      is_current: true, price: 50, price_type: "regular", currency: p.country === "NO" ? "NOK" : "SEK",
      confirmed_at: now.toISOString(), store_id: p.id === "other-store" ? "other" : "shop",
      store_name: p.id === "other-store" ? "Annen butikk" : "Testbutikk",
      ...(p.id === "expired" ? { valid_until: "2026-10-31" } : {}),
    })),
    ProductMatches: [{ id: "pending", no_product_id: "no", se_product_id: "a", status: "pending" }],
    ExchangeRates: [{ currency: "SEK", rate: 94, rate_date: "2026-10-30" }],
  };
  const db = memoryClient(initial, 2);
  const query = { q: "kyllingfilet strimlet", country: "SE", category: "meat", store_id: "shop", limit: 1 };
  const first = await readCatalog(db, query, now);
  const next = await readCatalog(db, { ...query, offset: 1 }, now);
  assert.deepEqual(first.items.map((p) => p.id), ["a"]);
  assert.deepEqual(next.items.map((p) => p.id), ["b"]);
  assert.equal(first.total, 2);
  assert.equal(first.has_more, true);
  assert.equal(next.has_more, false);
  assert.deepEqual(first.matches, []);
  assert.deepEqual(first.related_products, []);
  assert.deepEqual(db.data, initial, "kataloglesing skal ikke skrive til dataene");
});
