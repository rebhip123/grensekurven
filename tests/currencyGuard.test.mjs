import test from "node:test";
import assert from "node:assert/strict";
import {
  RATE_GUIDED_LABEL,
  FUEL_USER_REPORT_SOURCE,
  calendarAgeDays,
  convertSekToNok,
  fuelPriceFreshness,
  isUserReportedFuel,
  osloDate,
  rateGuard,
  rateStatus,
  weakBasis,
} from "../base44/shared/pricePolicy.js";
import { seToNok, comparePair, fuelComparison, priceInfo } from "../src/lib/pricing.js";
import { savingTotals } from "../src/lib/shopping.js";

// Fast klokke: torsdag 29. oktober 2026, 13:00 i Oslo (etter sommertid).
// Alle aldersgrenser testes mot denne datoen, aldri mot kjøretidspunktet.
const NOW = new Date("2026-10-29T12:00:00Z");
const TODAY = "2026-10-29";

// Kursdato n kalenderdager før i dag, i Europe/Oslo.
function osloDaysAgo(days) {
  const [year, month, day] = osloDate().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - days))
    .toISOString()
    .slice(0, 10);
}

const todayGuard = () => rateStatus({ rate: 100, rate_date: osloDate() });
const SIZE = { qty: 1000, unit: "g" };
const noObs = {
  price: 30,
  currency: "NOK",
  price_type: "regular",
  is_current: true,
  store_country: "NO",
  store_id: "no-1",
  confirmed_at: new Date(Date.now() - 2 * 86400000).toISOString(),
};
const seObs = {
  price: 20,
  currency: "SEK",
  price_type: "regular",
  is_current: true,
  store_country: "SE",
  store_id: "se-1",
  confirmed_at: new Date(Date.now() - 2 * 86400000).toISOString(),
};

// 1. En vakt må ha dokumentert kursdato. Et tall alene er ikke en kurs.
test("en vakt uten dokumentert kursdato gir ingen omregning", () => {
  const forged = { key: "valid", value: 100, age_days: 0 };
  assert.equal(convertSekToNok(100, forged, NOW), null);
  assert.equal(rateGuard(forged, NOW).key, "missing");
  assert.equal(rateGuard(forged, NOW).reason, "no_date");
  assert.equal(
    convertSekToNok(100, { key: "valid", value: 100, age_days: 0, date: null }, NOW),
    null,
  );
  // En rå kursrad uten kursdato gir heller ingen omregning.
  assert.equal(rateGuard({ rate: 100 }, NOW).key, "missing");
});

// 2. En tidligere gyldig vakt vurderes på nytt mot dagens dato.
test("en tidligere gyldig vakt blir veiledende og til slutt ubrukelig", () => {
  const valid = rateStatus({ rate: 100, rate_date: "2026-10-28" }, NOW);
  assert.equal(valid.key, "valid");
  assert.equal(convertSekToNok(100, valid, NOW), 100);

  const eightDaysLater = new Date("2026-11-05T12:00:00Z"); // 8 dager
  const guided = rateGuard(valid, eightDaysLater);
  assert.equal(guided.key, "guided");
  assert.equal(guided.label, RATE_GUIDED_LABEL);
  assert.equal(guided.date, "2026-10-28");

  const tooOld = new Date("2026-11-28T12:00:00Z"); // 31 dager
  assert.equal(rateGuard(valid, tooOld).key, "missing");
  assert.equal(convertSekToNok(100, valid, tooOld), null);
});

// 3. Grensene 0–7 / 8–30 / over 30 kalenderdager.
test("valutakursens grenser er 7, 8, 30 og 31 kalenderdager", () => {
  const status = (date) => rateStatus({ rate: 100, rate_date: date }, NOW).key;
  assert.equal(status("2026-10-22"), "valid"); // 7 dager
  assert.equal(status("2026-10-21"), "guided"); // 8 dager
  assert.equal(status("2026-09-29"), "guided"); // 30 dager
  assert.equal(status("2026-09-28"), "missing"); // 31 dager
});

