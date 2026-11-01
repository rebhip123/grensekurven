import test from "node:test";
import assert from "node:assert/strict";
import {
  buildShoppingRows,
  savingTotals,
  swedishEstimate,
} from "../src/lib/shopping.js";
import {
  loadListSummary,
  summarizeList,
} from "../src/lib/homeListSummary.js";
import { comparisonView } from "../src/lib/listSummaryView.js";
import { memoryClient, rateRow } from "./helpers.mjs";

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

const product = (id, country, extra = {}) => ({
  id,
  name: `Vare ${id}`,
  country,
  quantity: 500,
  unit: "g",
  package_label: "500 g",
  ...extra,
});

const observation = ({ product: id, country, price, currency, age = 1, extra = {} }) => ({
  id: `obs-${id}`,
  product_id: id,
  store_id: `${country}-butikk`,
  store_name: country === "NO" ? "MENY (nettbutikk)" : "Coop",
  store_chain: country === "NO" ? "meny" : "coop",
  store_country: country,
  channel: country === "NO" ? "online" : "store",
  source: country === "NO" ? "meny" : "primat",
  price_type: "regular",
  price,
  currency,
  is_current: true,
  confirmed_at: daysAgo(age),
  ...extra,
});

// Blandet datasett: ett par der Sverige er billigst, ett der Norge er billigst,
// ett med veiledende grunnlag, én eksempelvare og én vare uten svensk pris.
function mixedRaw() {
  const productsById = {
    no_a: product("no_a", "NO"),
    se_a: product("se_a", "SE"),
    no_b: product("no_b", "NO"),
    se_b: product("se_b", "SE"),
    no_c: product("no_c", "NO"),
    se_c: product("se_c", "SE"),
    no_d: product("no_d", "NO"),
    se_d: product("se_d", "SE"),
    no_e: product("no_e", "NO"),
  };
  const obsByProduct = {
    no_a: [observation({ product: "no_a", country: "NO", price: 50, currency: "NOK" })],
    se_a: [observation({ product: "se_a", country: "SE", price: 40, currency: "SEK" })],
    no_b: [observation({ product: "no_b", country: "NO", price: 30, currency: "NOK" })],
    se_b: [observation({ product: "se_b", country: "SE", price: 90, currency: "SEK" })],
    no_c: [observation({ product: "no_c", country: "NO", price: 40, currency: "NOK" })],
    // 12 dager gammel pris gir veiledende grunnlag, ikke bekreftet sum.
    se_c: [
      observation({ product: "se_c", country: "SE", price: 40, currency: "SEK", age: 12 }),
    ],
    no_d: [observation({ product: "no_d", country: "NO", price: 25, currency: "NOK" })],
    se_d: [
      observation({
        product: "se_d",
        country: "SE",
        price: 20,
        currency: "SEK",
        extra: { is_demo: true },
      }),
    ],
    no_e: [observation({ product: "no_e", country: "NO", price: 20, currency: "NOK" })],
  };
  const matchByProduct = {};
  for (const key of ["a", "b", "c", "d"]) {
    const match = {
      id: `match-${key}`,
      no_product_id: `no_${key}`,
      se_product_id: `se_${key}`,
      status: "approved",
    };
    matchByProduct[`no_${key}`] = match;
    matchByProduct[`se_${key}`] = match;
  }
  const items = ["a", "b", "c", "d", "e"].map((key) => ({
    id: `i_${key}`,
    list_id: "list1",
    product_id: key === "e" ? "no_e" : `no_${key}`,
    quantity: 1,
  }));
  return {
    items,
    productsById,
    obsByProduct,
    matchByProduct,
    rateRow: rateRow(100),
  };
}

function listView(raw) {
  const rows = buildShoppingRows(
    raw.items,
    raw.productsById,
    raw.obsByProduct,
    raw.matchByProduct,
    raw.rateRow,
  );
  const totals = savingTotals(rows);
  const estimate = swedishEstimate(rows);
  return { rows, totals, estimate };
}

test("forsiden og handlelisten gir samme forskjell og samme antall for samme rådata", () => {
  const raw = mixedRaw();
  const rows = listView(raw);
  const summary = summarizeList(raw);
  const fromList = comparisonView({
    saving: rows.totals.saving,
    count: rows.totals.count,
    total: rows.rows.length,
  });
  const fromHome = comparisonView({
    saving: summary.saving,
    count: summary.compared,
    total: summary.count,
  });

  // Samme tall begge veier – også når Norge er billigst.
  assert.equal(summary.saving, rows.totals.saving);
  assert.equal(summary.compared, rows.totals.count);
  assert.equal(summary.count, rows.rows.length);
  assert.equal(rows.totals.count, 2, "bare bekreftede par inngår");
  assert.equal(summary.saving, -50);
  assert.equal(fromHome.headline, fromList.headline);
  assert.equal(fromHome.coverage, fromList.coverage);
  assert.equal(fromList.headline, "Ca. 50,00 NOK lavere i Norge");
  assert.equal(fromList.coverage, "2 av 5 varer inngår i sammenligningen");

  // Prisoverslaget har sin egen dekning og blandes ikke med sammenligningen.
  assert.equal(summary.estimate, 170);
  assert.equal(summary.priced, 3);
  assert.notEqual(summary.priced, summary.compared);
});

