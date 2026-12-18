import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { rateRow } from "./helpers.mjs";

const text = (node) => renderToStaticMarkup(node);

async function withComponents(check) {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: ShoppingTotals } = await server.ssrLoadModule(
      "/src/components/shopping/ShoppingTotals.jsx",
    );
    const { default: SwedishEstimate } = await server.ssrLoadModule(
      "/src/components/shopping/SwedishEstimate.jsx",
    );
    const { default: HomeListCard } = await server.ssrLoadModule(
      "/src/components/home/HomeListCard.jsx",
    );
    await check({ ShoppingTotals, SwedishEstimate, HomeListCard });
  } finally {
    await server.close();
  }
}

const renderTotals = (ShoppingTotals, props) =>
  text(React.createElement(ShoppingTotals, props));

const renderCard = (HomeListCard, summary) =>
  text(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(HomeListCard, { summary }),
    ),
  );

const TOTALS_BASE = {
  demo: { count: 0 },
  totalRows: 5,
  approxCount: 0,
  missing: 3,
  rate: rateRow(100),
};

test("sammendraget i handlelisten viser forskjellen for valgt mengde og antallet ved siden av", async () => {
  await withComponents(async ({ ShoppingTotals }) => {
    // Sverige billigst.
    const seCheaper = renderTotals(ShoppingTotals, {
      ...TOTALS_BASE,
      okTotals: { count: 2, noTotal: 200, seTotal: 160, saving: 40, savingPct: 20 },
    });
    assert.match(seCheaper, /Ca\. 40,00 NOK lavere i Sverige/);
    assert.match(seCheaper, /2 av 5 varer inngår i sammenligningen/);
    assert.match(seCheaper, /Norsk referanse for valgt mengde/);
    assert.match(seCheaper, /I Sverige for samme mengde \(omregnet til NOK\)/);
    assert.match(seCheaper, /Tilsvarer 20 % av den norske referansen/);

    // Norge billigst.
    const noCheaper = renderTotals(ShoppingTotals, {
      ...TOTALS_BASE,
      okTotals: { count: 2, noTotal: 200, seTotal: 240, saving: -40, savingPct: -20 },
    });
    assert.match(noCheaper, /Ca\. 40,00 NOK lavere i Norge/);
    assert.doesNotMatch(noCheaper, /lavere i Sverige/);

    // Lik pris.
    const equal = renderTotals(ShoppingTotals, {
      ...TOTALS_BASE,
      approxCount: 2,
      okTotals: { count: 2, noTotal: 200, seTotal: 200, saving: 0, savingPct: 0 },
    });
    assert.match(equal, /Samme pris for valgt mengde/);
    assert.doesNotMatch(equal, /0,00 NOK/);
    assert.doesNotMatch(equal, /lavere i/);

    // Manglende grunnlag: ingen sum, aldri null.
    const none = renderTotals(ShoppingTotals, {
      ...TOTALS_BASE,
      okTotals: { count: 0, noTotal: 0, seTotal: 0, saving: null, savingPct: null },
    });
    assert.match(none, /Prisforskjellen kan ikke beregnes ennå/);
    assert.match(none, /0 av 5 varer inngår i sammenligningen/);
    assert.doesNotMatch(none, /0,00 NOK/);
    assert.doesNotMatch(none, /NOK lavere/);
    assert.match(none, /mangler grunnlag for en samlet sum/);
  });
});