// 4. Døgnskifte og sommertid regnes i Europe/Oslo, ikke i UTC.
test("kursalder regnes i kalenderdager i Europe/Oslo", () => {
  const lateUtc = new Date("2026-10-29T23:30:00Z"); // 00:30 den 30. i Oslo
  assert.equal(osloDate(lateUtc), "2026-10-30");
  assert.equal(calendarAgeDays(TODAY, lateUtc), 1);
  assert.equal(calendarAgeDays(TODAY, new Date("2026-10-29T22:00:00Z")), 0);
  // Sommertidsslutt 25. oktober og sommertidsstart 29. mars gir fortsatt
  // hele kalenderdager, ikke 23- eller 25-timersdøgn.
  assert.equal(calendarAgeDays("2026-10-24", new Date("2026-10-27T12:00:00Z")), 3);
  assert.equal(calendarAgeDays("2026-03-28", new Date("2026-03-31T12:00:00Z")), 3);
  // Helg teller som kalenderdager: fredag til mandag er tre dager.
  assert.equal(calendarAgeDays("2026-10-23", new Date("2026-10-26T12:00:00Z")), 3);
  assert.equal(rateStatus({ rate: 100, rate_date: "2026-10-23" }, new Date("2026-10-26T12:00:00Z")).key, "valid");
});

// 5. Ubrukelige kursgrunnlag gir aldri omregning.
test("ugyldig, framtidig eller manglende kursdato og kursverdi gir ingen omregning", () => {
  for (const value of [0, -1, "100", NaN, Infinity, null]) {
    const result = rateStatus({ rate: value, rate_date: TODAY }, NOW);
    assert.equal(result.key, "missing");
    assert.equal(convertSekToNok(100, result, NOW), null);
  }
  assert.equal(rateStatus({ rate: 100, rate_date: "2026-11-05" }, NOW).reason, "future_date");
  assert.equal(rateStatus({ rate: 100, rate_date: "2026-02-31" }, NOW).reason, "invalid_date");
  assert.equal(rateStatus({ rate: 100, rate_date: "i går" }, NOW).reason, "invalid_date");
  assert.equal(rateStatus({ rate: 100 }, NOW).reason, "no_date");
  // Appens felles omregner avviser også et løst kurstall.
  assert.equal(seToNok(100, 100), null);
});

// 6. Det svakeste grunnlaget styrer, og årsaken følger med.
test("det svakeste grunnlaget av pris og kurs styrer sammenligningen", () => {
  const rate = todayGuard();
  assert.equal(weakBasis("fresh", rate).key, "confirmed");
  assert.deepEqual(weakBasis("guided", rate), { key: "guided", causes: ["price"] });
  assert.deepEqual(weakBasis("demo", rate), { key: "demo", causes: ["price"] });
  assert.deepEqual(weakBasis("missing", rate), { key: "blocked", causes: ["price"] });

  const oldRate = rateStatus({ rate: 100, rate_date: osloDaysAgo(9) });
  const deadRate = rateStatus({ rate: 100, rate_date: osloDaysAgo(31) });
  assert.deepEqual(weakBasis("fresh", oldRate), { key: "guided", causes: ["rate"] });
  assert.deepEqual(weakBasis("guided", oldRate), {
    key: "guided",
    causes: ["price", "rate"],
  });
  assert.deepEqual(weakBasis("fresh", deadRate), { key: "blocked", causes: ["rate"] });
});

// 7. Ferske priser med gammel kurs er aldri en bekreftet besparelse.
test("ferske priser med gammel valutakurs gir veiledende, ikke bekreftet", () => {
  const rate = todayGuard();
  const confirmed = comparePair(
    priceInfo([noObs], "NO", { rate }),
    priceInfo([seObs], "SE", { rate }),
    { rate, noSize: SIZE, seSize: SIZE },
  );
  assert.equal(confirmed.status, "ok");
  assert.deepEqual(confirmed.cause, []);

  const oldRate = rateStatus({ rate: 100, rate_date: osloDaysAgo(9) });
  const guided = comparePair(
    priceInfo([noObs], "NO", { rate: oldRate }),
    priceInfo([seObs], "SE", { rate: oldRate }),
    { rate: oldRate, noSize: SIZE, seSize: SIZE },
  );
  assert.equal(guided.status, "guided");
  assert.deepEqual(guided.cause, ["rate"]);
  assert.ok(Number.isFinite(guided.savingKr));

  const deadRate = rateStatus({ rate: 100, rate_date: osloDaysAgo(31) });
  const blocked = comparePair(
    priceInfo([noObs], "NO", { rate: deadRate }),
    priceInfo([seObs], "SE", { rate: deadRate }),
    { rate: deadRate, noSize: SIZE, seSize: SIZE },
  );
  assert.equal(blocked.status, "missing");
  assert.deepEqual(blocked.cause, ["rate"]);
  assert.equal(blocked.savingKr, undefined);
});

