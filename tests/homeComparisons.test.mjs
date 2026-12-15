import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFrontPageCards,
  homeCardView,
} from "../src/lib/frontPageComparisons.js";
import { rateRow } from "./helpers.mjs";

const DAY = 86400000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();
const dateIn = (days) =>
  new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

// Kurs 93,58 per 100 SEK gjør 1 SEK ≈ 0,9358 kr, som i produksjon. Kursdatoen
// er alltid i dag, slik at testen ikke avhenger av kjøredato.
const RATE = rateRow(93.58);

// Koblingene er ikke låst på forsiden lenger; testene bruker de samme
// dokumenterte parene som tidligere var fastsatt.
const KJOTT = "6ae3420838179ffc3980ba73";
const BACON = "6ae3420838179ffc3980ba77";
const BARILLA = "6ae3416e0b261eff03ba6f7a";
const MUTTI = "6ae3416e0b261eff03ba6f79";
const BRIE = "6ae3420838179ffc3980ba7b";

const sekNok = (sek) => (sek * RATE.rate) / 100;
const close = (actual, expected, eps = 0.011) =>
  assert.ok(
    Math.abs(actual - expected) < eps,
    `forventet ${expected}, fikk ${actual}`,
  );

const product = (over) => ({
  quantity: 400,
  unit: "g",
  package_label: "400 g",
  package_uncertain: false,
  ...over,
});

const obs = (over) => ({
  price_type: "regular",
  is_current: true,
  confirmed_at: daysAgo(1),
  ...over,
});

const PRODUCTS = {
  no_kjott: product({
    id: "no_kjott",
    name: "Kjøttdeig 14% Fett",
    brand: "First price",
    barcode: "7035620041709",
    country: "NO",
    source: "meny",
    category: "Kjøtt",
  }),
  se_kjott: product({
    id: "se_kjott",
    name: "Nötfärs 12%",
    brand: "Scan",
    barcode: "7300206530008",
    quantity: 500,
    package_label: "500 g",
    country: "SE",
    source: "primat",
    category: "Kött",
  }),
  no_bacon: product({
    id: "no_bacon",
    name: "Stjernebacon",
    brand: "Gilde",
    barcode: "7037204303258",
    quantity: 140,
    package_label: "140 g",
    country: "NO",
    source: "meny",
    category: "Pålegg & frokost",
  }),
  se_bacon: product({
    id: "se_bacon",
    name: "Bacon",
    brand: "Tulip",
    barcode: null,
    quantity: 625,
    package_label: "5x125 g",
    country: "SE",
    source: "store_offers",
    category: "meat",
  }),
  no_barilla: product({
    id: "no_barilla",
    name: "Classico",
    brand: "Barilla",
    barcode: "8076809523561",
    country: "NO",
    source: "meny",
    category: "Middagstilbehør",
  }),
  se_barilla: product({
    id: "se_barilla",
    name: "Pastasås Classico",
    brand: "Barilla",
    barcode: "8076809523561",
    country: "SE",
    source: "primat",
    category: "Skafferi",
  }),
  no_mutti: product({
    id: "no_mutti",
    name: "Pastasaus",
    brand: "Mutti",
    barcode: "8005110004704",
    country: "NO",
    source: "meny",
    category: "Middagstilbehør",
  }),
  se_mutti: product({
    id: "se_mutti",
    name: "Pastasås Bolognese",
    brand: "Mutti",
    barcode: "8005110004704",
    country: "SE",
    source: "primat",
    category: "Skafferi",
  }),
};

const MATCHES = [
  { id: KJOTT, no_product_id: "no_kjott", se_product_id: "se_kjott", status: "approved" },
  { id: BACON, no_product_id: "no_bacon", se_product_id: "se_bacon", status: "approved" },
  { id: BARILLA, no_product_id: "no_barilla", se_product_id: "se_barilla", status: "approved" },
  { id: MUTTI, no_product_id: "no_mutti", se_product_id: "se_mutti", status: "approved" },
  { id: BRIE, no_product_id: "no_brie", se_product_id: "se_brie", status: "pending" },
];

