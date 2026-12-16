import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { rateRow } from "./helpers.mjs";
import { priceInfo, reservePrice } from "../src/lib/pricing.js";
import {
  amountBasisLabel,
  priceListAmount,
  sidePriceView,
} from "../src/lib/productSideView.js";

const DAY = 86400000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();

const text = (html) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const NO = {
  id: "no1",
  name: "Kjøttdeig 14 %",
  brand: "Test",
  country: "NO",
  quantity: 1,
  unit: "kg",
  package_label: "1 kg",
};
const SE = {
  id: "se1",
  name: "Nötfärs 12 %",
  brand: "Test",
  country: "SE",
  quantity: 1,
  unit: "kg",
  package_label: "1 kg",
};

const obs = (over) => ({
  price_type: "regular",
  is_current: true,
  confirmed_at: daysAgo(1),
  ...over,
});
const noObs = (price, over = {}) =>
  obs({
    id: "no-obs",
    product_id: "no1",
    store_name: "MENY",
    store_country: "NO",
    channel: "online",
    source: "meny",
    currency: "NOK",
    price,
    ...over,
  });
const seObs = (price, over = {}) =>
  obs({
    id: "se-obs",
    product_id: "se1",
    store_name: "Coop",
    store_country: "SE",
    channel: "store",
    source: "primat",
    location_verified: false,
    currency: "SEK",
    price,
    ...over,
  });

const rate = rateRow(100);

// Bare datagrunnlaget er oppdiktet – prisvalg, valutavakt og etiketter er
// produksjonens egen kode.
function view(product, observations, { packages = 1, label = product.country === "SE" ? "🇸🇪 Sverige" : "🇳🇴 Norge" } = {}) {
  const info = priceInfo(observations, product.country, { packages, rate });
  const reserve = info.obs ? null : reservePrice(observations, product.country);
  return sidePriceView({
    label,
    country: product.country,
    info,
    reserve,
    product,
    rate,
  });
}

async function withRenderer(check) {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: PriceSide } = await server.ssrLoadModule(
      "/src/components/product/PriceSide.jsx",
    );
    const { default: ComparisonSaving } = await server.ssrLoadModule(
      "/src/components/product/ComparisonSaving.jsx",
    );
    const { comparePair } = await server.ssrLoadModule("/src/lib/pricing.js");
    await check({
      server,
      renderView: (v) =>
        text(renderToStaticMarkup(React.createElement(PriceSide, { view: v }))),
      ComparisonSaving,
      comparePair,
    });
  } finally {
    await server.close();
  }
}

test("prisfeltene viser enhetspris i NOK side ved side og merker svensk omregning", async () => {
  await withRenderer(async ({ renderView }) => {
    const no = view(NO, [noObs(75)]);
    const se = view(SE, [seObs(60)]);

    // Norsk side: referansepris uten butikknavn, pakkepris og enhetspris.
    assert.equal(no.unitText, "75,00 kr/kg");
    assert.equal(no.amountText, "75,00 kr");
    assert.equal(no.amountSuffix, " per pakke");
    assert.equal(no.sourceLine, "Norsk referansepris · nettpris");
    assert.equal(no.original, null);
    const noHtml = renderView(no);
    assert.match(noHtml, /Norge/);
    assert.match(noHtml, /75,00 kr\/kg/);
    assert.doesNotMatch(noHtml, /MENY/);

    // Svensk side: «ca.» på både enhetspris og omregnet beløp, original SEK.
    assert.equal(se.unitText, "ca. 60,00 kr/kg");
    assert.equal(se.amountText, "ca. 60,00 kr");
    // Originalprisen bærer samme mengdegrunnlag som ellers i appen.
    assert.equal(se.original, "60,00 SEK per pakke");
    assert.equal(se.sourceLine, "Coop – kjedereferanse");
    const seHtml = renderView(se);
    assert.match(seHtml, /Sverige/);
    assert.match(seHtml, /ca\. 60,00 kr\/kg/);
    assert.match(seHtml, /60,00 SEK per pakke/);
  });
});

