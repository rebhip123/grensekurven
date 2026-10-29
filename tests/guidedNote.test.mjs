import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { osloDate } from "../base44/shared/pricePolicy.js";

const DAY = 86400000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();
// Kalenderdatoen N dager tilbake i Oslo-tid. Prisens alder regnes som medgått
// tid, men valutakursens alder regnes i kalenderdager – derfor må datoen regnes
// fra dagens Oslo-dato, ikke fra et klokkeslett. Ellers blir «8 dager siden» til
// 7 kalenderdager når testen kjøres sent på kvelden, og kursen feilaktig fersk.
const daysAgoDate = (days) => {
  const [year, month, day] = osloDate().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - days))
    .toISOString()
    .slice(0, 10);
};

// Syntetiske varepar med kjent alder på prisene og valutakursen.
function pairRows({ noAge, seAge, rateAge, id }) {
  const noObs = {
    id: `obs-no-${id}`,
    product_id: `no-${id}`,
    store_id: "meny",
    store_name: "MENY",
    store_country: "NO",
    currency: "NOK",
    source: "meny",
    price_type: "regular",
    price: 30,
    is_current: true,
    confirmed_at: daysAgo(noAge),
  };
  const seObs = {
    id: `obs-se-${id}`,
    product_id: `se-${id}`,
    store_id: "maximat",
    store_name: "MaxiMat",
    store_country: "SE",
    currency: "SEK",
    source: "primat",
    price_type: "regular",
    price: 25,
    is_current: true,
    valid_until: "2099-12-31",
    confirmed_at: daysAgo(seAge),
  };
  const match = {
    id: `m-${id}`,
    no_product_id: `no-${id}`,
    se_product_id: `se-${id}`,
    status: "approved",
  };
  return {
    items: [{ id: `item-${id}`, product_id: `se-${id}`, quantity: 1 }],
    products: {
      [`no-${id}`]: {
        id: `no-${id}`,
        name: "Testost norsk",
        country: "NO",
        quantity: 1000,
        unit: "g",
      },
      [`se-${id}`]: {
        id: `se-${id}`,
        name: "Testost svensk",
        country: "SE",
        quantity: 1000,
        unit: "g",
      },
    },
    obs: { [`no-${id}`]: [noObs], [`se-${id}`]: [seObs] },
    matchByProduct: { [`no-${id}`]: match, [`se-${id}`]: match },
    rate: { currency: "SEK", rate: 100, rate_date: daysAgoDate(rateAge) },
  };
}

function rowsFor(buildShoppingRows, specs) {
  const rows = [];
  for (const spec of specs) {
    const { items, products, obs, matchByProduct, rate } = pairRows(spec);
    rows.push(...buildShoppingRows(items, products, obs, matchByProduct, rate));
  }
  return rows;
}

test("årsaksteksten i handlelisten skiller pris, valutakurs og begge", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: GuidedNote } = await server.ssrLoadModule(
      "/src/components/shopping/GuidedNote.jsx",
    );
    const { buildShoppingRows } = await server.ssrLoadModule(
      "/src/lib/shopping.js",
    );
    const render = (rows) =>
      renderToStaticMarkup(
        React.createElement(GuidedNote, {
          guidedRows: rows.filter((row) => row.cmp.status === "guided"),
          totalRows: rows.length,
        }),
      );

    // 1. Bare prisene er gamle – kursen er fersk.
    const priceOnly = rowsFor(buildShoppingRows, [
      { id: "a", noAge: 8, seAge: 8, rateAge: 1 },
    ]);
    assert.equal(priceOnly[0].cmp.status, "guided");
    assert.deepEqual(priceOnly[0].cmp.cause, ["price"]);
    const priceHtml = render(priceOnly);
    assert.match(priceHtml, /1 av 1 varer inngår ikke i totalsummen/);
    assert.match(priceHtml, /veiledende priser \(kontrollert 8–30 dager siden\)/);
    assert.doesNotMatch(priceHtml, /valutakurs/);

    // 2. Bare valutakursen er gammel – prisene er ferske.
    const rateOnly = rowsFor(buildShoppingRows, [
      { id: "b", noAge: 1, seAge: 1, rateAge: 8 },
    ]);
    assert.equal(rateOnly[0].cmp.status, "guided");
    assert.deepEqual(rateOnly[0].cmp.cause, ["rate"]);
    const rateHtml = render(rateOnly);
    assert.match(rateHtml, /veiledende valutakurs \(8–30 dager gammel\)/);
    assert.doesNotMatch(rateHtml, /veiledende priser/);

    // 3. Både prisene og kursen er gamle.
    const both = rowsFor(buildShoppingRows, [
      { id: "c", noAge: 9, seAge: 9, rateAge: 9 },
    ]);
    assert.deepEqual(both[0].cmp.cause, ["price", "rate"]);
    const bothHtml = render(both);
    assert.match(bothHtml, /både veiledende priser og valutakurs/);
    assert.doesNotMatch(bothHtml, /veiledende priser \(kontrollert/);

    // 4. Ulike årsaker på ulike varer – begge tekstene, uten å slå dem sammen.
    const mixed = rowsFor(buildShoppingRows, [
      { id: "d", noAge: 8, seAge: 8, rateAge: 1 },
      { id: "e", noAge: 1, seAge: 1, rateAge: 8 },
      { id: "f", noAge: 1, seAge: 1, rateAge: 1 },
    ]);
    const mixedHtml = render(mixed);
    assert.match(mixedHtml, /2 av 3 varer inngår ikke i totalsummen/);
    assert.match(mixedHtml, /1 med veiledende priser/);
    assert.match(mixedHtml, /1 med veiledende valutakurs/);

    // 5. Ingen veiledende varer – ingen merking.
    const fresh = rowsFor(buildShoppingRows, [
      { id: "g", noAge: 1, seAge: 1, rateAge: 1 },
    ]);
    assert.equal(fresh[0].cmp.status, "ok");
    assert.equal(render(fresh), "");
  } finally {
    await server.close();
  }
});