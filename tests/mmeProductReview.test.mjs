import test from "node:test";
import assert from "node:assert/strict";
import { reviewMmeProduct, MME_PRODUCT_EVIDENCE } from "../base44/shared/mmeProductReview.js";

// Navn, GTIN og mengdekonflikter bygger på lesekontrollen 02.11.2026.
// Ingen priser eller appdatabase inngår i denne fixturen.
const samples = [
  ["hipp_1", "Modersmjölksersättning Combiotik 1 pulver Ekologisk 600g", "Hipp", 4651],
  ["hipp_2", "Tillskottsnäring Combiotik 2 pulver Från 6m Ekologisk 600g", "Hipp", 4478],
  ["nan_1", "NAN Pro 1 0m 800g", "Nestle", 6200],
  ["nan_2", "NAN Pro 2 6m 800g", "Nestle", 6200],
].map(([key, name, brand, amount]) => ({ key, row: {
  name, brand, gtin: MME_PRODUCT_EVIDENCE[key].gtin,
  amount_reported: amount, unit_reported: "ml", package_label: `${amount} ml`,
  form_reported: key.startsWith("hipp") ? "powder" : "unknown",
  currency_reported: null, country_reported: null,
} }));
const nan = (patch = {}) => ({ ...samples[2].row, ...patch });

test("fire konkrete GTIN-spor gir dokumentert tørrvekt uten å endre råfeltene", () => {
  for (const { key, row } of samples) {
    const before = structuredClone(row);
    const result = reviewMmeProduct(row, key);
    assert.equal(result.identity_status, "documented_sku");
    assert.equal(result.dry_weight_g, key.startsWith("hipp") ? 600 : 800);
    assert.equal(result.dry_weight_basis, "linked_gtin_evidence");
    assert.equal(result.reported_amount_role, "volume_not_used_as_powder_weight");
    assert.match(result.evidence.evidence_url, /^https:\/\/www\.apotea\.se\//);
    assert.equal(result.evidence.checked_on, "2026-11-02");
    assert.deepEqual(row, before);
    assert.equal(result.can_compare, false);
    assert.equal(result.can_import, false);
    assert.equal(result.requires_market_pair_review, true);
  }
});

test("gram og kg kan bekrefte samme dokumenterte tørrvekt", () => {
  for (const [amount, unit] of [[800, "g"], [0.8, "kg"], ["0,8", "kg"]]) {
    const result = reviewMmeProduct(nan({ amount_reported: amount, unit_reported: unit }), "nan_1");
    assert.equal(result.identity_status, "documented_sku");
    assert.equal(result.dry_weight_g, 800);
  }
});

test("ukjent eller manglende strekkode får aldri tørrvekt fra navnet alene", () => {
  for (const gtin of [null, "", "1234567890123", "84452903828250"]) {
    const result = reviewMmeProduct(nan({ gtin }), "nan_1");
    assert.equal(result.identity_status, "not_documented");
    assert.equal(result.dry_weight_g, null);
    assert.equal(result.form_from_evidence, null);
  }
});

test("GTIN-14 med innledende null er samme kode, ikke et løst prefikstreff", () => {
  const result = reviewMmeProduct(nan({ gtin: "08445290382825" }), "nan_1");
  assert.equal(result.gtin_matches_evidence, true);
  assert.equal(result.dry_weight_g, 800);
});

test("en kjent kode overstyrer ikke 1200 g, ugyldig mengde eller annen pakning i navnet", () => {
  for (const patch of [
    { amount_reported: 1200, unit_reported: "g" },
    { amount_reported: "bad", unit_reported: "g" },
    { name: "NAN PRO 1 pulver 1200g" },
    { package_label: "1.2 kg" },
  ]) {
    const result = reviewMmeProduct(nan(patch), "nan_1");
    assert.equal(result.identity_status, "conflict");
    assert.equal(result.dry_weight_g, null);
    assert.ok(result.issues.includes("reported_dry_weight_conflict"));
  }
});

test("flerpakning blir ikke én boks selv om tørrvekten ellers ser riktig ut", () => {
  for (const patch of [
    { name: "NAN PRO 1 2 × 400 g" },
    { name: "NAN PRO 1 800g 2-pack" },
    { name: "NAN PRO 1 800g", amount_reported: 6, unit_reported: "st" },
  ]) {
    const result = reviewMmeProduct(nan(patch), "nan_1");
    assert.equal(result.dry_weight_g, null);
    assert.ok(result.issues.includes("multipack_not_documented_for_target"));
  }
});

test("drikkeklare og HA-varianter sperres selv med målvarens strekkode", () => {
  for (const suffix of ["drf", "drickfärdig", "pulver drickfärdig", "HA &", "Sensilac", "Supreme", "laktosfri", "mjölkfri"]) {
    const result = reviewMmeProduct(nan({ name: `NAN PRO 1 ${suffix}` }), "nan_1");
    assert.equal(result.identity_status, "conflict");
    assert.equal(result.dry_weight_g, null);
  }
});

test("ulik serie, merke, trinn eller oppgitt land overstyres aldri av GTIN", () => {
  for (const patch of [
    { name: "NAN PRO 2 pulver" }, { name: "NAN SENSILAC 1 pulver" },
    { brand: "Semper" }, { country_reported: "NO" },
  ]) {
    const result = reviewMmeProduct(nan(patch), "nan_1");
    assert.equal(result.identity_status, "conflict");
    assert.equal(result.dry_weight_g, null);
  }
});

test("1,2 kg-SKU og ukjente mål løftes ikke til den dokumenterte 800 g-varen", () => {
  const result = reviewMmeProduct(nan({ gtin: "8445290650030", name: "Nan Pro2 Tillskottsnäring",
    amount_reported: 1200, unit_reported: "g", package_label: "1.2kg" }), "nan_2");
  assert.equal(result.dry_weight_g, null);
  assert.equal(result.gtin_matches_evidence, false);
  for (const key of ["unknown", "__proto__", "constructor", null])
    assert.equal(reviewMmeProduct(nan(), key).evidence, null);
});

test("kjedeland fyller ikke inn valuta; bare uttrykkelig SEK blir reported_sek", () => {
  for (const currency of [null, "", "NOK", "EUR", "SEK", " sek "]) {
    const row = nan({ currency_reported: currency, country_reported: "SE", chain: "ica" });
    const result = reviewMmeProduct(row, "nan_1");
    const sek = typeof currency === "string" && currency.trim().toUpperCase() === "SEK";
    assert.equal(result.currency_code, sek ? "SEK" : null);
    assert.equal(result.currency_status, sek ? "reported_sek" : currency ? "unexpected" : "missing");
    assert.equal(result.can_compare, false);
  }
});
