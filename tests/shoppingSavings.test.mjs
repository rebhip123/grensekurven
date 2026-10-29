import test from "node:test";
import assert from "node:assert/strict";
import {
  buildShoppingRows,
  savingTotals,
  swedishEstimate,
} from "../src/lib/shopping.js";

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
  const rate = { rate: 100 };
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
  // Besparelsen gjelder samme mengde: 400 g koster 40 kr i begge land.
  assert.equal(row.seEquivalentCost, 40);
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
  // Samme mengde er 800 g, og svensk pris for 800 g er 80 kr.
  assert.equal(row.seEquivalentCost, 80);
  assert.equal(row.savingSame, 0);
  assert.equal(row.savingPct, 0);
});

test("ekstra innhold fra avrunding til hele pakker forklares tydelig", () => {
  const { rows } = setup();
  const [one] = rows([{ id: "i1", product_id: "no_kjott", quantity: 1 }]);
  assert.match(one.extraNote, /500 g dekker 400 g/);
  assert.match(one.extraNote, /100 g ekstra/);
  const [two] = rows([{ id: "i1", product_id: "no_kjott", quantity: 2 }]);
  assert.equal(two.noCost, 80);
  assert.equal(two.seCost, 100);
  assert.equal(two.seEquivalentCost, 80);
  assert.equal(two.savingSame, 0);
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
  // Sammendraget (forsiden og handlelisten) bruker samme mengde: 400 g koster
  // 40 kr i Norge og 40 kr i Sverige, så det er ingenting å spare.
  assert.equal(row.noCost, 80);
  assert.equal(row.seEquivalentCost, 80);
  const totals = savingTotals(list);
  assert.equal(totals.count, 1);
  assert.equal(totals.noTotal, 80);
  assert.equal(totals.seTotal, 80);
  assert.equal(totals.saving, 0);
  assert.equal(totals.savingPct, 0);
});

test("ekte svensk besparelse regnes for samme mengde", () => {
  const { rows } = setup({ sePrice: 25 });
  const [row] = rows([{ id: "i1", product_id: "no_kjott", quantity: 1 }]);
  // 500 g til 25 SEK = 50 NOK/kg; 400 g koster da 20 NOK.
  assert.equal(row.seEquivalentCost, 20);
  assert.equal(row.savingSame, 20);
  assert.equal(row.savingPct, 50);
  assert.equal(row.seCost, 25);
  // Sammendraget bruker samme mengdegrunnlag og gir samme besparelse.
  const totals = savingTotals(rows([{ id: "i1", product_id: "no_kjott", quantity: 1 }]));
  assert.equal(totals.saving, 20);
  assert.equal(totals.savingPct, 50);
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