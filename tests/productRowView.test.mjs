import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { rateRow } from "./helpers.mjs";
import { buildCatalogRows } from "../src/lib/catalog.js";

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

// Syntetiske rader: prisvalg og beregning er produksjonens egen kode, bare
// datagrunnlaget er oppdiktet.
function row({ product, observations, related_products = [], related_observations = [], matches = [], rate = 93.58 }) {
  const [vm] = buildCatalogRows({
    items: [product],
    observations,
    related_products,
    related_observations,
    matches,
    rate: rateRow(rate),
  });
  return vm;
}

function pairRow({ noPrice, sePrice, rate = 93.58, noOver = {}, seOver = {} }) {
  return row({
    product: NO,
    observations: [
      noObs(noPrice, { price_basis: "unit", unit_price_unit: "kg", ...noOver }),
    ],
    related_products: [SE],
    related_observations: [
      seObs(sePrice, { price_basis: "unit", unit_price_unit: "kg", ...seOver }),
    ],
    matches: [
      {
        id: "m-test",
        no_product_id: "no1",
        se_product_id: "se1",
        status: "approved",
      },
    ],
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
    const { default: ProductRow } = await server.ssrLoadModule("/src/components/ProductRow.jsx");
    await check((vm) => text(renderToStaticMarkup(
      React.createElement(ProductRow, { vm, onClick: () => {} }),
    )));
  } finally {
    await server.close();
  }
}

test("søkeradene viser Norge og Sverige med NOK-enhetspris og én prisforskjell", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: ProductRow } = await server.ssrLoadModule(
      "/src/components/ProductRow.jsx",
    );
    const render = (vm) =>
      text(renderToStaticMarkup(React.createElement(ProductRow, { vm, onClick: () => {} })));

    // 1. Sverige billigst: begge enhetspriser i NOK, svensk merket «ca.».
    const sweden = pairRow({ noPrice: 75, sePrice: 60 });
    const swedenHtml = render(sweden);
    const cardMarkup = renderToStaticMarkup(React.createElement(ProductRow, { vm: sweden, onClick: () => {} }));
    assert.ok(cardMarkup.indexOf('data-testid="search-price-difference"') < cardMarkup.indexOf('data-testid="search-pair-prices"'));
    assert.equal((cardMarkup.match(/data-testid="search-pair-photo"/g) || []).length, 1);
    assert.equal(sweden.status, "ok");
    assert.match(swedenHtml, /ca\. 75 kr\/kg/);
    assert.match(swedenHtml, /ca\. 56 kr\/kg/);
    assert.match(swedenHtml, /lavere per kg i Sverige/);
    assert.match(swedenHtml, /Bekreftet prisforskjell/);
    // Kilde: norsk referanse uten butikknavn, svensk kjedereferanse navngitt.
    assert.match(swedenHtml, /Norsk referansepris · nettpris/);
    assert.doesNotMatch(swedenHtml, /MENY/);
    assert.match(swedenHtml, /Coop – kjedereferanse/);
    // Faktisk pakkepris og svensk originalpris er beholdt.
    assert.match(swedenHtml, /60,00 SEK/);
    assert.ok(swedenHtml.indexOf("60,00 SEK") < swedenHtml.indexOf("ca. 56 kr/kg"), "SEK før omregnet enhetspris");

    const packagePair = pairRow({ noPrice: 75, sePrice: 60, noOver: { price_basis: "package" }, seOver: { price_basis: "package" } });
    const packageMarkup = renderToStaticMarkup(React.createElement(ProductRow, { vm: packagePair, onClick: () => {} }));
    assert.match(packageMarkup, /data-compact-pair="true"/);
    assert.match(packageMarkup, /grid-cols-1/);
    assert.match(packageMarkup, /data-testid="catalog-compact-heading"/);
    assert.ok(packageMarkup.indexOf('data-testid="catalog-compact-heading"') < packageMarkup.indexOf('data-testid="search-price-difference"'));
    assert.match(packageMarkup, /data-testid="catalog-compact-source" title="Norsk referansepris · nettpris"[^>]*>Referansepris · nettpris<\/span>/);
    const swedishPack = row({
      product: SE,
      observations: [seObs(60,{price_basis:"package"})],
      related_products: [NO],
      related_observations: [noObs(75,{price_basis:"package"})],
      matches: [{id:"m-test",no_product_id:"no1",se_product_id:"se1",status:"approved"}],
    });
    const swedishMarkup = renderToStaticMarkup(React.createElement(ProductRow,{vm:swedishPack,onClick:()=>{}}));
    assert.match(swedishMarkup, /data-compact-pair="true"/);
    assert.match(swedishMarkup, /data-testid="home-add-label"[^>]*>Liste<\/span>/);
    assert.equal((packageMarkup.match(/>Test · Tilsvarende vare/g) || []).length, 1, "Felles merke vises én gang");
    assert.ok(packageMarkup.indexOf("60,00 SEK") < packageMarkup.indexOf("ca. 75 kr"), "Sverige foran Norge");

    // 2. Norge billigst: teksten snur, prosenten har norsk grunnlag.
    const norway = render(pairRow({ noPrice: 50, sePrice: 90 }));
    assert.match(norway, /lavere per kg i Norge/);
    assert.match(norway, /Sverige \d+ % dyrere/);
    assert.doesNotMatch(norway, /Norge \d+ % billigere/);

    // 3. Like enhetspriser: sagt rett ut, aldri som en besparelse.
    const equal = pairRow({ noPrice: 80, sePrice: 80, rate: 100 });
    const equalHtml = render(equal);
    assert.match(equalHtml, /Samme enhetspris/);
    assert.doesNotMatch(equalHtml, /lavere per kg/);

    // 4. Veiledende pris: merket, aldri en grønn bekreftet forskjell.
    const guided = pairRow({ noPrice: 75, sePrice: 60, noOver: { confirmed_at: daysAgo(12) } });
    const guidedHtml = render(guided);
    assert.equal(guided.status, "guided");
    assert.match(guidedHtml, /Veiledende – ikke bekreftet · Ca\./);
    assert.doesNotMatch(guidedHtml, /Bekreftet prisforskjell/);

    // 5. Vanlig pakkepris merkes per pakke – selv når observasjonen oppgir
    //    enhetsenhet, og uten å bli «75 kr per pakke» for en kg-pris.
    const packageRow = row({
      product: { ...NO, quantity: 400, unit: "g", package_label: "400 g" },
      observations: [
        noObs(30, {
          price_basis: "package",
          unit_price_unit: "kg",
          unit_price: 75,
        }),
      ],
    });
    const packageHtml = render(packageRow);
    assert.match(packageHtml, /ca\. 30 NOK per pakke/);
    assert.match(packageHtml, /Enhetspris 75 NOK\/kg/);
    assert.doesNotMatch(packageHtml, /30 NOK\/kg/);

    const unitRow = row({
      product: NO,
      observations: [
        noObs(75, { price_basis: "unit", unit_price_unit: "kg" }),
      ],
    });
    const unitHtml = render(unitRow);
    assert.match(unitHtml, /ca\. 75 NOK \/kg/);
    assert.doesNotMatch(unitHtml, /75 NOK per pakke/);

    // 6. Svensk vare uten norsk motpart: vises, med tydelig manglende pris.
    const lonely = row({
      product: SE,
      observations: [seObs(45)],
    });
    const lonelyHtml = render(lonely);
    assert.match(lonelyHtml, /45,00 SEK/);
    assert.match(lonelyHtml, /ca\. \d+,\d{2} NOK/);
    assert.match(lonelyHtml, /Norsk sammenligningspris mangler/);
    assert.equal(lonely.pair, null);

    // 7. Norsk vare uten svensk motpart: samme tydelighet, uten butikknavn.
    const norsk = row({ product: NO, observations: [noObs(39.9)] });
    const norskHtml = render(norsk);
    assert.match(norskHtml, /Svensk sammenligningspris mangler/);
    assert.match(norskHtml, /Norsk referansepris · nettpris/);
    assert.doesNotMatch(norskHtml, /MENY/);
  } finally {
    await server.close();
  }
});

