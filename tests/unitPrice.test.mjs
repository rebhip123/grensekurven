import test from "node:test";
import assert from "node:assert/strict";
import {
  comparePair,
  formatUnitPrice,
  pairUnitPrices,
  sideUnitPrice,
  unitDiffLine,
  unitDiffText,
} from "../src/lib/pricing.js";

import { rateRow } from "./helpers.mjs";

const now = new Date().toISOString();
const RATE = 93.59; // Norges Bank, per 100 SEK
const RATE_GUARD = rateRow(RATE);

// Én pris side: nok er pakkeprisen i NOK (svensk pris omregnet).
function side({ price, currency = "NOK", size, basis = "package", unitPriceUnit = null, daysOld = 0, demo = false, type = "regular" }) {
  const obs = {
    price,
    currency,
    price_type: type,
    price_basis: basis,
    unit_price_unit: unitPriceUnit,
    is_current: true,
    is_demo: demo,
    confirmed_at: new Date(Date.now() - daysOld * 86400000).toISOString(),
  };
  const nok = currency === "SEK" ? (price * RATE) / 100 : price;
  return { obs, nok, parts: [{ obs, packages: 1 }], demo };
}

const sizes = (no, se) => ({
  noSize: no ?? null,
  seSize: se ?? null,
  rate: RATE_GUARD,
});

test("kjøttdeig: forskjellen er per kg, ikke per pakke", () => {
  const no = side({ price: 64.9, size: { qty: 400, unit: "g" } });
  const se = side({ price: 65, currency: "SEK", size: { qty: 500, unit: "g" } });
  const cmp = comparePair(no, se, sizes({ qty: 400, unit: "g" }, { qty: 500, unit: "g" }));
  assert.equal(cmp.status, "ok");
  assert.equal(cmp.unit, "kg");
  assert.equal(cmp.noUnitNok, 162.25);
  assert.equal(Math.round(cmp.seUnitNok * 100) / 100, 121.67);
  // 40,583 før avrunding – ikke 16,23 for 400 g.
  assert.equal(Math.round(cmp.savingKr * 1000) / 1000, 40.583);
  assert.equal(cmp.cheaper, "Sverige");
  assert.equal(unitDiffText(cmp), "Ca. 40,58 kr lavere per kg i Sverige · 25 %");
});

test("like pakninger sammenlignes også per kg", () => {
  const no = side({ price: 50 });
  const se = side({ price: 40, currency: "SEK" });
  const size = { qty: 500, unit: "g" };
  const cmp = comparePair(no, se, sizes(size, size));
  assert.equal(cmp.unit, "kg");
  assert.equal(Math.round(cmp.savingKr * 100) / 100, 25.13); // ikke 12,56 per pakke
  assert.equal(unitDiffText(cmp), "Ca. 25,13 kr lavere per kg i Sverige · 25 %");
});

test("lik enhetspris gir «Samme enhetspris»", () => {
  const no = side({ price: 100 });
  const se = side({ price: 100 / (RATE / 100), currency: "SEK" });
  const size = { qty: 1, unit: "kg" };
  const cmp = comparePair(no, se, sizes(size, size));
  assert.equal(cmp.sameUnitPrice, true);
  assert.equal(cmp.savingKr, 0);
  assert.equal(cmp.cheaper, null);
  assert.equal(unitDiffText(cmp), "Samme enhetspris");
});

test("væsker normaliseres til liter (ml og cl)", () => {
  const no = side({ price: 30 });
  const se = side({ price: 10, currency: "SEK" });
  const cmp = comparePair(
    no,
    se,
    sizes({ qty: 1.5, unit: "l" }, { qty: 500, unit: "ml" }),
  );
  assert.equal(cmp.unit, "l");
  assert.equal(cmp.noUnitNok, 20);
  assert.equal(Math.round(cmp.seUnitNok * 100) / 100, 18.72);
  assert.equal(unitDiffText(cmp), "Ca. 1,28 kr lavere per l i Sverige · 6 %");

  const cl = comparePair(
    no,
    se,
    sizes({ qty: 150, unit: "cl" }, { qty: 0.5, unit: "l" }),
  );
  assert.equal(cl.unit, "l");
  assert.equal(cl.noUnitNok, 20);
});