test("forsidekortet viser samme forskjell og samme antall som handlelisten", async () => {
  await withComponents(async ({ ShoppingTotals, HomeListCard, SwedishEstimate }) => {
    const totals = { count: 2, noTotal: 200, seTotal: 160, saving: 40, savingPct: 20 };
    const listHtml = renderTotals(ShoppingTotals, {
      ...TOTALS_BASE,
      okTotals: totals,
    });
    const cardHtml = renderCard(HomeListCard, {
      count: 5,
      priced: 3,
      estimate: 210,
      compared: 2,
      saving: 40,
    });

    // Samme rådata gir samme hovedtall og samme antall på begge sider.
    for (const expected of [
      "Ca. 40,00 NOK lavere i Sverige",
      "2 av 5 varer inngår i sammenligningen",
    ]) {
      assert.match(listHtml, new RegExp(expected.replace(/\./g, "\\.")));
      assert.match(cardHtml, new RegExp(expected.replace(/\./g, "\\.")));
    }
    // Forsiden viser bare sammenlignet besparelse; pakkeoverslaget beholdes i handlelisten.
    assert.doesNotMatch(cardHtml, /Svensk prisoverslag/);
    assert.match(cardHtml, /5 varer i listen/);
    assert.match(cardHtml, /data-testid="home-list-saving"[^>]*>Ca\. 40,00 kr billigere i Sverige<\/span>/);
    assert.match(cardHtml, /2 sammenlignet/);
    const norway = renderCard(HomeListCard, { count: 5, compared: 2, saving: -40 });
    assert.match(norway, /data-testid="home-list-saving"[^>]*>Ca\. 40,00 kr billigere i Norge<\/span>/);
    assert.match(cardHtml, /href="\/handleliste"/);

    // Uten grunnlag: kortet viser ingen sum.
    const noBasis = renderCard(HomeListCard, {
      count: 5,
      priced: 0,
      estimate: null,
      compared: 0,
      saving: null,
    });
    assert.match(noBasis, /Prisforskjellen kan ikke beregnes ennå/);
    assert.match(noBasis, /data-testid="home-list-saving"[^>]*>Prisforskjell ukjent<\/span>/);
    assert.match(noBasis, /0 av 5 varer inngår i sammenligningen/);
    assert.doesNotMatch(noBasis, /Svensk prisoverslag/);
    assert.doesNotMatch(noBasis, /0,00 NOK/);

    // Lik pris på forsiden også.
    const equal = renderCard(HomeListCard, {
      count: 2,
      priced: 2,
      estimate: 80,
      compared: 2,
      saving: 0,
    });
    assert.match(equal, /Samme pris for valgt mengde/);
    assert.match(equal, /data-testid="home-list-saving"[^>]*>Samme pris<\/span>/);
    // Ingen prisforskjell skrevet som null: bare pakkebeløpet har ,00 NOK.
    assert.doesNotMatch(equal, /Ca\. 0,00 NOK/);
    assert.doesNotMatch(equal, /0,00 NOK lavere/);

    // Tom liste: tomtilstanden og lenken til handlelisten består.
    const empty = renderCard(HomeListCard, { count: 0 });
    assert.match(empty, /Lag din første handleliste/);
    assert.match(empty, /href="\/handleliste"/);

    // Pakkeoverslaget er tydelig merket som hele pakker.
    const estimate = text(
      React.createElement(SwedishEstimate, {
        estimate: 170,
        count: 3,
        total: 5,
        missing: 1,
        demoCount: 1,
      }),
    );
    assert.match(estimate, /Svensk prisoverslag – hele pakker/);
    assert.match(estimate, /170,00 kr/);
    assert.match(estimate, /Pris finnes for 3 av 5 varer/);
  });
});

test("handlelisten viser sammenligningen før pakkeoverslaget", () => {
  const source = readFileSync(
    new URL("../src/pages/ShoppingList.jsx", import.meta.url),
    "utf8",
  );
  const comparison = source.indexOf("<ShoppingTotals");
  const estimate = source.indexOf("<SwedishEstimate");
  assert.ok(comparison > -1, "sammenligningen skal rendres i handlelisten");
  assert.ok(estimate > -1, "pakkeoverslaget skal rendres i handlelisten");
  assert.ok(
    comparison < estimate,
    "sammenligningen for valgt mengde skal stå foran pakkeoverslaget",
  );
});