test("norske reservepriser beholder beløp og vilkår uten beregnet forskjell", async () => {
  await withRenderer((render) => {
    const member = pairRow({
      noPrice: 69, sePrice: 50,
      noOver: { price_type: "member", membership_required: true, price_basis: "package" },
    });
    const memberHtml = render(member);
    assert.match(memberHtml, /69,00 kr per pakke/);
    assert.match(memberHtml, /Krever butikkens app\/medlemskap/);
    assert.match(memberHtml, /Ingen beregnet prisforskjell/);
    assert.equal(member.pair.no.unitValue, null);
    assert.doesNotMatch(memberHtml, /Bekreftet prisforskjell/);

    const unit = pairRow({ noPrice: 69, sePrice: 50, noOver: { price_type: "member", membership_required: true } });
    assert.match(render(unit), /69,00 kr \/kg/);
    assert.equal(unit.pair.no.unitValue, null);

    const multiple = pairRow({
      noPrice: 90, sePrice: 50,
      noOver: { price_type: "multiprice", price_basis: "bundle", min_packages: 3 },
    });
    const multipleHtml = render(multiple);
    assert.match(multipleHtml, /30,00 kr per pakke/);
    assert.match(multipleHtml, /Kjøp 3 pakker for 90,00 kr NOK/);
    assert.match(multipleHtml, /Ingen beregnet prisforskjell/);
    assert.equal(multiple.pair.no.unitValue, null);
    assert.equal(multiple.saving, null);
  });
});