test("flerpakning bruker dokumentert totalinnhold", () => {
  const no = side({ price: 35 });
  const se = side({ price: 40, currency: "SEK" });
  const cmp = comparePair(
    no,
    se,
    // 4 × 0,33 l = 1,32 l dokumentert totalinnhold
    sizes({ qty: 1, unit: "l" }, { qty: 1.32, unit: "l" }),
  );
  assert.equal(cmp.unit, "l");
  assert.equal(Math.round(cmp.seUnitNok * 100) / 100, 28.36);
  assert.equal(cmp.savingKr > 0, true);
});

test("pris som allerede gjelder per kg deles ikke på pakningen igjen", () => {
  const no = side({
    price: 150,
    basis: "unit",
    unitPriceUnit: "kg",
  });
  const se = side({
    price: 120,
    currency: "SEK",
    basis: "unit",
    unitPriceUnit: "kg",
  });
  const cmp = comparePair(no, se, sizes({ qty: 2, unit: "kg" }, { qty: 2, unit: "kg" }));
  assert.equal(cmp.unit, "kg");
  assert.equal(cmp.noUnitNok, 150); // ikke 75
  assert.equal(Math.round(cmp.seUnitNok * 100) / 100, 112.31);
  assert.equal(unitDiffText(cmp), "Ca. 37,69 kr lavere per kg i Sverige · 25 %");
});

test("kg og liter sammenlignes aldri", () => {
  const cmp = comparePair(
    side({ price: 30 }),
    side({ price: 30, currency: "SEK" }),
    sizes({ qty: 1, unit: "kg" }, { qty: 1, unit: "l" }),
  );
  assert.equal(cmp.status, "incompatible");
  assert.equal(unitDiffText(cmp), null);
});

test("usikker mengde gir ingen forskjell", () => {
  const cmp = comparePair(
    side({ price: 30 }),
    side({ price: 30, currency: "SEK" }),
    {
      ...sizes({ qty: 1, unit: "kg" }, { qty: 1, unit: "kg" }),
      seUncertain: true,
    },
  );
  assert.equal(cmp.status, "missing");
  assert.equal(unitDiffText(cmp), null);
});

test("Norge kan være billigst, og prosenten bruker norsk enhetspris", () => {
  const no = side({ price: 40 });
  const se = side({ price: 60, currency: "SEK" });
  const size = { qty: 500, unit: "g" };
  const cmp = comparePair(no, se, sizes(size, size));
  assert.equal(cmp.cheaper, "Norge");
  assert.ok(cmp.savingKr < 0);
  assert.equal(
    unitDiffText(cmp),
    "Ca. 32,31 kr lavere per kg i Norge · Sverige 40 % dyrere",
  );
});

test("Norge billigst: prosenten sier at Sverige er dyrere, ikke at Norge er billigere", () => {
  const size = { qty: 1, unit: "kg" };
  const cmp = comparePair(
    side({ price: 100 }),
    // Svensk pris som tilsvarer 150 NOK, altså 50 % over norsk enhetspris.
    side({ price: 150 / (RATE / 100), currency: "SEK" }),
    sizes(size, size),
  );
  assert.equal(cmp.noUnitNok, 100);
  assert.equal(Math.round(cmp.seUnitNok), 150);
  assert.equal(cmp.cheaper, "Norge");
  assert.equal(cmp.savingPct, -50);
  assert.equal(
    unitDiffText(cmp),
    "Ca. 50,00 kr lavere per kg i Norge · Sverige 50 % dyrere",
  );
  assert.doesNotMatch(unitDiffText(cmp), /Norge.*billigere/);
});

