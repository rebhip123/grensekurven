import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { rateRow } from "./helpers.mjs";
import { buildShoppingRows, savingTotals } from "../src/lib/shopping.js";
import { compactShoppingTerms } from "../src/lib/shoppingRowView.js";

const DAY = 86400000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();

const text = (html) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const PRODUCTS = {
  no_kjott: {
    id: "no_kjott",
    name: "Kjøttdeig",
    brand: "First price",
    country: "NO",
    quantity: 400,
    unit: "g",
    package_label: "400 g",
  },
  se_kjott: {
    id: "se_kjott",
    name: "Nötfärs",
    brand: "Scan",
    country: "SE",
    quantity: 500,
    unit: "g",
    package_label: "500 g",
  },
};

function observation({ product, country, price, currency, store, age = 1, extra = {} }) {
  return {
    id: `obs-${product}`,
    product_id: product,
    store_id: store,
    store_name: store === "meny" ? "MENY (nettbutikk)" : "Coop",
    store_chain: store,
    store_country: country,
    channel: country === "NO" ? "online" : "store",
    source: country === "NO" ? "meny" : "primat",
    location_verified: false,
    price_type: "regular",
    price,
    currency,
    is_current: true,
    confirmed_at: daysAgo(age),
    ...extra,
  };
}

// Syntetiske data gjennom produksjonens egen buildShoppingRows – ingen
// beregningsregler er skrevet om for testen.
function setup({
  noPrice = 40,
  sePrice = 40,
  noAge = 1,
  seAge = 1,
  seExtra = {},
  paired = true,
  personal = null,
  products = PRODUCTS,
  noId = "no_kjott",
  seId = "se_kjott",
} = {}) {
  const match = {
    id: "match",
    no_product_id: noId,
    se_product_id: seId,
    status: "approved",
  };
  const matchByProduct = paired ? { [noId]: match, [seId]: match } : {};
  const obsByProduct = {
    [noId]: [
      observation({ product: noId, country: "NO", price: noPrice, currency: "NOK", store: "meny", age: noAge }),
    ],
    [seId]: [
      observation({
        product: seId,
        country: "SE",
        price: sePrice,
        currency: "SEK",
        store: "coop",
        age: seAge,
        extra: seExtra,
      }),
    ],
  };
  const rate = rateRow(100);
  return { obsByProduct, matchByProduct, products, rate };
}

// Samme vare i 1 kg-pakning i begge land – brukes til prosentkontrollen.
const KG_PRODUCTS = {
  no_kg: {
    id: "no_kg",
    name: "Kjøttdeig",
    brand: "First price",
    country: "NO",
    quantity: 1000,
    unit: "g",
    package_label: "1 kg",
  },
  se_kg: {
    id: "se_kg",
    name: "Nötfärs",
    brand: "Scan",
    country: "SE",
    quantity: 1000,
    unit: "g",
    package_label: "1 kg",
  },
};

