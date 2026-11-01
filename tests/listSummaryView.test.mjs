import test from "node:test";
import assert from "node:assert/strict";
import { comparisonView, nokText } from "../src/lib/listSummaryView.js";

// Byggeren får ferdig summerte tall fra savingTotals og formulerer dem. Testene
// dekker de seks tilstandene visningen må kunne stå i.
test("Sverige billigst: hovedtallet sier hvor mye lavere prisen er i Sverige", () => {
  const view = comparisonView({ saving: 34.5, count: 3, total: 5 });
  assert.equal(view.hasBasis, true);
  assert.equal(view.headline, "Ca. 34,50 NOK lavere i Sverige");
  assert.equal(view.coverage, "3 av 5 varer inngår i sammenligningen");
  assert.equal(view.equal, false);
});

test("Norge billigst: samme beløp, men retningen snur uten minustegn", () => {
  const view = comparisonView({ saving: -34.5, count: 2, total: 5 });
  assert.equal(view.headline, "Ca. 34,50 NOK lavere i Norge");
  assert.equal(view.amount, "34,50 NOK");
  assert.doesNotMatch(view.headline, /-/);
  assert.equal(view.coverage, "2 av 5 varer inngår i sammenligningen");
});

test("lik pris sies rett ut, uten beløp og uten prosent", () => {
  const view = comparisonView({ saving: 0, count: 4, total: 4 });
  assert.equal(view.headline, "Samme pris for valgt mengde");
  assert.equal(view.amount, null);
  assert.equal(view.equal, true);
  assert.doesNotMatch(view.headline, /NOK/);
});

test("manglende grunnlag vises aldri som null", () => {
  const view = comparisonView({ saving: null, count: 0, total: 3 });
  assert.equal(view.hasBasis, false);
  assert.equal(view.amount, null);
  assert.equal(view.headline, "Prisforskjellen kan ikke beregnes ennå");
  assert.equal(view.coverage, "0 av 3 varer inngår i sammenligningen");
  assert.doesNotMatch(view.headline, /NOK|0,00|\bnull\b/);
  // Også når summeringen ikke har noe tall: ingen sum på skjermen.
  const missing = comparisonView({ count: 0, total: 3 });
  assert.equal(missing.headline, view.headline);
  assert.equal(missing.coverage, view.coverage);
});

test("blandet prisdekning: antallet er sammenligningen, ikke svensk dekning", () => {
  const view = comparisonView({ saving: -7, count: 2, total: 6 });
  assert.equal(view.coverage, "2 av 6 varer inngår i sammenligningen");
  assert.equal(view.headline, "Ca. 7,00 NOK lavere i Norge");
});

test("entallet varer bøyes riktig", () => {
  assert.equal(
    comparisonView({ saving: 1, count: 1, total: 1 }).coverage,
    "1 av 1 vare inngår i sammenligningen",
  );
  assert.equal(
    comparisonView({ saving: null, count: 0, total: 1 }).coverage,
    "0 av 1 vare inngår i sammenligningen",
  );
});

test("beløp skrives i NOK med norsk desimalskilletegn", () => {
  assert.equal(nokText(34.5), "34,50 NOK");
  assert.equal(nokText(-34.5), "34,50 NOK");
  assert.equal(nokText(1000), "1\u00a0000,00 NOK");
  assert.equal(nokText(null), null);
});