test("flerkjøp viser totalprisen, og en reservepris beholder egen valuta", async () => {
  await withRenderer(async ({ renderView }) => {
    // Flerkjøp: 3 for 90 kr er 30 kr per pakke, og totalen merkes «totalt».
    const bundle = view(
      NO,
      [noObs(90, { price_type: "multiprice", price_basis: "bundle", min_packages: 3 })],
      { packages: 3 },
    );
    assert.equal(bundle.amountText, "90,00 kr");
    assert.equal(bundle.amountSuffix, " totalt");
    assert.ok(bundle.conditions.includes("Kjøp 3 pakker for 90,00 kr NOK"));
    const bundleHtml = renderView(bundle);
    assert.match(bundleHtml, /90,00 kr totalt/);
    assert.doesNotMatch(bundleHtml, /90,00 kr per pakke/);

    // Medlemspris: vises med beløp og vilkår, men gir ingen enhetspris.
    const member = view(NO, [
      noObs(69, { price_type: "member", membership_required: true, price_basis: "package" }),
    ]);
    assert.equal(member.unitText, null);
    assert.equal(member.amountText, "69,00 kr");
    assert.ok(member.conditions.includes("Krever butikkens app/medlemskap"));
    assert.match(member.basisNote, /inngår ikke i beregningen/);
    const memberHtml = renderView(member);
    assert.match(memberHtml, /69,00 kr per pakke/);
    assert.match(memberHtml, /Krever butikkens app\/medlemskap/);

    // Pris i annen valuta enn siden: egen valuta, ingen omregning.
    const foreign = view(
      SE,
      [seObs(45, { currency: "NOK", price_type: "member", membership_required: true })],
    );
    // Beløpet står i prisens egen valuta, uten omregning og uten enhetspris.
    // Valutakoden skrives ut, så «kr» aldri kan leses som svensk krone.
    assert.equal(foreign.amountText, "45,00 NOK");
    assert.equal(foreign.unitText, null);
    assert.match(foreign.foreignNote, /Prisen står i NOK \(forventet SEK\)/);
  });
});

test("prisfeltet tåler manglende motpart og merker veiledende og nettpris", async () => {
  await withRenderer(async ({ renderView }) => {
    // Uten motpart vises varen fortsatt – med tydelig manglende pris.
    const missing = view(SE, []);
    assert.equal(missing.available, false);
    assert.equal(missing.emptyNote, "Ingen gjeldende svensk pris akkurat nå.");
    assert.match(renderView(missing), /Ingen dokumentert pris/);

    // Veiledende pris (8–30 dager) merkes, også uten motpart.
    const guided = view(SE, [seObs(45, { confirmed_at: daysAgo(12) })]);
    assert.equal(guided.notice, "Veiledende pris – ikke bekreftet");

    // Svensk nettpris er en nettpris – aldri en dokumentert lokal butikkpris.
    const online = view(SE, [
      seObs(45, { channel: "online", location_verified: true }),
    ]);
    assert.equal(online.sourceLine, "Coop · nettpris");
    assert.doesNotMatch(renderView(online), /dokumentert butikkpris/);
  });
});

test("reservepris beholder sin faktiske valuta på begge sider", async () => {
  await withRenderer(async ({ renderView }) => {
    // Norsk side, reservepris i SEK: beløpet merkes SEK – aldri «kr».
    const noReserve = view(NO, [noObs(40, { currency: "SEK" })]);
    assert.equal(noReserve.available, true);
    assert.equal(noReserve.amountText, "40,00 SEK");
    assert.equal(noReserve.unitText, null);
    assert.match(noReserve.foreignNote, /Prisen står i SEK \(forventet NOK\)/);
    const noHtml = renderView(noReserve);
    assert.match(noHtml, /40,00 SEK/);
    assert.doesNotMatch(noHtml, /40,00 kr/);

    // Svensk side, flerkjøp i NOK: både beløp og «3 for» følger NOK.
    const seReserve = view(
      SE,
      [seObs(40, { currency: "NOK", price_basis: "bundle", min_packages: 3 })],
      { packages: 3 },
    );
    assert.equal(seReserve.available, true);
    assert.equal(seReserve.amountText, "40,00 NOK");
    assert.equal(seReserve.amountSuffix, " totalt");
    assert.equal(seReserve.original, null);
    const seHtml = renderView(seReserve);
    assert.match(seHtml, /40,00 NOK totalt/);
    assert.doesNotMatch(seHtml, /40,00 SEK/);

    // Reserveprisen gir aldri enhetspris eller beregning, uansett valuta.
    assert.equal(noReserve.unitText, null);
    assert.equal(seReserve.unitText, null);
    assert.match(seReserve.basisNote, /ikke i beregningen|ikke brukes i beregningen/);
  });
});