async function withComponents(check) {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: ShoppingRow } = await server.ssrLoadModule(
      "/src/components/shopping/ShoppingRow.jsx",
    );
    const { default: ShoppingTotals } = await server.ssrLoadModule(
      "/src/components/shopping/ShoppingTotals.jsx",
    );
    const { default: SwedishEstimate } = await server.ssrLoadModule(
      "/src/components/shopping/SwedishEstimate.jsx",
    );
    const { shoppingRowView, shoppingCoverage } = await server.ssrLoadModule(
      "/src/lib/shoppingRowView.js",
    );
    const build = (data, item) =>
      buildShoppingRows(
        [item],
        data.products,
        data.obsByProduct,
        data.matchByProduct,
        data.rate,
      )[0];
    const viewFor = (data, item) =>
      shoppingRowView(build(data, item), {
        obsByProduct: data.obsByProduct,
        rate: data.rate,
      });
    const renderRow = (data, item) => {
      const row = build(data, item);
      const view = shoppingRowView(row, {
        obsByProduct: data.obsByProduct,
        rate: data.rate,
      });
      return text(
        renderToStaticMarkup(
          React.createElement(ShoppingRow, {
            view,
            saving: false,
            onRemove: () => {},
            controls: {
              mode: row.mode,
              quantity: row.item.quantity,
              amountValue: "",
              unit: "stk",
              saving: false,
              onMode: () => {},
              onQty: () => {},
              onAmountChange: () => {},
              onCommitAmount: () => {},
              onUnitChange: () => {},
            },
            ownPrice: null,
          }),
        ),
      );
    };
    const renderTotals = (props) =>
      text(renderToStaticMarkup(React.createElement(ShoppingTotals, props)));
    const renderEstimate = (props) =>
      text(renderToStaticMarkup(React.createElement(SwedishEstimate, props)));
    await check({
      build,
      viewFor,
      renderRow,
      renderTotals,
      renderEstimate,
      coverage: shoppingCoverage,
    });
  } finally {
    await server.close();
  }
}

const SE_ITEM = { id: "i1", product_id: "se_kjott", quantity: 1 };
const NO_ITEM = { id: "i2", product_id: "no_kjott", quantity: 1 };

test("regresjon: 400 g/40 NOK mot 500 g/40 SEK gir 10 kr og 20 % for valgt 500 g", async () => {
  await withComponents(async ({ build, viewFor, renderRow }) => {
    const data = setup({ noPrice: 40, sePrice: 40 });
    const row = build(data, SE_ITEM);
    // Tallene er uendret: valgt mengde er én svensk pakke på 500 g.
    assert.equal(row.selectedAmount.qty, 0.5);
    assert.equal(row.seCost, 40);
    assert.equal(row.noCost, 80);
    assert.equal(row.savingSame, 10);
    assert.equal(row.savingPct, 20);

    const view = viewFor(data, SE_ITEM);
    // Utlegg for hele pakker er skilt fra sammenligningen for valgt mengde.
    assert.equal(view.no.outlayText, "80,00 kr");
    assert.equal(view.no.outlayNote, "for 2 pakker (800 g)");
    assert.equal(view.se.outlayText, "ca. 40,00 kr");
    assert.equal(view.se.outlayNote, "for 1 pakke (500 g)");
    assert.equal(view.se.original, "40,00 SEK per pakke");
    assert.equal(view.no.referenceText, "50,00 kr");
    assert.equal(view.no.referenceNote, "for 500 g");
    assert.equal(view.se.referenceText, "ca. 40,00 kr");
    // Enhetsprisene er sammenlignbare, i NOK.
    assert.equal(view.no.unitText, "100,00 kr/kg");
    assert.equal(view.se.unitText, "ca. 80,00 kr/kg");
    // Én tydelig prisforskjell, i riktig retning og for den valgte mengden.
    assert.match(view.diff.text, /lavere per kg i Sverige/);
    assert.equal(view.diff.compactText, "Ca. 20 % lavere per kg i Sverige");
    assert.equal(view.diff.cheaperInSweden, true);
    assert.equal(view.se.outlayPackages, 1);
    assert.equal(view.diff.note, "10,00 kr lavere for 500 g i Sverige.");
    // Ekstra innhold forklares på den siden som avrundes.
    assert.match(view.no.extraNote, /800 g dekker 500 g/);
    assert.match(view.no.extraNote, /300 g ekstra/);

    const html = renderRow(data, SE_ITEM);
    assert.match(html, /Norge/);
    assert.match(html, /Sverige/);
    assert.match(html, /Utlegg hele pakker/);
    assert.match(html, /80,00 kr/);
    assert.match(html, /for 2 pakker \(800 g\)/);
    assert.match(html, /ca\. 40,00 kr/);
    assert.match(html, /40,00 SEK/);
    assert.match(html, /Samme valgte mengde/);
    assert.match(html, /50,00 kr/);
    assert.match(html, /10,00 kr lavere for 500 g i Sverige/);
    // Norsk side er en referansepris uten butikknavn.
    assert.match(html, /Norsk referansepris/);
    assert.doesNotMatch(html, /MENY/);
    // Svensk butikk navngis som kjedereferanse.
    assert.match(html, /Coop – kjedereferanse/);
    assert.match(html, /300 g ekstra/);
  });
});

