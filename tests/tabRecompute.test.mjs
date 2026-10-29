import test from "node:test";
import assert from "node:assert/strict";
import { osloDate } from "../base44/shared/pricePolicy.js";
import { buildCatalogRows } from "../src/lib/catalog.js";
import {
  buildShoppingRows,
  guidedSummary,
  savingTotals,
  swedishEstimate,
} from "../src/lib/shopping.js";
import { fuelComparison } from "../src/lib/pricing.js";

const RealDate = Date;
const DAY = 86400000;
const HOUR = 3600000;
const T0 = RealDate.parse("2026-10-01T10:00:00.000Z");

// Klokken fryses på et bestemt tidspunkt. Appen leser klokken når den regner,
// så dette er nøyaktig det som skjer når fanen blir aktiv igjen senere.
function at(millis, run) {
  class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(millis);
      else super(...args);
    }
    static now() {
      return millis;
    }
  }
  globalThis.Date = FakeDate;
  try {
    return run();
  } finally {
    globalThis.Date = RealDate;
  }
}

const isoAt = (offset) => new RealDate(T0 + offset).toISOString();
const dateAt = (offset) => osloDate(new RealDate(T0 + offset));

function noObs(confirmedAt) {
  return {
    id: "obs-no",
    product_id: "no-1",
    store_id: "meny",
    store_name: "MENY",
    store_country: "NO",
    currency: "NOK",
    source: "meny",
    price_type: "regular",
    price: 30,
    is_current: true,
    confirmed_at: confirmedAt,
  };
}

function seObs(confirmedAt) {
  return {
    id: "obs-se",
    product_id: "se-1",
    store_id: "maximat",
    store_name: "MaxiMat",
    store_country: "SE",
    currency: "SEK",
    source: "primat",
    price_type: "regular",
    price: 25,
    is_current: true,
    valid_until: "2099-12-31",
    confirmed_at: confirmedAt,
  };
}

const rateRow = (rateDate) => ({
  currency: "SEK",
  rate: 100,
  rate_date: rateDate,
});

// Samme rådata hele veien – bare klokken flyttes.
function catalogPayload(noAt, seAt, rateDate) {
  return {
    items: [
      { id: "se-1", name: "Testost svensk", country: "SE", quantity: 1000, unit: "g" },
    ],
    observations: [seObs(seAt)],
    related_products: [
      { id: "no-1", name: "Testost norsk", country: "NO", quantity: 1000, unit: "g" },
    ],
    related_observations: [noObs(noAt)],
    matches: [
      {
        id: "m-1",
        no_product_id: "no-1",
        se_product_id: "se-1",
        status: "approved",
      },
    ],
    rate: rateRow(rateDate),
  };
}

function shoppingRows(noAt, seAt, rateDate) {
  const match = {
    id: "m-1",
    no_product_id: "no-1",
    se_product_id: "se-1",
    status: "approved",
  };
  return buildShoppingRows(
    [{ id: "item-1", product_id: "se-1", quantity: 1 }],
    {
      "no-1": { id: "no-1", name: "Testost norsk", country: "NO", quantity: 1000, unit: "g" },
      "se-1": { id: "se-1", name: "Testost svensk", country: "SE", quantity: 1000, unit: "g" },
    },
    { "no-1": [noObs(noAt)], "se-1": [seObs(seAt)] },
    { "no-1": match, "se-1": match },
    rateRow(rateDate),
  );
}

test("varesøket regner radene på nytt når aldersgrensene passeres", () => {
  // Priser og kurs kontrollert samtidig: ferskt, deretter veiledende, til slutt ubrukelig.
  const payload = catalogPayload(isoAt(0), isoAt(0), dateAt(0));
  const statusAt = (offset) =>
    at(T0 + offset, () => buildCatalogRows(payload)[0]);

  const fresh = statusAt(0);
  assert.equal(fresh.status, "ok");
  assert.doesNotMatch(fresh.savingText, /Veiledende/);

  const day7 = statusAt(7 * DAY);
  assert.equal(day7.status, "ok", "7 dager er fortsatt bekreftet");

  const day8 = statusAt(8 * DAY + HOUR);
  assert.equal(day8.status, "guided", "8 dager er veiledende");
  assert.match(day8.savingText, /^Veiledende pris og valutakurs – ikke bekreftet/);

  const day31 = statusAt(31 * DAY + HOUR);
  assert.equal(day31.status, "missing", "over 30 dager gir ingen sammenligning");
  assert.equal(day31.savingText, null);
  assert.equal(day31.saving, null);
});