function observations({ baconUntil = dateIn(3), kjottAge = 1, barillaMember = false } = {}) {
  const list = [
    obs({ id: "o1", product_id: "no_kjott", store_name: "MENY (nettbutikk)", store_country: "NO", channel: "online", source: "meny", price: 64.9, currency: "NOK", confirmed_at: daysAgo(kjottAge) }),
    obs({ id: "o2", product_id: "se_kjott", store_name: "Coop", store_chain: "coop", store_country: "SE", channel: "store", source: "primat", price: 65, currency: "SEK", location_verified: false, confirmed_at: daysAgo(kjottAge) }),
    obs({ id: "o3", product_id: "no_bacon", store_name: "MENY (nettbutikk)", store_country: "NO", channel: "online", source: "meny", price: 43.9, currency: "NOK" }),
    obs({ id: "o4", product_id: "se_bacon", store_name: "MaxiMat Svinesund", store_chain: "maximat", store_country: "SE", channel: "store", source: "store_offers", price_type: "offer", price: 59.95, currency: "SEK", valid_until: baconUntil, location_verified: true }),
    obs({ id: "o5", product_id: "no_barilla", store_name: "MENY (nettbutikk)", store_country: "NO", channel: "online", source: "meny", price: 34.5, currency: "NOK" }),
    obs({ id: "o6", product_id: "se_barilla", store_name: "ICA", store_chain: "ica", store_country: "SE", channel: "store", source: "primat", price: 20.95, currency: "SEK", location_verified: false }),
    obs({ id: "o7", product_id: "se_barilla", store_name: "ICA", store_chain: "ica", store_country: "SE", channel: "store", source: "primat", price_type: "multiprice", price: 15, min_packages: 2, currency: "SEK", location_verified: false }),
    obs({ id: "o8", product_id: "no_mutti", store_name: "MENY (nettbutikk)", store_country: "NO", channel: "online", source: "meny", price: 30, currency: "NOK" }),
    obs({ id: "o9", product_id: "se_mutti", store_name: "Coop", store_chain: "coop", store_country: "SE", channel: "store", source: "primat", price: 29.29, currency: "SEK", location_verified: false }),
  ];
  if (!barillaMember) return list;
  // Bare medlemspris på svensk side: prisen er betinget, ikke bekreftet.
  return [
    ...list.filter((o) => !["o6", "o7"].includes(o.id)),
    obs({ id: "o6m", product_id: "se_barilla", store_name: "ICA", store_chain: "ica", store_country: "SE", channel: "store", source: "primat", price_type: "member", membership_required: true, price: 18, currency: "SEK", location_verified: false }),
  ];
}

const cards = (options) =>
  buildFrontPageCards(MATCHES, PRODUCTS, observations(options), RATE);

const byId = (list, id) => list.find((c) => c.match_id === id);

test("Forsiden viser alle godkjente par med en beregnet forskjell, aldri Brie", () => {
  const list = cards();
  assert.equal(list.length, 4);
  assert.deepEqual(
    list.map((c) => c.match_id).sort(),
    [KJOTT, BACON, BARILLA, MUTTI].sort(),
  );
  assert.ok(!byId(list, BRIE));
  // Bekreftede forskjeller sorteres foran veiledende og betingede.
  assert.equal(list[0].price.status, "confirmed");
});

test("Forsiden er datadrevet: et nytt godkjent par kommer inn uten kodeliste", () => {
  const extra = {
    id: "ny_kobling",
    no_product_id: "no_barilla",
    se_product_id: "se_mutti",
    status: "approved",
  };
  const list = buildFrontPageCards(
    [...MATCHES, extra],
    PRODUCTS,
    observations(),
    RATE,
  );
  // Ett kort per norsk vare: Barilla har allerede et kort, så det nye paret
  // erstatter bare hvis det er mer troverdig eller sparer mer.
  assert.equal(list.length, 4);
  assert.ok(list.some((c) => c.match_id === BARILLA || c.match_id === "ny_kobling"));
});

test("Pending par gir aldri kort på forsiden", () => {
  const pending = MATCHES.map((m) =>
    m.status === "approved" ? { ...m, status: "pending" } : m,
  );
  const list = buildFrontPageCards(
    pending,
    PRODUCTS,
    observations(),
    RATE,
  );
  assert.equal(list.length, 0);
});