test("kompakt svensk pris viser faktisk svensk pakkemengde for norsk listevare", async () => {
  await withComponents(async ({ build, viewFor, renderRow }) => {
    const data = setup({ noPrice: 40, sePrice: 40 });
    const row = build(data, NO_ITEM);
    const view = viewFor(data, NO_ITEM);
    assert.equal(row.seCost, 40);
    assert.equal(view.packageLabel, "400 g");
    assert.equal(view.se.outlayNote, "for 1 pakke (500 g)");
    const html = renderRow(data, NO_ITEM);
    assert.match(html, /40,00 SEK.*ca\. 40 NOK.*for 1 svensk pk\. \(500 g\)/);
    assert.match(html, /norske pk\./);
    const seHtml = renderRow(data, SE_ITEM);
    assert.doesNotMatch(seHtml, /norske pk\./);
  });
});

test("lik pris sies rett ut, uten å bli en besparelse", async () => {
  await withComponents(async ({ viewFor, renderRow }) => {
    // 400 g til 40 kr og 500 g til 50 kr er begge 100 kr/kg.
    const data = setup({ noPrice: 40, sePrice: 50 });
    const view = viewFor(data, SE_ITEM);
    assert.equal(view.diff.text, "Samme enhetspris");
    assert.equal(view.diff.note, "Samme pris for 500 g.");
    assert.doesNotMatch(view.diff.note, /lavere/);

    const html = renderRow(data, SE_ITEM);
    assert.match(html, /Samme enhetspris/);
    assert.match(html, /Samme pris for 500 g/);
    assert.doesNotMatch(html, /lavere per kg/);
  });
});

test("Norge billigst snur retningen både per kg og for valgt mengde", async () => {
  await withComponents(async ({ viewFor, renderRow }) => {
    // 400 g til 20 kr = 50 kr/kg, 500 g til 40 kr = 80 kr/kg.
    const data = setup({ noPrice: 20, sePrice: 40 });
    const view = viewFor(data, SE_ITEM);
    assert.match(view.diff.text, /lavere per kg i Norge/);
    assert.match(view.diff.compactText, /Sverige ca\. \d+ % dyrere per kg/);
    assert.equal(view.diff.cheaperInSweden, false);
    assert.doesNotMatch(view.diff.text, /lavere per kg i Sverige/);
    assert.match(view.diff.note, /15,00 kr lavere for 500 g i Norge/);
    const html = renderRow(data, SE_ITEM);
    assert.match(html, /lavere per kg i Norge/);
    assert.match(html, /lavere for 500 g i Norge/);
  });
});

test("manglende motpart forklares, og varen vises uten beregnet forskjell", async () => {
  await withComponents(async ({ viewFor, renderRow }) => {
    const data = setup({ paired: false });
    const view = viewFor(data, NO_ITEM);
    assert.equal(view.se.available, false);
    assert.match(view.se.emptyNote, /Ingen gjeldende svensk pris/);
    assert.equal(view.se.referenceText, null);
    assert.equal(view.diff.text, "Ingen prisforskjell beregnet");
    assert.match(view.diff.note, /Svensk motpart mangler/);
    // Varens egen pris står fortsatt, men uten sammenligningsgrunnlag.
    assert.equal(view.no.unitText, "100,00 kr/kg");
    assert.equal(view.no.referenceText, null);

    const html = renderRow(data, NO_ITEM);
    assert.match(html, /Ingen dokumentert pris/);
    assert.match(html, /Ingen prisforskjell beregnet/);
    assert.match(html, /Svensk motpart mangler/);
  });
});

