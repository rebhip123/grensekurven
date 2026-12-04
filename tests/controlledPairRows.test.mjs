import test from "node:test";
import assert from "node:assert/strict";
import {
  buildControlledPairRows,
  pickControlledPrice,
} from "../src/lib/controlledPairRows.js";

const DAY = 86400000;
const daysAgo = (n) => new Date(Date.now() - n * DAY).toISOString();

const products = {
  no: { id: "no", name: "Norsk vare", country: "NO" },
  se: { id: "se", name: "Svensk vare", country: "SE" },
};
const stores = { "s-se": { id: "s-se", external_store_id: "1234" } };
const RATE = { currency: "SEK", rate: 95, rate_date: daysAgo(1).slice(0, 10) };

const obs = (over = {}) => ({
  id: "o1",
  price_type: "regular",
  price: 100,
  currency: "NOK",
  confirmed_at: daysAgo(2),
  is_current: true,
  ...over,
});

const noObs = (over = {}) =>
  obs({ id: "no-1", product_id: "no", store_id: "s-no", store_name: "MENY", source: "meny", ...over });
const seObs = (over = {}) =>
  obs({ id: "se-1", product_id: "se", store_id: "s-se", store_name: "MaxiMat", source: "primat", price: 100, currency: "SEK", ...over });

const match = { id: "m1", notes: "Kontrollert par: Testvare. Samme størrelse.", no_product_id: "no", se_product_id: "se" };

test("utløpt pris velges aldri som grunnlag for et kontrollert par", () => {
  // is_current står fortsatt på true, men tilbudet er utløpt.
  const expired = seObs({ valid_until: "2020-01-01" });
  assert.equal(pickControlledPrice([expired], "se", "primat"), null);

  const rows = buildControlledPairRows(
    [match],
    products,
    [noObs(), expired],
    stores,
    RATE,
  );
  assert.equal(rows.length, 0, "raden skal ikke vises med en utløpt pris");
});

test("framtidig og inaktiv pris er heller ikke et grunnlag", () => {
  assert.equal(
    pickControlledPrice([seObs({ valid_from: "2099-01-01" })], "se", "primat"),
    null,
  );
  assert.equal(
    pickControlledPrice([seObs({ is_current: false })], "se", "primat"),
    null,
  );
});

test("ferske priser gir et besparelsestall", () => {
  const rows = buildControlledPairRows(
    [match],
    products,
    [noObs({ price: 100 }), seObs({ price: 100, valid_until: "2099-12-31" })],
    stores,
    RATE,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].usable, true);
  // 100 SEK × 0,95 = 95 NOK.
  assert.equal(rows[0].nok, 95);
  assert.equal(rows[0].kr, 5);
  assert.equal(rows[0].pct, 5);
  assert.equal(rows[0].store.external_store_id, "1234");
});

test("en utdatert pris vises, men gir ingen beregnet besparelse", () => {
  const rows = buildControlledPairRows(
    [match],
    products,
    [noObs({ confirmed_at: daysAgo(90) }), seObs()],
    stores,
    RATE,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].usable, false);
  assert.equal(rows[0].noFresh.key, "missing");
  assert.equal(rows[0].kr, null);
  assert.equal(rows[0].pct, null);
});

test("uten brukbar valutakurs blir det ingen omregning og ingen besparelse", () => {
  const rows = buildControlledPairRows(
    [match],
    products,
    [noObs(), seObs()],
    stores,
    { currency: "SEK", rate: 95, rate_date: "2020-01-01" },
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].nok, null);
  assert.equal(rows[0].kr, null);
});

test("bare par merket som kontrollert par tas med, og begge sider må finnes", () => {
  const other = { ...match, id: "m2", notes: "Vanlig kobling" };
  const half = { ...match, id: "m3", no_product_id: "mangler" };
  const rows = buildControlledPairRows(
    [other, half, match],
    products,
    [noObs(), seObs()],
    stores,
    RATE,
  );
  assert.deepEqual(rows.map((r) => r.match.id), ["m1"]);
});

test("demopriser kan aldri gi en kontrollert besparelse", () => {
  assert.equal(pickControlledPrice([seObs({ is_demo: true })], "se", "primat"), null);
  assert.equal(buildControlledPairRows([match], products, [noObs(), seObs({ is_demo: true })], stores, RATE).length, 0);
});

test("demoprodukter vises ikke i kontrollerte sammenligninger", () => {
  const demoProducts = { ...products, se: { ...products.se, is_demo: true } };
  assert.equal(buildControlledPairRows([match], demoProducts, [noObs(), seObs()], stores, RATE).length, 0);
});

test("veiledende pris markeres eksplisitt", () => {
  const [row] = buildControlledPairRows([match], products, [noObs({ confirmed_at: daysAgo(15) }), seObs()], stores, RATE);
  assert.equal(row.guided, true);
  assert.equal(row.kr, 5);
});

test("veiledende valutakurs markeres eksplisitt", () => {
  const [row] = buildControlledPairRows([match], products, [noObs(), seObs()], stores, { ...RATE, rate_date: daysAgo(15).slice(0, 10) });
  assert.equal(row.guided, true);
  assert.equal(row.kr, 5);
});