test("Kjøttdeig: tilsvarende vare med synlig fettforskjell og kr/kg som hovedmål", () => {
  const card = byId(cards(), KJOTT);
  assert.equal(card.pair.kind, "similar");
  assert.equal(card.pair.label, "Tilsvarende vare");
  assert.equal(card.pair.mismatch, false);
  assert.match(card.view.pairText, /Fettinnhold 14 % mot 12 %/);
  assert.match(card.view.pairText, /Pakning 400 g mot 500 g/);
  // Merket står på hver side, så det gjentas ikke i vurderingsteksten.
  assert.doesNotMatch(card.view.pairText, /Ulikt merke/);

  // Ulike pakninger: enhetspris er hovedsammenligningen.
  assert.equal(card.view.unitMain, true);
  assert.equal(card.view.no.unit, "kg");
  close(card.view.no.unitValue, 64.9 / 0.4);
  close(card.view.se.unitValue, sekNok(65) / 0.5);
  assert.match(card.view.basis, /per kg/);
  assert.match(card.view.basis, /norsk enhetspris som grunnlag/);
  assert.match(
    card.view.diffText,
    /lavere per kg i Sverige · 25 %$/,
  );

  // Begge sider i NOK; bare den svenske er omregnet og merket ca.
  assert.equal(card.view.no.nok.toFixed(2), "64.90");
  close(card.view.se.nok, sekNok(65));
  assert.equal(card.view.se.original, "65,00 SEK");
  assert.equal(card.view.no.approximated, false);
  assert.equal(card.view.se.approximated, true);
  assert.equal(card.view.saving.cheaper, "Sverige");
  // Hovedtallet er per kg, regnet før avrunding – ikke 400 g-pakken.
  close(card.view.saving.kr, 64.9 / 0.4 - sekNok(65) / 0.5);
});

test("Kjøttdeig viser faktisk pakningsstørrelse og pakkepris på begge sider", () => {
  const card = byId(cards(), KJOTT);
  assert.equal(card.view.no.packageLabel, "400 g");
  assert.equal(card.view.se.packageLabel, "500 g");
  assert.equal(card.view.no.nok.toFixed(2), "64.90");
  close(card.view.se.nok, sekNok(65));
});

test("Identiske varer beholder identisk-merking, og ordinær pris velges foran flerkjøp", () => {
  const list = cards();
  const barilla = byId(list, BARILLA);
  const mutti = byId(list, MUTTI);
  assert.equal(barilla.pair.kind, "identical");
  assert.equal(barilla.pair.label, "Identisk vare");
  assert.equal(mutti.pair.kind, "identical");
  assert.equal(mutti.pair.mismatch, false);
  // Identiske varer har ingen forskjeller å gjenta på kortet; GTIN ligger i
  // produktdetaljene.
  assert.equal(mutti.view.pairText, "");
  assert.equal(mutti.noSide.product.barcode, mutti.seSide.product.barcode);

  // ICA 20,95 (ordinær) brukes – ikke 15 SEK flerkjøp.
  assert.equal(barilla.seSide.primary.obs.price, 20.95);
  close(barilla.view.se.nok, sekNok(20.95));
  // Også like pakninger sammenlignes per enhet.
  assert.match(barilla.view.basis, /per kg/);
  assert.equal(barilla.view.unitMain, true);
});

test("Bacon bruker det dokumenterte tilbudet mens det er gyldig", () => {
  const card = byId(cards(), BACON);
  assert.equal(card.view.se.priceLabel, "Tilbudspris");
  assert.equal(card.view.se.validUntil, dateIn(3));
  assert.equal(card.view.se.hasRegular, false);
  assert.equal(card.view.no.hasRegular, true);
  assert.equal(card.pair.kind, "similar");
  assert.equal(card.view.unitMain, true);
  assert.equal(card.view.saving.cheaper, "Sverige");
});

test("Utløpt tilbud uten annen brukbar pris fjerner prisforskjellen automatisk", () => {
  const list = cards({ baconUntil: dateIn(-2) });
  const bacon = byId(list, BACON);
  assert.equal(bacon, undefined);
  assert.equal(list.length, 3);
  assert.ok(list.every((c) => c.view.saving && c.view.saving.kr > 0));
});

