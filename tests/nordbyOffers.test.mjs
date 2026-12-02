import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { load } from "cheerio";
import {
  parseSwedishOffers,
  SWEDISH_OFFER_SOURCES,
} from "../base44/shared/swedishOfferParsing.js";
import { perPackagePrice } from "../base44/shared/pricePolicy.js";
import { page, offerCard } from "./helpers.mjs";

// Regresjon for de to Nordby-kortene som ga «ukjent prisformat»: de oppgir
// flerkjøpet i selve prisfeltet («2 for 50») i en <p>, ikke som hele kroner +
// øre i en <span>. Fixturen gjengir den ekte siden 29.10.2026, med samme
// kortrekkefølge: kort 1 = Gryteretter, kort 7 = Super Crunch, kort 9 = annonse
// uten pris.
const fixture = readFileSync(
  new URL("./fixtures/nordby-ukens-tilbud.html", import.meta.url),
  "utf8",
);
const now = new Date("2026-10-29T12:00:00Z");
const source = SWEDISH_OFFER_SOURCES[0];
const parse = (html) => parseSwedishOffers(html, source, load, now);

const bundleCard = (
  priceText,
  { name = "Testflerkjøp", description = "Testmerke, pr stk" } = {},
) =>
  `<article><div><h3>${name}</h3><p class="text-lg mb-4">${description}</p><p class="text-red-700 text-[4.375rem]">${priceText}</p></div></article>`;

test("de to Nordby-kortene importeres som flerkjøp, ikke som ukjent format", () => {
  const { offers, warnings, valid_until } = parse(fixture);
  const byName = Object.fromEntries(offers.map((o) => [o.name, o]));

  // Kort 1: Toro gryteretter, «2 for 50» – totalpris 50 SEK for to pakker.
  const gryteretter = byName["Gryteretter"];
  assert.ok(gryteretter, "kort 1 skal importeres");
  assert.equal(gryteretter.price, 50);
  assert.equal(gryteretter.price_basis, "bundle");
  assert.equal(gryteretter.price_type, "multiprice");
  assert.equal(gryteretter.min_packages, 2);
  assert.equal(gryteretter.quantity, null, "pakningsmengde er ikke oppgitt");
  assert.equal(gryteretter.unit, null);
  assert.equal(gryteretter.membership_required, false);
  assert.equal(gryteretter.deposit_extra, false, "kilden oppgir ingen pant");
  assert.equal(gryteretter.valid_until, "2026-11-01");
  assert.equal(gryteretter.source_url, "https://www.nordbysupermarket.se/ukens-tilbud");
  assert.equal(
    perPackagePrice({ ...gryteretter, source: "store_offers" }),
    25,
    "50 SEK for to pakker er 25 SEK per pakke",
  );

  // Kort 7: Aviko Super Crunch, «2 for 50», pakningsstørrelse oppgitt som intervall.
  const superCrunch = byName["Super Crunch"];
  assert.ok(superCrunch, "kort 7 skal importeres");
  assert.equal(superCrunch.price, 50);
  assert.equal(superCrunch.price_basis, "bundle");
  assert.equal(superCrunch.price_type, "multiprice");
  assert.equal(superCrunch.min_packages, 2);
  assert.equal(superCrunch.is_variant_group, true);
  assert.equal(superCrunch.quantity, null, "650–750 g er et intervall");
  assert.equal(perPackagePrice({ ...superCrunch, source: "store_offers" }), 25);
  assert.equal(superCrunch.deposit_extra, false);
  assert.notEqual(gryteretter.source_id, superCrunch.source_id);

  // Bare annonsekortet uten pris skal varsles; de to salgskortene er borte fra advarslene.
  assert.deepEqual(warnings, ["Kort 9: ukjent prisformat"]);
  assert.equal(offers.length, 8);
  assert.equal(valid_until, "2026-11-01");
});

test("flerkjøp i prisfeltet endrer ikke de øvrige kortene", () => {
  const { offers } = parse(fixture);
  const byName = Object.fromEntries(offers.map((o) => [o.name, o]));

  // Uendret: kroner + øre med PR KG.
  assert.equal(byName["Indrefilet av svin"].price, 79.95);
  assert.equal(byName["Indrefilet av svin"].price_basis, "unit");
  assert.equal(byName["Høyrygg"].price, 129.95);

  // Uendret: pakningsmengde fra beskrivelsen.
  assert.equal(byName["Kyllingbrystfilet"].quantity, 2);
  assert.equal(byName["Kyllingbrystfilet"].unit, "kg");

  // Uendret: appdeal gir medlemskrav og maksgrense.
  assert.equal(byName["Brie"].price_type, "member");
  assert.equal(byName["Brie"].membership_required, true);
  assert.equal(byName["Brie"].max_packages, 2);

  // Uendret: flerkjøp fra beskrivelsen («3 brett for») er fortsatt bundle.
  const cola = byName["Coca-Cola / Cola-Cola Zero Sugar"];
  assert.equal(cola.price, 269.95);
  assert.equal(cola.price_basis, "bundle");
  assert.equal(cola.min_packages, 3);
  assert.equal(cola.quantity, 7.92);
});