test("prisfeltet merker eksempelpris og utdatert pris uten motpart", async () => {
  await withRenderer(async ({ renderView }) => {
    // Eksempelpris uten motpart og uten beregnet sammenligningsboks.
    const demo = view(NO, [noObs(49, { is_demo: true })]);
    assert.equal(demo.statusText, "Eksempeldata – ikke ekte priser");
    const demoHtml = renderView(demo);
    assert.match(demoHtml, /Eksempeldata – ikke ekte priser/);

    // En 41 dager gammel pris står fortsatt igjen som reserve – og merkes.
    const stale = view(SE, [seObs(55, { confirmed_at: daysAgo(41) })]);
    assert.equal(stale.available, true);
    assert.equal(stale.statusText, "Utdatert – sist kontrollert for 41 dager siden");
    assert.equal(stale.notice, null);
    const staleHtml = renderView(stale);
    assert.match(staleHtml, /Utdatert/);
    assert.match(staleHtml, /Kontrollert \d{1,2}\. [a-z]+\. \d{4}/);

    // Veiledende pris beholder sin egen merking, uten dobbel statuslinje.
    const guided = view(SE, [seObs(45, { confirmed_at: daysAgo(12) })]);
    assert.equal(guided.statusText, null);
    assert.equal(guided.notice, "Veiledende pris – ikke bekreftet");
  });
});

test("den fremhevede prisforskjellen sier hva som er billigst, også ved lik pris", async () => {
  await withRenderer(async ({ ComparisonSaving, comparePair }) => {
    const now = new Date().toISOString();
    const build = (noNok, seNok, seCurrency = "NOK") => {
      const noObs = { price: noNok, currency: "NOK", price_type: "regular", is_current: true, confirmed_at: now };
      const seObs = { price: seNok, currency: seCurrency, price_type: "regular", is_current: true, confirmed_at: now };
      const comparison = comparePair(
        { obs: noObs, nok: noNok, parts: [{ obs: noObs, packages: 1 }] },
        { obs: seObs, nok: seNok, parts: [{ obs: seObs, packages: 1 }] },
        {
          rate: rateRow(100),
          noSize: { qty: 1, unit: "kg" },
          seSize: { qty: 1, unit: "kg" },
        },
      );
      return text(
        renderToStaticMarkup(
          React.createElement(ComparisonSaving, {
            comparison,
            noInfo: { obs: noObs },
            seInfo: { obs: seObs },
            relation: { kind: "similar" },
            rate: rateRow(100),
          }),
        ),
      );
    };

    // Sverige billigst: fremhevet, med begge enhetsprisene i NOK.
    const sweden = build(75, 60);
    assert.match(sweden, /Ca\. prisforskjell/);
    assert.match(sweden, /lavere per kg i Sverige/);
    assert.match(sweden, /Norge 75,00 kr\/kg · Sverige ca\. 60,00 kr\/kg/);

    // Norge billigst: teksten snur, og prosenten har norsk grunnlag.
    const norway = build(50, 90);
    assert.match(norway, /lavere per kg i Norge/);
    assert.doesNotMatch(norway, /lavere per kg i Sverige/);

    // Lik enhetspris: sagt rett ut, aldri som en besparelse.
    const equal = build(80, 80);
    assert.match(equal, /Samme enhetspris/);
    assert.doesNotMatch(equal, /lavere per kg/);
  });
});

