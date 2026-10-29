import test from "node:test";
import assert from "node:assert/strict";
import {
  buildShoppingRows,
  savingTotals,
  swedishEstimate,
} from "../src/lib/shopping.js";
import { rateRow } from "./helpers.mjs";

const now = new Date().toISOString();

function observation({ country, price, currency, product, store }) {
  return {
    id: `obs-${store}`,
    product_id: product,
    store_id: store,
    store_name: store === "meny" ? "MENY (nettbutikk)" : "Coop",
    store_chain: store,
    store_country: country,
    channel: country === "NO" ? "online" : "store",
    source: country === "NO" ? "meny" : "primat",
    price_type: "regular",
    price,
    currency,
    is_current: true,
    confirmed_at: now,
  };
}

function setup({ noPrice = 40, sePrice = 50 } = {}) {
  const products = {
    no_kjott: {
      id: "no_kjott",
      name: "Kjøttdeig",
      country: "NO",
      quantity: 400,
      unit: "g",
    },
    se_kjott: {
      id: "se_kjott",
      name: "Nötfärs",
      country: "SE",
      quantity: 500,
      unit: "g",
    },
  };
  const match = {
    id: "match",
    no_product_id: "no_kjott",
    se_product_id: "se_kjott",
    status: "approved",
  };
  const matchByProduct = { no_kjott: match, se_kjott: match };
  const obsByProduct = {
    no_kjott: [
      observation({
        country: "NO",
        price: noPrice,
        currency: "NOK",
        product: "no_kjott",
        store: "meny",
      }),
    ],
    se_kjott: [
      observation({
        country: "SE",
        price: sePrice,
        currency: "SEK",
        product: "se_kjott",
        store: "coop",
      }),
    ],
  };
  // Norges Bank-kurs per 100 SEK: 100 = 1:1.
  const rate = rateRow(100);
  const rows = (items) =>
    buildShoppingRows(items, products, obsByProduct, matchByProduct, rate);
  return { rows };
}

test("regresjon: 400 g mot 500 g gir null besparelse, ikke 30 kr / 38 %", () => {
  const { rows } = setup();
  const [row] = rows([{ id: "i1", product_id: "no_kjott", quantity: 1 }]);
  // Prisoverslaget er fortsatt faktiske hele pakker.
  assert.equal(row.noCost, 40);
  assert.equal(row.seCost, 50);
  // Besparelsen gjelder valgt mengde: 400 g koster 40 kr i begge land.
  assert.equal(row.selectedAmount.qty, 0.4);
  assert.equal(row.noReferenceCost, 40);
  assert.equal(row.seReferenceCost, 40);
  assert.equal(row.savingSame, 0);
  assert.equal(row.savingPct, 0);
});

test("regresjon: ønsket 500 g kjøper 2 norske pakker (800 g) – ikke 30 kr spart", () => {
  const { rows } = setup();
  const [row] = rows([
    {
      id: "i1",
      product_id: "no_kjott",
      quantity: 1,
      desired_quantity: 500,
      desired_unit: "g",
    },
  ]);
  assert.equal(row.noPackages, 2);
  assert.equal(row.sePackages, 1);
  assert.equal(row.noCost, 80);
  assert.equal(row.seCost, 50);
  // Prisforskjellen gjelder de valgte 500 grammene, ikke de 800 grammene
  // norske hele pakker utgjør: 50 kr mot 50 kr.
  assert.equal(row.selectedAmount.qty, 0.5);
  assert.equal(row.noReferenceCost, 50);
  assert.equal(row.seReferenceCost, 50);
  assert.equal(row.savingSame, 0);
  assert.equal(row.savingPct, 0);
  // At Norge må kjøpes i to pakker (800 g) forklares der det avrundes.
  assert.match(row.noExtraNote, /800 g dekker 500 g/);
  assert.match(row.noExtraNote, /300 g ekstra/);
});

test("ekstra innhold fra avrunding til hele pakker forklares tydelig", () => {
  const { rows } = setup();
  const [one] = rows([{ id: "i1", product_id: "no_kjott", quantity: 1 }]);
  assert.match(one.extraNote, /500 g dekker 400 g/);
  assert.match(one.extraNote, /100 g ekstra/);
  const [two] = rows([{ id: "i1", product_id: "no_kjott", quantity: 2 }]);
  assert.equal(two.noCost, 80);
  assert.equal(two.seCost, 100);
  assert.equal(two.noReferenceCost, 80);
  assert.equal(two.seReferenceCost, 80);
  assert.equal(two.savingSame, 0);
  assert.equal(two.noExtraNote, null);
  assert.match(two.extraNote, /1 kg dekker 800 g/);
  assert.match(two.extraNote, /200 g ekstra/);
});