test("Veiledende priser viser forskjellen, men alltid med veiledende-merking", () => {
  const list = buildFrontPageCards(
    MATCHES,
    PRODUCTS,
    observations({ kjottAge: 10 }),
    RATE,
  );
  const kjott = byId(list, KJOTT);
  assert.equal(kjott.price.status, "guided");
  assert.match(kjott.view.diffText, /lavere per kg i Sverige/);
  assert.equal(
    kjott.view.status.label,
    "Veiledende prisforskjell – ikke bekreftet",
  );
  assert.equal(kjott.ready, false);
});

test("Kildemerking: norsk referansepris, navngitt svensk butikk og kjedereferanse", () => {
  const list = cards();
  const kjott = byId(list, KJOTT);
  // Den norske siden navngir ikke butikkjeden; kilden ligger i detaljene.
  assert.equal(kjott.view.no.sourceLabel, "Norsk referansepris");
  assert.equal(kjott.view.no.storeLine, null);
  assert.doesNotMatch(JSON.stringify(kjott.view.no), /MENY/);
  // Svensk kjedepris uten dokumentert sted er en kjedereferanse, med navn.
  assert.equal(kjott.view.se.sourceLabel, "Svensk kjede-/referansepris");
  assert.equal(kjott.view.se.storeLine, "Coop – kjedereferanse");
  assert.equal(kjott.view.se.storeLine.includes("dokumentert"), false);
  // Dokumentert butikkpris navngir butikken og merkes som dokumentert lokal pris.
  const bacon = byId(list, BACON);
  assert.equal(bacon.view.se.sourceLabel, "Dokumentert butikkpris");
  assert.equal(bacon.view.se.storeLine, "MaxiMat Svinesund · dokumentert butikkpris");
  assert.equal(bacon.view.se.original, "59,95 SEK");
});

test("Kortet viser riktig når Norge er billigst eller enhetsprisen er lik", () => {
  const base = observations();
  // Norge 20 kr/400 g = 50 kr/kg mot Sverige 80 SEK/500 g ≈ 149,7 kr/kg.
  const norwayCheapest = base.map((o) =>
    o.id === "o1" ? { ...o, price: 20 } : o.id === "o2" ? { ...o, price: 80 } : o,
  );
  const norway = byId(
    buildFrontPageCards(MATCHES, PRODUCTS, norwayCheapest, RATE),
    KJOTT,
  );
  assert.equal(norway.view.saving.cheaper, "Norge");
  assert.match(norway.view.diffText, /lavere per kg i Norge/);
  assert.doesNotMatch(norway.view.diffText, /i Sverige/);

  // Lik enhetspris: 40 kr/400 g = 100 kr/kg, og samme beløp omregnet på svensk side.
  const equalPrice = base.map((o) =>
    o.id === "o1"
      ? { ...o, price: 40 }
      : o.id === "o2"
        ? { ...o, price: 50 / (RATE.rate / 100) }
        : o,
  );
  const equal = byId(
    buildFrontPageCards(MATCHES, PRODUCTS, equalPrice, RATE),
    KJOTT,
  );
  assert.equal(equal.view.diffText, "Samme enhetspris");
  assert.equal(equal.view.saving.cheaper, null);
});

test("Alle fire kort har vurdering på linje med GTIN-grunnlaget", () => {
  const list = cards();
  for (const card of list) {
    assert.equal(card.pair.mismatch, false, card.title);
    assert.equal(card.pair.source, "assessment");
  }
  const identical = list.filter((c) => c.pair.kind === "identical");
  assert.equal(identical.length, 2);
  for (const card of identical) {
    assert.equal(
      card.noSide.product.barcode,
      card.seSide.product.barcode,
      card.title,
    );
  }
  // Enhetspris er hovedmålet også når pakningene er like store.
  const view = homeCardView(byId(list, BARILLA));
  assert.equal(view.unitMain, true);
  assert.match(view.basis, /per kg/);
});
test("home source and control date follow the selected price observation",()=>{
 const base=observations();
 const old={...base.find(o=>o.id==="o2"),id:"older",confirmed_at:daysAgo(5),price:999};
 const card=byId(buildFrontPageCards(MATCHES,PRODUCTS,[...base,old],RATE),KJOTT);
 assert.equal(card.seSide.primary.obs.id,"o2");
 assert.match(card.view.se.compactBasis,/^Coop · referansepris · sjekket /);
 assert.match(card.view.no.compactBasis,/^Referansepris · sjekket /);
 assert.ok(!card.view.no.compactBasis.includes("MENY"));
});
