import test from "node:test";
import assert from "node:assert/strict";
import { parsePackage } from "../base44/shared/norwegian.ts";
const formats = ["10x5,7g", "10×5,7g", "10 × 5,7 g", "10 x5,7 g", "10× 5,7g"];
const url = "https://meny.no/varer/drikke/kaffe/kaffekapsler/test-1234567890123";
for (const format of formats) {
  test(`${format}: vanlig multiplikasjon gir 57 g uten MENY-tvetydighet`, () => {
    assert.equal(parsePackage("Kaffekapsler", format).quantity, 57);
  });
  test(`${format}: MENY krever dokumentert nettomengde, ikke mellomrom`, () => {
    const p = parsePackage("Kaffekapsler", format, { url });
    assert.equal(p.package_uncertain, true);
    assert.equal(p.quantity, null);
  });
  test(`${format}: dokumentert nettovekt 57 g gir 57 g`, () => {
    assert.equal(parsePackage("Kaffekapsler", format, { url, description: "Nettovekt 57 g" }).quantity, 57);
  });
  test(`${format}: motstridende nettovekt avvises`, () => {
    assert.equal(parsePackage("Kaffekapsler", format, { url, description: "Netto 50 g" }).package_uncertain, true);
  });
}
for (const format of ["10x57g", "10×57g", "10 × 57 g", "57 g x 10"]) {
  test(`${format}: MENY-pakkebetegnelse krever netto, likt for alle formater`, () => {
    assert.equal(parsePackage("Kaffekapsler", format, { url }).package_uncertain, true);
    assert.equal(parsePackage("Kaffekapsler", format, { url, description: "Nettomengde 57 g" }).quantity, 57);
  });
}
test("ingen vektgrense eller romslig toleranse skjuler motsigelser", () => {
  for (const weight of [2, 20, 25, 50, 57, 500]) {
    assert.equal(parsePackage("Kaffekapsler", `10x${weight}g`, { url }).package_uncertain, true);
    assert.equal(parsePackage("Kaffekapsler", `10x${weight}g`, { url, description: `Netto ${weight} g` }).quantity, weight);
  }
  assert.equal(parsePackage("Kaffekapsler", "10x5,7g", { url, description: "Netto 55 g" }).package_uncertain, true);
  assert.equal(parsePackage("Kaffekapsler", "10x5,7g", { url, description: "Netto 57 g. Nettovekt 50 g" }).package_uncertain, true);
});
test("nettovekt oppgitt i kg sammenlignes i samme enhet", () => {
  assert.equal(parsePackage("Tabletter", "10 × 50 g", { url, description: "Netto: 0,5 kg" }).quantity, 500);
});