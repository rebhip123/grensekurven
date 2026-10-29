import test from "node:test";
import assert from "node:assert/strict";
import {
  PREVIEW_PAIRS,
  buildCard,
  resolveRelation,
  sidePrices,
} from "../src/lib/comparisonPreview.js";
import { PAIR_ASSESSMENTS } from "../src/lib/pairAssessments.js";
import { rateRow } from "./helpers.mjs";

const DAY = 86400000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();
const dateIn = (days) =>
  new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

const baseProduct = (over = {}) => ({
  name: "Vare",
  brand: "Merke",
  quantity: 400,
  unit: "g",
  package_label: "400 g",
  ...over,
});

// Bygger ett kort med forutsigbare tall: kurs 100 gjør SEK 1:1 med NOK.
function build({
  noProduct = {},
  seProduct = {},
  noObs = [{}],
  seObs = [{}],
  id = "test",
} = {}) {
  const noP = {
    ...baseProduct({ country: "NO", source: "meny" }),
    ...noProduct,
    id: "no",
  };
  const seP = {
    ...baseProduct({ country: "SE", source: "primat" }),
    ...seProduct,
    id: "se",
  };
  const match = {
    id,
    no_product_id: "no",
    se_product_id: "se",
    status: "pending",
  };
  const observations = [
    ...noObs.map((o, i) => ({
      id: `no${i}`,
      product_id: "no",
      price: 40,
      currency: "NOK",
      price_type: "regular",
      is_current: true,
      store_id: "no-store",
      store_name: "MENY",
      store_country: "NO",
      source: "meny",
      confirmed_at: daysAgo(1),
      ...o,
    })),
    ...seObs.map((o, i) => ({
      id: `se${i}`,
      product_id: "se",
      price: 50,
      currency: "SEK",
      price_type: "regular",
      is_current: true,
      store_id: "se-store",
      store_name: "Willys",
      store_country: "SE",
      source: "primat",
      confirmed_at: daysAgo(1),
      ...o,
    })),
  ];
  return buildCard(
    { match_id: id, title: "Test" },
    match,
    { no: noP, se: seP },
    observations,
    rateRow(100),
  );
}

test("ferske priser med dokumentert mengde gir bekreftet besparelse", () => {
  const card = build();
  assert.equal(card.price.status, "confirmed");
  assert.equal(card.ready, true);
  // 40 kr/400 g mot 50 kr/400 g: per kg er det 100 mot 125.
  assert.equal(card.price.saving.kr, -25);
  assert.equal(card.price.saving.pct, -25);
  assert.equal(card.price.saving.cheaper, "Norge");
  assert.equal(card.price.saving.unit, "kg");
  assert.equal(card.price.saving.basisLabel, "per kg");
});

test("15 dager gamle priser er veiledende, ikke bekreftet", () => {
  const card = build({ seObs: [{ confirmed_at: daysAgo(15) }] });
  assert.equal(card.price.status, "guided");
  assert.equal(card.ready, false);
  assert.ok(card.price.saving, "veiledende priser vises med tall");
  assert.match(card.price.blocking.join(" "), /veiledende/i);
});

test("manglende kontrolldato gir ingen beregnet besparelse", () => {
  const card = build({ seObs: [{ confirmed_at: null }] });
  assert.equal(card.price.status, "blocked");
  assert.equal(card.price.saving, null);
  assert.equal(card.ready, false);
  assert.match(card.price.blocking.join(" "), /ikke bekreftet/i);
});

test("utdatert pris over 30 dager gir ingen bekreftet sammenligning", () => {
  const card = build({ seObs: [{ confirmed_at: daysAgo(45) }] });
  assert.equal(card.price.saving, null);
  assert.equal(card.ready, false);
  assert.match(card.price.blocking.join(" "), /utdatert/i);
});

test("usikker pakning fjerner både beløp og prosent", () => {
  const card = build({ seProduct: { package_uncertain: true } });
  assert.equal(card.price.saving, null);
  assert.equal(card.ready, false);
  assert.match(card.price.blocking.join(" "), /entydig/i);
  assert.doesNotMatch(JSON.stringify(card.price), /pct/);
});

test("manglende mengde gir ingen besparelse", () => {
  const card = build({
    seProduct: { quantity: null, unit: null, package_label: "ukjent" },
  });
  assert.equal(card.price.saving, null);
  assert.match(card.price.blocking.join(" "), /mengde/i);
});