test("egenregistrert norsk pris merkes som brukerens egen referanse", async () => {
  await withComponents(async ({ viewFor, renderRow }) => {
    const data = setup({ sePrice: 40, personal: 45 });
    const view = viewFor(data, {
      id: "i3",
      product_id: "se_kjott",
      quantity: 1,
      personal_no_price: 45,
      personal_no_price_recorded_at: daysAgo(1),
    });
    assert.equal(view.personal, true);
    assert.equal(view.no.sourceLine, "Din norske referansepris – bare din liste");
    // 45 kr per 500 g er 90 kr/kg – fortsatt brukerens eget tall.
    assert.equal(view.no.unitText, "90,00 kr/kg");
    const html = renderRow(data, {
      id: "i3",
      product_id: "se_kjott",
      quantity: 1,
      personal_no_price: 45,
      personal_no_price_recorded_at: daysAgo(1),
    });
    assert.match(html, /Din norske referansepris – bare din liste/);
    assert.doesNotMatch(html, /MENY/);
  });
});

test("eksempel, utdatert og veiledende merkes uten å bli en bekreftet sum", async () => {
  await withComponents(async ({ viewFor, renderRow }) => {
    // Eksempelpris på svensk side.
    const demo = viewFor(setup({ seExtra: { is_demo: true } }), SE_ITEM);
    assert.match(demo.diff.text, /Eksempeldata – ikke ekte priser/);
    assert.doesNotMatch(demo.diff.text, /^Ca\./);
    assert.match(renderRow(setup({ seExtra: { is_demo: true } }), SE_ITEM), /Eksempeldata – ikke ekte priser/);

    // Utdatert norsk pris gir ingen brukbar basis – beløpet vises med sin
    // egen valuta som opplysning, og ingen forskjell beregnes.
    const staleData = setup({ noAge: 41 });
    const stale = viewFor(staleData, SE_ITEM);
    assert.equal(stale.no.statusText, "Utdatert – sist kontrollert for 41 dager siden");
    assert.equal(stale.no.referenceText, null);
    assert.equal(stale.diff.text, "Ingen prisforskjell beregnet");
    const staleHtml = renderRow(staleData, SE_ITEM);
    assert.match(staleHtml, /Utdatert/);
    assert.match(staleHtml, /sist kontrollert for 41 dager siden/i);

    // Veiledende priser (12 dager) gir tall, men aldri «bekreftet».
    const guidedData = setup({ noAge: 12, seAge: 12 });
    const guided = viewFor(guidedData, SE_ITEM);
    assert.match(guided.diff.text, /^Veiledende/);
    assert.match(guided.diff.note, /^Veiledende: /);
    assert.match(renderRow(guidedData, SE_ITEM), /Veiledende/);
  });
});