test("enkeltkort merker flerkjøpets totalpris som totalt, ikke per pakke", async () => {
  await withRenderer((render) => {
    const vm = row({ product: SE, rate: 100, observations: [seObs(45, {
      price_type: "multiprice", price_basis: "bundle", min_packages: 3,
    })] });
    const html = render(vm);
    assert.match(html, /3 for 45,00 SEK totalt/);
    assert.match(html, /ca\. 45,00 NOK totalt/);
    assert.doesNotMatch(html, /45,00 SEK per pakke/);
    assert.equal(vm.pair, null);
    assert.equal(vm.saving, null);
  });
});

test("enkeltkort merker veiledende grunnlag og svenske nettpriser korrekt", async () => {
  await withRenderer((render) => {
    const guided = row({ product: SE, observations: [seObs(45, { confirmed_at: daysAgo(12) })] });
    assert.match(render(guided), /Veiledende pris – ikke bekreftet/);

    const rate = rateRow(100);
    const [year, month, day] = rate.rate_date.split("-").map(Number);
    rate.rate_date = new Date(Date.UTC(year, month - 1, day - 12)).toISOString().slice(0, 10);
    const [guidedRate] = buildCatalogRows({ items: [SE], observations: [seObs(45)], rate });
    assert.match(render(guidedRate), /Veiledende valutakurs – ikke bekreftet/);
    const [both] = buildCatalogRows({ items: [SE], observations: [seObs(45, { confirmed_at: daysAgo(12) })], rate });
    assert.match(render(both), /Veiledende pris og valutakurs – ikke bekreftet/);

    const online = row({ product: SE, observations: [seObs(45, { channel: "online", location_verified: true })] });
    assert.equal(online.sourceLine, "Coop · nettpris");
    assert.doesNotMatch(render(online), /dokumentert butikkpris/);
    assert.match(render(online), /Norsk sammenligningspris mangler/);
  });
});


test("search picks the same confirmed lower unit price regardless of approved match order", () => {
  const small = {...SE, quantity: 10, unit: "stk", package_label: "10 stk"};
  const large = {...small, id: "se36", quantity: 36, package_label: "36 stk"};
  const product = {...NO, quantity: 10, unit: "stk", package_label: "10 stk"};
  const matches = [{id:"m1",status:"approved",no_product_id:product.id,se_product_id:small.id},{id:"m2",status:"approved",no_product_id:product.id,se_product_id:large.id}];
  const prices = [seObs(54.42,{price_basis:"package"}),seObs(146.70,{id:"large-price",product_id:large.id,price_basis:"package"})];
  for(const ordered of [matches,[...matches].reverse()]) {
    const vm = row({product,observations:[noObs(63.9,{price_basis:"package"})],related_products:[small,large],related_observations:prices,matches:ordered,rate:95.1});
    assert.equal(vm.pair.se.product.id,"se36");
    assert.equal(vm.pair.se.packageLabel,"36 stk");
    assert.equal(vm.status,"ok");
    assert.equal(vm.saving.pct,39);
  }
  const vm = row({product,observations:[noObs(63.9,{price_basis:"package"})],related_products:[small,large],related_observations:[prices[0],{...prices[1],confirmed_at:daysAgo(12)}],matches,rate:95.1});
  assert.equal(vm.pair.se.product.id,small.id);
});