test("ulike måleenheter gir ingen besparelse", () => {
  const card = build({
    seProduct: { quantity: 0.5, unit: "l", package_label: "0,5 l" },
  });
  assert.equal(card.price.saving, null);
  assert.match(card.price.blocking.join(" "), /måleenhetene/i);
});

test("ulike pakkepriser sammenlignes aldri direkte", () => {
  const card = build({
    seProduct: { quantity: 1000, unit: "g", package_label: "1 kg" },
  });
  // 1 kg svensk mot 400 g norsk: per kg er det 50 mot 100 kr.
  assert.equal(card.price.saving.kr, 50);
  assert.equal(card.price.saving.pct, 50);
  assert.notEqual(card.price.saving.kr, 40 - 50);
  assert.equal(card.price.saving.basisLabel, "per kg");
});

test("gyldig tilbud alene gjør ikke paret uegnet", () => {
  const card = build({
    id: "6ae3420838179ffc3980ba77",
    seObs: [{ price_type: "offer", valid_until: dateIn(3) }],
  });
  assert.equal(card.pair.label, "Tilsvarende vare");
  assert.equal(card.pair.suitable, true);
  assert.equal(card.price.status, "confirmed");
  assert.equal(card.ready, true);
  assert.match(card.price.info.join(" "), /Ordinær svensk pris mangler/);
});

test("medlemspris vises med vilkår og er ikke bekreftet", () => {
  const card = build({
    id: "6ae3420838179ffc3980ba7b",
    seObs: [{ price_type: "member", membership_required: true }],
  });
  assert.equal(card.pair.label, "Tilsvarende vare");
  assert.equal(card.price.status, "conditional");
  assert.equal(card.ready, false);
  // En medlemspris er aldri et standardgrunnlag, så den gir ingen besparelse.
  assert.equal(card.price.saving, null);
  assert.match(card.price.blocking.join(" "), /medlemskap/i);
  // Prisen vises likevel, med vilkåret sitt.
  assert.equal(card.seSide.primary.obs.price_type, "member");
  assert.ok(card.seSide.primary.conditions.length > 0);
});

test("minstekjøp gir vilkår selv når price_type er vanlig pris", () => {
  const card = build({ seObs: [{ min_packages: 3 }] });
  assert.equal(card.price.status, "conditional");
  assert.equal(card.ready, false);
  assert.match(card.price.blocking.join(" "), /minst 3 pakker/);
});

test("varigheter uten brukbar pris gir prisinformasjon, ikke beregning", () => {
  const card = build({ seObs: [{ is_demo: true }] });
  assert.equal(card.price.status, "missing");
  assert.equal(card.price.saving, null);
  assert.match(card.price.blocking.join(" "), /svensk pris mangler/);
});

test("priser uten kontrolldato brukes ikke når en dokumentert pris finnes", () => {
  const prices = sidePrices(
    [
      {
        id: "fresh",
        product_id: "p",
        price: 40,
        price_type: "regular",
        is_current: true,
        confirmed_at: daysAgo(1),
      },
      {
        id: "undated",
        product_id: "p",
        price: 30,
        price_type: "regular",
        is_current: true,
        confirmed_at: null,
      },
    ],
    "p",
  );
  assert.equal(prices.primary.id, "fresh");
});

test("alle fem parene har en strukturert vurdering", () => {
  assert.equal(PREVIEW_PAIRS.length, 5);
  for (const pair of PREVIEW_PAIRS) {
    const assessment = PAIR_ASSESSMENTS[pair.match_id];
    assert.ok(assessment, `mangler vurdering for ${pair.match_id}`);
    assert.ok(["identical", "similar"].includes(assessment.kind));
    assert.equal(typeof assessment.suitable, "boolean");
    assert.ok(assessment.note.length > 0);
  }
});

test("identisk/tilsvarende kommer fra vurderingen, med GTIN som kontroll", () => {
  const noP = baseProduct({ brand: "X", barcode: "1" });
  const seP = baseProduct({ brand: "X", barcode: "2", country: "SE" });
  const stored = resolveRelation({ kind: "identical", suitable: true }, noP, seP);
  assert.equal(stored.label, "Identisk vare");
  assert.equal(stored.source, "assessment");
  assert.equal(stored.mismatch, true);
  assert.equal(resolveRelation(null, noP, seP).label, "Tilsvarende vare");
  assert.equal(
    resolveRelation(null, noP, { ...seP, barcode: "1" }).kind,
    "identical",
  );
});