test("regresjon: én svensk pakke gir null besparelse både i sammendraget og i listen, men 50 NOK i prisoverslag", () => {
  const { rows } = setup();
  const list = rows([{ id: "i1", product_id: "se_kjott", quantity: 1 }]);
  const [row] = list;
  // Svensk faktisk pris for én pakke er fortsatt 50 SEK = 50 NOK.
  assert.equal(row.seCost, 50);
  assert.equal(swedishEstimate(list).estimate, 50);
  // Sammendraget (forsiden og handlelisten) bruker valgt mengde: 500 g koster
  // 50 kr i Norge og 50 kr i Sverige, så det er ingenting å spare.
  assert.equal(row.noCost, 80);
  assert.equal(row.noReferenceCost, 50);
  assert.equal(row.seReferenceCost, 50);
  const totals = savingTotals(list);
  assert.equal(totals.count, 1);
  assert.equal(totals.noTotal, 50);
  assert.equal(totals.seTotal, 50);
  assert.equal(totals.saving, 0);
  assert.equal(totals.savingPct, 0);
});

test("ekte svensk besparelse regnes for samme mengde", () => {
  const { rows } = setup({ sePrice: 25 });
  const [row] = rows([{ id: "i1", product_id: "no_kjott", quantity: 1 }]);
  // 500 g til 25 SEK = 50 NOK/kg; de valgte 400 g koster da 20 NOK.
  assert.equal(row.seReferenceCost, 20);
  assert.equal(row.savingSame, 20);
  assert.equal(row.savingPct, 50);
  assert.equal(row.seCost, 25);
  // Sammendraget bruker samme mengdegrunnlag og gir samme besparelse.
  const totals = savingTotals(rows([{ id: "i1", product_id: "no_kjott", quantity: 1 }]));
  assert.equal(totals.saving, 20);
  assert.equal(totals.savingPct, 50);
});

// Regresjon: valgt svensk pakke (500 g) mot norsk pakke (400 g). Den norske
// avrundingen til 800 g skal ikke bli mengdegrunnlaget for prisforskjellen.
test("regresjon: valgt svensk pakke gir prisforskjell for 500 g, ikke for 800 g", () => {
  const { rows } = setup({ noPrice: 40, sePrice: 40 });
  const list = rows([{ id: "i1", product_id: "se_kjott", quantity: 1 }]);
  const [row] = list;
  // Valgt mengde er én svensk pakke = 500 g.
  assert.equal(row.selectedAmount.qty, 0.5);
  assert.equal(row.noPackages, 2);
  assert.equal(row.sePackages, 1);
  // Faktiske utlegg: 40 SEK for svensken, 80 NOK for to norske pakker (800 g).
  assert.equal(row.seCost, 40);
  assert.equal(row.noCost, 80);
  assert.equal(swedishEstimate(list).estimate, 40);
  // Sammenligningen gjelder 500 g: 50 kr i Norge mot 40 kr i Sverige.
  assert.equal(row.noReferenceCost, 50);
  assert.equal(row.seReferenceCost, 40);
  assert.equal(row.savingSame, 10);
  assert.equal(row.savingPct, 20);
  // De 300 ekstra grammene forklares på den siden som avrundes.
  assert.match(row.noExtraNote, /800 g dekker 500 g/);
  assert.match(row.noExtraNote, /300 g ekstra/);
  assert.equal(row.extraNote, null);
  // Og dagens 16 kr (800 g) er ikke prisforskjellen for de valgte 500 grammene.
  assert.notEqual(row.savingSame, 16);
  const totals = savingTotals(list);
  assert.equal(totals.count, 1);
  assert.equal(totals.noTotal, 50);
  assert.equal(totals.seTotal, 40);
  assert.equal(totals.saving, 10);
  assert.equal(totals.savingPct, 20);
});

test("lik mengde gir ingen ekstra-merknad og ingen falsk besparelse", () => {
  const { rows } = setup();
  const [row] = rows([{ id: "i1", product_id: "no_kjott", quantity: 5 }]);
  assert.equal(row.extraNote, null);
  assert.equal(row.savingSame, 0);
  const [uneven] = rows([{ id: "i1", product_id: "no_kjott", quantity: 3 }]);
  // 3 norske pakker = 1,2 kg; 3 svenske pakker = 1,5 kg.
  assert.match(uneven.extraNote, /1,5 kg dekker 1,2 kg/);
  assert.match(uneven.extraNote, /300 g ekstra/);
  assert.equal(uneven.savingSame, 0);
});