test("sammendraget viser hvor mange varer som inngår, og lik pris sies rett ut", async () => {
  await withComponents(async ({ build, renderTotals }) => {
    const data = setup({ noPrice: 40, sePrice: 40 });
    const row = build(data, SE_ITEM);
    const totals = savingTotals([row]);
    assert.equal(totals.count, 1);
    assert.equal(totals.saving, 10);

    const html = renderTotals({
      okTotals: totals,
      demo: { count: 0 },
      totalRows: 1,
      approxCount: 1,
      missing: 0,
      rate: rateRow(100),
    });
    // Hovedtallet sier forskjellen for valgt mengde; antallet som inngår står
    // rett ved, og referansene for samme mengde står under.
    assert.match(html, /Ca\. 10,00 NOK lavere i Sverige/);
    assert.match(html, /1 av 1 vare inngår i sammenligningen/);
    assert.match(html, /Tilsvarer 20 % av den norske referansen/);
    assert.match(html, /Norsk referanse for valgt mengde/);
    assert.match(html, /I Sverige for samme mengde \(omregnet til NOK\)/);
    // Pakkeutlegget er ikke besparelsen: 40 NOK i Sverige mot 80 NOK for norske
    // pakker er 10 NOK for valgt mengde, aldri 40 NOK.
    assert.doesNotMatch(html, /Ca\. 40,00 NOK/);

    // Lik pris: ingen prosent, og teksten sier det rett ut.
    const equalRow = buildShoppingRows(
      [SE_ITEM],
      data.products,
      data.obsByProduct,
      data.matchByProduct,
      data.rate,
    )[0];
    const equalTotals = savingTotals([equalRow]);
    const equalHtml = renderTotals({
      okTotals: { ...equalTotals, saving: 0, savingPct: 0 },
      demo: { count: 0 },
      totalRows: 1,
      approxCount: 0,
      missing: 0,
      rate: rateRow(100),
    });
    assert.match(equalHtml, /Samme pris for valgt mengde/);
    assert.doesNotMatch(equalHtml, /lavere i Sverige/);
    assert.doesNotMatch(equalHtml, /0,00 NOK/);

    // Eksempelberegning vises aldri som en bekreftet besparelse.
    const demoHtml = renderTotals({
      okTotals: { count: 0, noTotal: 0, seTotal: 0, saving: null, savingPct: null },
      demo: { count: 1, noTotal: 50, seTotal: 40, pct: 20 },
      totalRows: 1,
      approxCount: 0,
      missing: 1,
      rate: rateRow(100),
    });
    assert.match(demoHtml, /Eksempelberegning/);
    assert.match(demoHtml, /ikke ekte besparelse/);
    assert.match(demoHtml, /ikke ekte butikkpriser/);
  });
});