test("flerkjøp i prisfeltet gir samme resultat hver gang", () => {
  const first = parse(fixture).offers.find((o) => o.name === "Gryteretter");
  const second = parse(fixture).offers.find((o) => o.name === "Gryteretter");
  assert.equal(first.source_id, second.source_id);
  assert.deepEqual(first, second);
});

test("tvetydige eller ukjente prisformat varsles fortsatt", () => {
  const ambiguous = [
    "2 for 50 kr", // valuta i prisfeltet
    "2 for", // mangler beløp
    "2 för 50:-", // svensk format vi ikke dokumenterer
    "två för 50", // tall skrevet med ord
    "50", // kroner uten øre og uten nabo-div
    "Se butikken", // informasjon uten pris
  ];
  for (const priceText of ambiguous) {
    const { offers, warnings } = parse(page([offerCard(), bundleCard(priceText)]));
    assert.equal(offers.length, 1, `skal ikke importere «${priceText}»`);
    assert.deepEqual(warnings, ["Kort 2: ukjent prisformat"], `prisformat «${priceText}»`);
  }
});

test("flerkjøp i prisfeltet krever både antall og totalpris", () => {
  const two = parse(page([bundleCard("2 for 50")])).offers[0];
  assert.equal(two.price, 50);
  assert.equal(two.min_packages, 2);
  assert.equal(two.price_basis, "bundle");

  const three = parse(page([bundleCard("3 for 100")])).offers[0];
  assert.equal(three.price, 100);
  assert.equal(three.min_packages, 3);
  assert.equal(perPackagePrice({ ...three, source: "store_offers" }), 33.333333333333336);
});

test("flerkjøp med eksplisitt hevede øretall beholder totalpris og antall", () => {
  for (const text of ["3 for 49⁹⁵", "3 for 49<sup>95</sup>"]) {
    const { offers, warnings } = parse(page([offerCard(), bundleCard(text)]));
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 2);
    const offer = offers[1];
    assert.equal(offer.price, 49.95);
    assert.equal(offer.min_packages, 3);
    assert.equal(offer.price_basis, "bundle");
    assert.equal(offer.price_type, "multiprice");
    assert.ok(Math.abs(perPackagePrice({ ...offer, source: "store_offers" }) - 16.65) < 1e-9);
  }
});

test("ufullstendige hevede øretall blir ikke gjettet", () => {
  for (const text of ["3 for 49⁹", "3 for 49<sup>9</sup>", "3 for 49<sup>95</sup><sup>00</sup>"]) {
    const { offers, warnings } = parse(page([offerCard(), bundleCard(text)]));
    assert.equal(offers.length, 1);
    assert.deepEqual(warnings, ["Kort 2: ukjent prisformat"]);
  }
});

test("MaxiMat Nordby: rapportert sildetilbud 3 for 49,95 gir 66,60 SEK/kg", () => {
  // Syntetisk fixture basert på rapportert synlig tekst 02.12.2026.
  // Ikke en kopi av butikkens rå HTML; den må fortsatt verifiseres.
  for (const text of ["3 for 49⁹⁵", "3 for 49<sup>95</sup>", "3 for 49,95"]) {
    const { offers, warnings } = parseSwedishOffers(
      page([bundleCard(text, {
        name: "Sild i glass",
        description: "Klädesholmen, 250 g, flere smaker",
      })], "6. desember 2026"),
      SWEDISH_OFFER_SOURCES[1],
      load,
      new Date("2026-12-02T12:00:00Z"),
    );
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 1);
    const offer = offers[0];
    assert.equal(offer.name, "Sild i glass");
    assert.equal(offer.price, 49.95);
    assert.equal(offer.quantity, 250);
    assert.equal(offer.unit, "g");
    assert.equal(offer.min_packages, 3);
    assert.equal(offer.valid_until, "2026-12-06");
    assert.ok(Math.abs(perPackagePrice({ ...offer, source: "store_offers" }) / 0.25 - 66.60) < 1e-9);
  }
});

test("MaxiMat Nordby 02.12.2026: faktisk prisfelt fra kort 9", () => {
  // Prisfelt og produkttekst fra brukerens lagrede kildekode.
  // Urelatert markup og bilder utelatt.
  const html = `<main><p>Tilbudene gjelder t.o.m. søndag 06. desember</p>
    <article><div class="px-4 py-6 h-full flex flex-col justify-between">
      <h3 class="text-center mb-1 text-2xl md:text-3xl tracking-normal leading-none font-bold">Sild i glass</h3>
      <p class="text-center text-lg tracking-normal leading-none mb-4">Klädesholmen, 250 g, flere smaker</p>
      <p class="text-red-700 text-center text-[4.375rem] font-extrabold tracking-normal leading-none">3 for 49⁹⁵</p>
    </div></article></main>`;
  const { offers, warnings } = parseSwedishOffers(html, SWEDISH_OFFER_SOURCES[1], load, new Date("2026-12-02T12:00:00Z"));
  assert.deepEqual(warnings, []);
  assert.equal(offers.length, 1);
  assert.equal(offers[0].price, 49.95);
  assert.equal(offers[0].min_packages, 3);
  assert.equal(offers[0].quantity, 250);
  assert.equal(offers[0].price_basis, "bundle");
  assert.equal(offers[0].valid_until, "2026-12-06");
});