test("beløpsetiketter brukes likt i prisfelt, beregning og prisliste", () => {
  // Beregningsforklaringen: samme etikett som prisen faktisk har.
  assert.equal(amountBasisLabel({ price_basis: "package" }, NO), "per pakke");
  assert.equal(
    amountBasisLabel({ price_basis: "unit", unit_price_unit: "kg" }, NO),
    "per kg",
  );
  assert.equal(amountBasisLabel({}, { sold_by_weight: true }), "per kg");
  assert.equal(
    amountBasisLabel({ price_basis: "unit", unit_price_unit: "l" }, SE),
    "per l",
  );

  // Prislisten: pakke, enhetspris og flerkjøpets totalpris.
  assert.equal(
    priceListAmount({ price: 30, currency: "NOK", price_basis: "package" }, NO),
    "30,00 NOK per pakke",
  );
  assert.equal(
    priceListAmount(
      { price: 75, currency: "NOK", price_basis: "unit", unit_price_unit: "kg" },
      NO,
    ),
    "75,00 NOK /kg",
  );
  assert.equal(
    priceListAmount(
      { price: 45, currency: "SEK", price_basis: "bundle", min_packages: 3 },
      SE,
    ),
    "45,00 SEK totalt for 3 pakker",
  );
});
test("produktoversikten viser forskjell før landenes priser og beholder alle aktive vilkår", async () => {
  await withRenderer(async ({ server, comparePair }) => {
    const { default: ProductPriceOverview } = await server.ssrLoadModule("/src/components/product/ProductPriceOverview.jsx");
    const render = (noPrices, sePrices, relation = { kind:"similar", label:"Tilsvarende vare" }, noProduct = NO) => {
      const noInfo = priceInfo(noPrices, "NO", { packages:1, rate });
      const seInfo = priceInfo(sePrices, "SE", { packages:1, rate });
      const comparison = comparePair(noInfo, seInfo, {
        rate, noSize:{qty:1,unit:"kg"}, seSize:{qty:1,unit:"kg"},
      });
      return renderToStaticMarkup(React.createElement(ProductPriceOverview, {
        comparison, relation, differences:["Fettinnhold 14 % mot 12 %"], noProduct, seProduct:SE,
        noView:view(NO,noPrices), seView:view(SE,sePrices)
      }));
    };
    const no = [noObs(75,{price_basis:"package"})];
    const ordinary = render(no,[seObs(60,{price_basis:"package"})]);
    assert.ok(ordinary.indexOf('data-testid="product-price-difference"') < ordinary.indexOf('data-testid="product-country-prices"'));
    assert.equal((ordinary.match(/data-testid="product-country-label"/g)||[]).length,2);
    assert.match(ordinary,/Bekreftet prisforskjell/);
    assert.match(ordinary,/lavere per kg i Sverige/);
    assert.match(ordinary,/Fettinnhold 14 % mot 12 %/);
    assert.match(ordinary,/75,00 kr\/kg/);
    assert.match(text(ordinary),/60,00 SEK per pakke/);
    assert.ok(ordinary.indexOf("🇸🇪 Sverige") < ordinary.indexOf("🇳🇴 Norge"));
    assert.ok(ordinary.indexOf("60,00 SEK") < ordinary.indexOf("ca. 60,00 kr"));
    assert.equal((ordinary.match(/data-testid="product-checkout-price"/g)||[]).length,2);
    assert.match(ordinary,/1 kg/);
    const guided=render(no,[seObs(60,{price_basis:"package",confirmed_at:daysAgo(12)})]);
    assert.match(guided,/Veiledende – ikke bekreftet/);
    assert.doesNotMatch(guided,/Bekreftet prisforskjell/);
    const member=render(no,[seObs(45,{price_basis:"package",price_type:"member",membership_required:true})]);
    assert.match(member,/Ingen beregnet prisforskjell/);
    assert.match(member,/Krever butikkens app\/medlemskap/);
    assert.doesNotMatch(member,/Bekreftet prisforskjell/);
    const missing=render([], [seObs(60,{price_basis:"package"})],null,null);
    assert.match(missing,/Norsk sammenligningspris mangler/);
    assert.doesNotMatch(missing,/Bekreftet prisforskjell/);
    const bundle=render(no,[seObs(90,{price_basis:"bundle",price_type:"multiprice",min_packages:3})]);
    assert.match(bundle,/Kjøp 3 pakker for 90,00 kr SEK/);
    assert.match(text(bundle),/90,00 SEK totalt for 3 pakker/);
    assert.match(bundle,/Ikke med i beregningen/);
    assert.doesNotMatch(bundle,/Bekreftet prisforskjell/);
    const invalid=render(no,[seObs(45,{currency:"NOK",price_basis:"package"})]);
    assert.match(text(invalid),/45,00 NOK per pakke/);
    assert.match(invalid,/Annen valuta – ikke omregnet/);
    assert.doesNotMatch(invalid,/Bekreftet prisforskjell/);
  });
});