test("lagret liste gir samme sammendrag som rådataene den ble lest fra", async () => {
  const raw = mixedRaw();
  const client = memoryClient({
    ShoppingLists: [
      { id: "list1", created_by_id: "u1", name: "Min handleliste" },
    ],
    ShoppingListItems: raw.items.map((item) => ({ ...item, created_by_id: "u1" })),
    Products: Object.values(raw.productsById),
    ProductMatches: [...new Set(Object.values(raw.matchByProduct))],
    PriceObservations: Object.values(raw.obsByProduct).flat(),
    ExchangeRates: [raw.rateRow],
  });

  const { summary } = await loadListSummary(client.entities, "u1");
  const direct = summarizeList(raw);
  assert.equal(summary.count, direct.count);
  assert.equal(summary.compared, direct.compared);
  assert.equal(summary.saving, direct.saving);
  assert.equal(summary.estimate, direct.estimate);
  assert.equal(summary.priced, direct.priced);
  // Negativ forskjell må overleve veien gjennom lagringslaget.
  assert.equal(summary.saving, -50);
  assert.equal(
    comparisonView({ saving: summary.saving, count: summary.compared, total: summary.count })
      .headline,
    "Ca. 50,00 NOK lavere i Norge",
  );
});

test("regresjon: 400 g/40 NOK mot 500 g/40 SEK gir 10 NOK for valgt 500 g, ikke 40", () => {
  const productsById = {
    no_kjott: product("no_kjott", "NO", { name: "Kjøttdeig", quantity: 400 }),
    se_kjott: product("se_kjott", "SE", { name: "Nötfärs", quantity: 500 }),
  };
  const obsByProduct = {
    no_kjott: [observation({ product: "no_kjott", country: "NO", price: 40, currency: "NOK" })],
    se_kjott: [observation({ product: "se_kjott", country: "SE", price: 40, currency: "SEK" })],
  };
  const match = {
    id: "m",
    no_product_id: "no_kjott",
    se_product_id: "se_kjott",
    status: "approved",
  };
  const raw = {
    items: [{ id: "i1", list_id: "list1", product_id: "se_kjott", quantity: 1 }],
    productsById,
    obsByProduct,
    matchByProduct: { no_kjott: match, se_kjott: match },
    rateRow: rateRow(100),
  };

  const { rows, totals, estimate } = listView(raw);
  const summary = summarizeList(raw);
  // Utleggene er uendret: 40 NOK for én svensk pakke, 80 NOK for to norske.
  assert.equal(rows[0].seCost, 40);
  assert.equal(rows[0].noCost, 80);
  // Sammenligningen gjelder de valgte 500 grammene.
  assert.equal(totals.saving, 10);
  assert.equal(summary.saving, 10);
  assert.notEqual(totals.saving, 40);
  assert.equal(
    comparisonView({ saving: summary.saving, count: summary.compared, total: summary.count })
      .headline,
    "Ca. 10,00 NOK lavere i Sverige",
  );
  // Pakkeoverslaget er fortsatt utlegget for svenske pakker.
  assert.equal(estimate.estimate, 40);
});

test("tom liste gir ingen prisforskjell, men et ærlig antall", () => {
  const raw = {
    items: [],
    productsById: {},
    obsByProduct: {},
    matchByProduct: {},
    rateRow: rateRow(100),
  };
  const summary = summarizeList(raw);
  assert.equal(summary.count, 0);
  assert.equal(summary.compared, 0);
  assert.equal(summary.saving, null);
  const view = comparisonView({
    saving: summary.saving,
    count: summary.compared,
    total: summary.count,
  });
  assert.equal(view.hasBasis, false);
  assert.equal(view.coverage, "0 av 0 varer inngår i sammenligningen");
  assert.doesNotMatch(view.headline, /NOK/);
});

test("lik pris gir «samme pris», ikke et beløp på null", () => {
  const productsById = {
    no_x: product("no_x", "NO"),
    se_x: product("se_x", "SE"),
  };
  const obsByProduct = {
    no_x: [observation({ product: "no_x", country: "NO", price: 40, currency: "NOK" })],
    se_x: [observation({ product: "se_x", country: "SE", price: 40, currency: "SEK" })],
  };
  const match = {
    id: "m",
    no_product_id: "no_x",
    se_product_id: "se_x",
    status: "approved",
  };
  const summary = summarizeList({
    items: [{ id: "i1", list_id: "list1", product_id: "no_x", quantity: 1 }],
    productsById,
    obsByProduct,
    matchByProduct: { no_x: match, se_x: match },
    rateRow: rateRow(100),
  });
  assert.equal(summary.saving, 0);
  const view = comparisonView({
    saving: summary.saving,
    count: summary.compared,
    total: summary.count,
  });
  assert.equal(view.headline, "Samme pris for valgt mengde");
  assert.equal(view.coverage, "1 av 1 vare inngår i sammenligningen");
});