test("enhver enhetsforskjell følger sammenligningens status", () => {
  const pair = sizes({ qty: 400, unit: "g" }, { qty: 500, unit: "g" });
  const ok = comparePair(
    side({ price: 64.9 }),
    side({ price: 65, currency: "SEK" }),
    pair,
  );
  // Bekreftet grunnlag har ingen merking.
  assert.equal(unitDiffLine(ok), "Ca. 40,58 kr lavere per kg i Sverige · 25 %");

  const guided = comparePair(
    side({ price: 64.9, daysOld: 10 }),
    side({ price: 65, currency: "SEK" }),
    pair,
  );
  assert.equal(
    unitDiffLine(guided),
    "Veiledende – ikke bekreftet · Ca. 40,58 kr lavere per kg i Sverige · 25 %",
  );

  const demo = comparePair(
    side({ price: 64.9, demo: true }),
    side({ price: 65, currency: "SEK" }),
    pair,
  );
  assert.equal(
    unitDiffLine(demo),
    "Eksempeldata – ikke ekte priser · Ca. 40,58 kr lavere per kg i Sverige · 25 %",
  );
});

test("veiledende merkes også når Norge er billigst eller enhetsprisene er like", () => {
  const size = { qty: 1, unit: "kg" };
  const norwayCheapest = comparePair(
    side({ price: 100, daysOld: 12 }),
    side({ price: 150 / (RATE / 100), currency: "SEK" }),
    sizes(size, size),
  );
  assert.equal(norwayCheapest.status, "guided");
  assert.equal(
    unitDiffLine(norwayCheapest),
    "Veiledende – ikke bekreftet · Ca. 50,00 kr lavere per kg i Norge · Sverige 50 % dyrere",
  );

  const samePrice = comparePair(
    side({ price: 100, daysOld: 12 }),
    side({ price: 100 / (RATE / 100), currency: "SEK" }),
    sizes(size, size),
  );
  assert.equal(samePrice.status, "guided");
  assert.equal(samePrice.sameUnitPrice, true);
  assert.equal(
    unitDiffLine(samePrice),
    "Veiledende – ikke bekreftet · Samme enhetspris",
  );
});

test("veiledende og eksempeldata blir aldri bekreftet", () => {
  const guided = comparePair(
    side({ price: 64.9, daysOld: 10 }),
    side({ price: 65, currency: "SEK" }),
    sizes({ qty: 400, unit: "g" }, { qty: 500, unit: "g" }),
  );
  assert.equal(guided.status, "guided");
  assert.equal(unitDiffText(guided), "Ca. 40,58 kr lavere per kg i Sverige · 25 %");

  const demo = comparePair(
    side({ price: 64.9, demo: true }),
    side({ price: 65, currency: "SEK" }),
    sizes({ qty: 400, unit: "g" }, { qty: 500, unit: "g" }),
  );
  assert.equal(demo.status, "demo");
});

test("svensk enhetspris merkes som omregnet", () => {
  assert.equal(formatUnitPrice(162.25, "kg"), "162,25 kr/kg");
  assert.equal(
    formatUnitPrice(121.667, "kg", { approximate: true }),
    "ca. 121,67 kr/kg",
  );
  assert.equal(formatUnitPrice(null, "kg"), null);
});

test("enhetsprisene vises side ved side i NOK", () => {
  const no = side({ price: 64.9 });
  const se = side({ price: 65, currency: "SEK" });
  const sizesPair = sizes({ qty: 400, unit: "g" }, { qty: 500, unit: "g" });
  assert.deepEqual(
    { unit: pairUnitPrices(no, se, sizesPair).unit },
    { unit: "kg" },
  );
  assert.equal(
    sideUnitPrice(75, { price: 75, price_basis: "unit", unit_price_unit: "kg" }, { qty: 2, unit: "kg" })
      .value,
    75,
  );
});