test("varesøket skiller gammel pris fra gammel kurs i samme rådata", () => {
  // Prisene kontrolleres senere enn kursen: 1. oktober er prisen framtidig og
  // ubekreftet, 9. oktober er prisen fersk og bare kursen gammel.
  const priceLater = catalogPayload(isoAt(7 * DAY), isoAt(7 * DAY), dateAt(0));
  assert.equal(
    at(T0, () => buildCatalogRows(priceLater)[0].status),
    "missing",
    "en kontrolltid i framtiden er aldri bekreftet",
  );
  const rateOnly = at(T0 + 8 * DAY + HOUR, () => buildCatalogRows(priceLater)[0]);
  assert.equal(rateOnly.status, "guided");
  assert.match(rateOnly.savingText, /^Veiledende valutakurs – ikke bekreftet/);

  // Kursen er ferskere enn prisene: bare prisen er gammel.
  const rateLater = catalogPayload(isoAt(0), isoAt(0), dateAt(7 * DAY));
  assert.equal(at(T0, () => buildCatalogRows(rateLater)[0].status), "missing");
  const priceOnly = at(T0 + 8 * DAY + HOUR, () => buildCatalogRows(rateLater)[0]);
  assert.equal(priceOnly.status, "guided");
  assert.match(priceOnly.savingText, /^Veiledende – ikke bekreftet/);
});

test("handlelistebeløpet på forsiden mister besparelsen når grensene passeres", () => {
  const confirmed = () => shoppingRows(isoAt(0), isoAt(0), dateAt(0));

  const fresh = at(T0, () => {
    const rows = confirmed();
    return { rows, totals: savingTotals(rows), swedish: swedishEstimate(rows) };
  });
  assert.equal(fresh.rows[0].cmp.status, "ok");
  assert.ok(fresh.totals.saving > 0);
  assert.equal(fresh.totals.count, 1);

  const day8 = at(T0 + 8 * DAY + HOUR, () => {
    const rows = confirmed();
    return { rows, totals: savingTotals(rows), swedish: swedishEstimate(rows) };
  });
  assert.equal(day8.rows[0].cmp.status, "guided");
  assert.equal(day8.totals.saving, null, "veiledende par gir ingen bekreftet besparelse");
  assert.equal(day8.totals.count, 0);
  assert.ok(day8.swedish.estimate > 0, "prisoverslaget står, besparelsen forsvinner");

  const day31 = at(T0 + 31 * DAY + HOUR, () => {
    const rows = confirmed();
    return { rows, totals: savingTotals(rows), swedish: swedishEstimate(rows) };
  });
  assert.equal(day31.rows[0].noReferenceCost, null);
  assert.equal(day31.totals.saving, null);
  assert.equal(day31.swedish.estimate, null, "uten brukbar kurs finnes ingen NOK-verdi");

  // Merkingen som vises i handlelisten følger årsaken, ikke bare tallet.
  const noteAt = (offset) =>
    at(T0 + offset, () => {
      const rows = confirmed();
      const guided = rows.filter((row) => row.cmp.status === "guided");
      return guidedSummary(guided, rows.length);
    });
  assert.equal(noteAt(0), null);
  assert.match(noteAt(8 * DAY + HOUR), /veiledende priser og valutakurs/);
  assert.equal(noteAt(31 * DAY + HOUR), null);
});

test("drivstoffrapporten faller ut av kalkulatoren etter 48 timer", () => {
  const report = (country, price, currency) => ({
    country,
    fuel: "bensin95",
    price,
    currency,
    source: "user_report",
    price_date: isoAt(0),
  });
  const noRow = report("NO", 20, "NOK");
  const seRow = report("SE", 18, "SEK");
  // Kursen er brukbar i hele testen, så bare 48-timersgrensen kan endre svaret.
  const rate = rateRow(dateAt(0));

  const within = at(T0 + 47 * HOUR, () => fuelComparison(noRow, seRow, rate, 40));
  assert.equal(within.rate.key, "valid");
  assert.ok(within.noCost != null && within.seCost != null);
  assert.ok(within.difference != null);

  const past = at(T0 + 49 * HOUR, () => fuelComparison(noRow, seRow, rate, 40));
  assert.equal(past.rate.key, "valid");
  assert.equal(past.priceStatus.no.key, "missing");
  assert.equal(past.priceStatus.no.description, "Brukerrapport eldre enn 48 timer");
  assert.equal(past.noCost, null);
  assert.equal(past.seCost, null);
  assert.equal(past.difference, null);
  assert.ok(past.causes.includes("price"));
});