// 8. Feil prisvaluta gir ingen beregning, i begge retninger.
test("feil prisvaluta gir ingen beregning i noen retning", () => {
  const rate = todayGuard();
  // NOK-pris på den svenske siden.
  const seWrong = priceInfo([{ ...seObs, currency: "NOK" }], "SE", { rate });
  assert.equal(seWrong.obs, null);
  assert.equal(seWrong.nok, null);
  // SEK-pris på den norske siden.
  const noWrong = priceInfo([{ ...noObs, currency: "SEK" }], "NO", { rate });
  assert.equal(noWrong.obs, null);
  assert.equal(noWrong.nok, null);

  const cmp = comparePair(
    noWrong,
    priceInfo([{ ...seObs, currency: "NOK" }], "SE", { rate }),
    { rate, noSize: SIZE, seSize: SIZE },
  );
  assert.equal(cmp.status, "missing");
  assert.deepEqual(cmp.cause, ["price"]);
});

// 9. Bekreftede summer utelater veiledende og manglende grunnlag.
test("bekreftede summer utelater veiledende grunnlag", () => {
  const rows = [
    { cmp: { status: "ok", cause: [] }, noReferenceCost: 100, seReferenceCost: 80 },
    {
      cmp: { status: "guided", cause: ["rate"] },
      noReferenceCost: 200,
      seReferenceCost: 100,
    },
    { cmp: { status: "missing" }, noReferenceCost: 50, seReferenceCost: 40 },
  ];
  assert.deepEqual(savingTotals(rows), {
    count: 1,
    noTotal: 100,
    seTotal: 80,
    saving: 20,
    savingPct: 20,
  });
});

// 10. Drivstoff: 48-timersgrensen for brukerrapporter står fast, uansett kurs.
test("brukerrapportert drivstoff er bare bekreftet i 48 timer", () => {
  const now = Date.parse("2026-10-29T20:00:00Z");
  const rate = { rate: 100, rate_date: "2026-10-29" };
  const report = (hours) => ({
    country: "SE",
    fuel: "bensin95",
    price: 20,
    currency: "SEK",
    source: FUEL_USER_REPORT_SOURCE,
    station_or_area: "Strömstad",
    price_date: new Date(now - hours * 3600000).toISOString(),
  });
  const admin = {
    country: "NO",
    fuel: "bensin95",
    price: 22,
    currency: "NOK",
    source: "Administrasjon",
    station_or_area: "Oslo",
    price_date: new Date(now - 3 * 3600000).toISOString(),
  };

  assert.equal(isUserReportedFuel(report(1)), true);
  assert.equal(isUserReportedFuel(admin), false);

  // Før 48 timer: oppdatert og med beregnet forskjell.
  assert.equal(fuelPriceFreshness(report(47), now).key, "fresh");
  assert.ok(fuelComparison(admin, report(47), rate, 40, now).difference != null);

  // Nøyaktig 48 timer er fortsatt innenfor, ett minutt over er utdatert.
  assert.equal(fuelPriceFreshness(report(48), now).key, "fresh");
  assert.equal(fuelPriceFreshness(report(48.02), now).key, "missing");
  assert.equal(fuelPriceFreshness(report(49), now).key, "missing");

  // 72 timer: aldri bekreftet forskjell – verken med gyldig kurs eller ei.
  const stale = fuelComparison(admin, report(72), rate, 40, now);
  assert.equal(stale.difference, null);
  assert.equal(stale.seCost, null);
  assert.ok(stale.causes.includes("price"));
  assert.equal(fuelPriceFreshness(report(72), now).key, "missing");
  // Prisen blir utdatert, aldri «veiledende», selv om den er under 7 dager.
  assert.notEqual(fuelPriceFreshness(report(72), now).key, "guided");
});

// 11. Prismerkingen og kalkulatoren bruker samme ferskhetsregel.
test("drivstoffmerking og kalkulator er enige ved alle grenser", () => {
  const now = Date.parse("2026-10-29T20:00:00Z");
  const rate = { rate: 100, rate_date: "2026-10-29" };
  const admin = {
    country: "NO",
    fuel: "diesel",
    price: 21,
    currency: "NOK",
    source: "Administrasjon",
    price_date: new Date(now - 3600000).toISOString(),
  };
  for (const hours of [0.5, 1, 24, 47, 48, 48.02, 49, 72, 24 * 8]) {
    const row = {
      country: "SE",
      fuel: "diesel",
      price: 19,
      currency: "SEK",
      source: FUEL_USER_REPORT_SOURCE,
      price_date: new Date(now - hours * 3600000).toISOString(),
    };
    const mark = fuelPriceFreshness(row, now);
    const calc = fuelComparison(admin, row, rate, 10, now);
    assert.equal(calc.priceStatus.se.key, mark.key, `avvik ved ${hours} timer`);
    assert.equal(calc.difference != null, mark.key === "fresh", `avvik ved ${hours} timer`);
  }
});