test("prosenten står i hovedlinjen, ikke i underlinjen når Norge er billigst", async () => {
  await withComponents(async ({ build, viewFor, renderRow }) => {
    // 100 NOK/kg mot 150 SEK/kg, kurs 1:1, valgt 1 kg.
    const data = setup({
      products: KG_PRODUCTS,
      noId: "no_kg",
      seId: "se_kg",
      noPrice: 100,
      sePrice: 150,
    });
    const item = { id: "i4", product_id: "se_kg", quantity: 1 };
    const row = build(data, item);
    // Beregningsreglene er urørt: prosenten er fortsatt 50, med negativt
    // fortegn når Norge er billigst.
    assert.equal(row.savingPct, -50);
    assert.equal(row.savingSame, -50);

    const view = viewFor(data, item);
    assert.equal(
      view.diff.text,
      "Ca. 50,00 kr lavere per kg i Norge · Sverige 50 % dyrere",
    );
    // Underlinjen sier beløp og retning – ikke en andel som kan leses feil.
    assert.equal(view.diff.note, "50,00 kr lavere for 1 kg i Norge.");
    assert.doesNotMatch(view.diff.note, /%/);

    const html = renderRow(data, item);
    assert.match(html, /50,00 kr lavere for 1 kg i Norge\./);
    assert.doesNotMatch(html, /lavere for 1 kg i Norge \(/);
    // Prosenten står fortsatt i hovedlinjen.
    assert.match(html, /Sverige 50 % dyrere/);
  });
});

test("tre svenske pakker viser utlegg og pakkepris med mengdegrunnlag", async () => {
  await withComponents(async ({ build, viewFor, renderRow }) => {
    const data = setup({ noPrice: 40, sePrice: 40 });
    const item = { id: "i5", product_id: "se_kjott", quantity: 3 };
    const row = build(data, item);
    assert.equal(row.seCost, 120);

    const view = viewFor(data, item);
    assert.equal(view.se.outlayText, "ca. 120,00 kr");
    assert.match(view.se.outlayNote, /for 3 pakker/);
    // Prisen under utlegget er pakkeprisen, ikke et løst beløp.
    assert.equal(view.se.original, "40,00 SEK per pakke");
    // Norsk pakkepris er fortsatt tilgjengelig når utlegget gjelder flere pakker.
    assert.equal(view.no.packageLine, "40,00 NOK per pakke");

    const html = renderRow(data, item);
    assert.match(html, /ca\. 120,00 kr/);
    assert.match(html, /40,00 SEK per pakke/);
    assert.match(html, /Pakkepris: 40,00 NOK per pakke/);
  });
});

test("seks pakker fra «3 for 90 SEK» gir 180 NOK når vilkåret eksplisitt tillater 6 pakker", async () => {
  await withComponents(async ({ build, viewFor, renderRow }) => {
    const data = setup({
      noPrice: 40,
      sePrice: 90,
      seExtra: {
        price_type: "multiprice",
        price_basis: "bundle",
        min_packages: 3,
        max_packages: 6,
        allow_multiple_bundles: true,
      },
    });
    const item = { id: "i6", product_id: "se_kjott", quantity: 6 };
    const row = build(data, item);
    assert.equal(row.seCost, 180);

    const view = viewFor(data, item);
    assert.equal(view.se.outlayText, "ca. 180,00 kr");
    assert.match(view.se.outlayNote, /for 6 pakker/);
    assert.equal(view.se.original, "90,00 SEK totalt for 3 pakker");

    const html = renderRow(data, item);
    assert.match(html, /ca\. 180,00 kr/);
    assert.match(html, /90,00 SEK totalt for 3 pakker/);
  });
});

test("svensk prisoverslag skiller manglende pris fra eksempeldata", async () => {
  await withComponents(async ({ build, coverage, renderEstimate }) => {
    const normal = build(setup({ noPrice: 40, sePrice: 40 }), SE_ITEM);
    const demo = build(
      setup({ noPrice: 40, sePrice: 40, seExtra: { is_demo: true } }),
      SE_ITEM,
    );
    // Eksempelvaren har en svensk pris, men den inngår ikke i overslaget.
    assert.notEqual(demo.seCost, null);
    assert.equal(demo.seInfo.demo, true);

    const rows = [normal, demo];
    const estimate = { estimate: normal.seCost, coverage: 1, total: 2 };
    const stats = coverage(rows);
    assert.equal(stats.withoutSwedishPrice, 0);
    assert.equal(stats.demoSwedish, 1);

    const html = renderEstimate({
      estimate: estimate.estimate,
      count: estimate.coverage,
      total: estimate.total,
      missing: stats.withoutSwedishPrice,
      demoCount: stats.demoSwedish,
    });
    assert.match(html, /Pris finnes for 1 av 2 varer/);
    assert.match(html, /1 vare er eksempeldata og holdes utenfor summen/);
    assert.doesNotMatch(html, /Alle varer i listen/);

    // Uten eksempelvarer beskriver forklaringen hele utvalget.
    const fullStats = coverage([normal]);
    const fullHtml = renderEstimate({
      estimate: normal.seCost,
      count: 1,
      total: 1,
      missing: fullStats.withoutSwedishPrice,
      demoCount: fullStats.demoSwedish,
    });
    assert.match(fullHtml, /Alle varer i listen har brukbar svensk pris/);
  });
});

test("kompakte handlelistevilkår beholder medlemskrav, antall og pant", () => {
  const terms = compactShoppingTerms({priceTypeLine:"Flerkjøp", conditions:[
    "Krever butikkens app/medlemskap", "Kjøp 3 pakker for 99,00 SEK",
    "Maks 4 pakker per husholdning", "Pant kommer i tillegg", "Gjelder kun lørdag",
    "Pant og annen betingelse",
  ]});
  assert.equal(terms,"Flerkjøp · Krever medlemskap/app · Kjøp 3 pakker for 99,00 SEK · Maks 4 pk. · Pant i tillegg · Se vilkår");
  assert.equal(compactShoppingTerms({conditions:["Ukjent vilkår"]}), "Se vilkår");
  assert.equal(compactShoppingTerms({conditions:[]}), "");
});
