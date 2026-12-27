import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  CURATED_FUEL_STATIONS,
  PRIORITY_AREAS,
  buildStationOptions,
  fuelAreaPriority,
  inferAreaLabel,
  normalizeStationName,
} from "../src/lib/fuelStations.js";
import {
  fuelCalculatorView,
  fuelStationsOverview,
  pickFuelPrice,
} from "../src/lib/fuelView.js";
import {
  loadFuelOverviewPrices,
  loadFuelOverviewWithMeta,
} from "../src/lib/fuelPriceFeed.js";
import {
  FUEL_USER_REPORT_SOURCE,
  fuelPriceFreshness,
} from "../src/lib/pricing.js";
import {
  validatePhotoUri,
  validateReport,
} from "../base44/shared/fuelReportValidation.ts";
import {
  handleModerateFuelReport,
  handleSubmitFuelReport,
} from "../base44/shared/fuelReportHandlers.js";
import {
  EU_ALLOWED_ORIGIN,
  assertEuDatesMatch,
  assertEuPriceDateFresh,
  discoverEuWeeklyUrl,
  parseEuWorkbookDateFromXml,
  verifyEuWorkbookDate,
} from "../base44/shared/fuelEuDiscovery.js";
import {
  fetchWithOriginCheckedRedirects,
} from "../base44/shared/safeFetch.js";

const NOW = Date.parse("2026-12-26T12:00:00Z");
const HOUR = 3600000;
const DAY = 86400000;
const VALID_RATE = { rate: 95.0, rate_date: "2026-12-26" };
const GUIDED_RATE = { rate: 95.0, rate_date: "2026-12-15" };

const hoursAgo = (h) => new Date(NOW - h * HOUR).toISOString();
const daysAgo = (d) => new Date(NOW - d * DAY).toISOString();

const makeRow = (overrides = {}) => ({
  id: overrides.id || undefined,
  country: "SE",
  fuel: "bensin95",
  price: 18.5,
  currency: "SEK",
  station_or_area: "OKQ8 Strömstad",
  is_average: false,
  source: FUEL_USER_REPORT_SOURCE,
  price_date: hoursAgo(2),
  ...overrides,
});

// Punkt 6: Verifiserte stasjoner med adresse og offisiell kilde
test("curated station list is verified with addresses and sources and excludes unverified Preem Strömstad", () => {
  for (const area of PRIORITY_AREAS) {
    assert.ok(
      CURATED_FUEL_STATIONS.some((s) => s.area === area),
      `Mangler kuratert stasjon for ${area}`
    );
  }
  assert.ok(
    !CURATED_FUEL_STATIONS.some((s) => /preem strömstad/i.test(s.name)),
    "Uverifisert Preem Strömstad skal ikke være i listen"
  );
  for (const station of CURATED_FUEL_STATIONS) {
    assert.ok(station.address && station.address.length > 8, `Mangler adresse for ${station.name}`);
    assert.ok(
      station.sourceUrl && station.sourceUrl.startsWith("https://"),
      `Mangler offisiell kilde-URL for ${station.name}`
    );
    assert.ok(station.verifiedAt, `Mangler verifiseringsdato for ${station.name}`);
  }
  const existing = [
    makeRow({ station_or_area: "  okq8   strömstad  ", country: "SE" }),
    makeRow({ station_or_area: "Preem Tanumshede", country: "SE" }),
    makeRow({ station_or_area: "Sverige", country: "SE", is_average: true }),
    makeRow({ station_or_area: "Uno-X Sarpsborg", country: "NO" }),
  ];
  const seOptions = buildStationOptions(existing, "SE");
  assert.equal(
    seOptions.filter((o) => normalizeStationName(o.name) === "okq8 strömstad").length,
    1
  );
  assert.ok(seOptions.some((o) => o.name === "Preem Tanumshede" && o.source === "existing"));
  assert.ok(!seOptions.some((o) => o.name === "Sverige"));
  assert.ok(!seOptions.some((o) => o.country === "NO"));
  assert.equal(fuelAreaPriority("Circle K Stromstad"), 0);
  assert.equal(fuelAreaPriority("OKQ8 Nordby"), 1);
  assert.equal(fuelAreaPriority("St1 Svinesund E6"), 2);
  assert.equal(fuelAreaPriority("Uno-X Høvleriet Halden"), 3);
  assert.equal(fuelAreaPriority("Preem Tanumshede"), 99);
  assert.equal(inferAreaLabel("OKQ8 Nordby", "SE"), "Nordby");
});

// Punkt 1: 48-timersgrense for ALLE lokale pumpepriser, også manuelt registrerte
test("enforces 48-hour freshness limit for ALL local pump prices including manual entries", () => {
  const manualLocalFresh = makeRow({
    id: "manual-fresh",
    source: "Administrasjon",
    is_average: false,
    station_or_area: "St1 Halden",
    country: "NO",
    currency: "NOK",
    price: 19.2,
    price_date: hoursAgo(47),
  });
  const manualLocalStale = makeRow({
    id: "manual-stale",
    source: "Administrasjon",
    is_average: false,
    station_or_area: "Esso Svinesundparken",
    country: "NO",
    currency: "NOK",
    price: 17.5,
    price_date: new Date(NOW - 48 * HOUR - 1000).toISOString(),
  });
  const nationalOlder = makeRow({
    id: "avg-5d",
    source: "ssb",
    is_average: true,
    station_or_area: "Norge",
    country: "NO",
    currency: "NOK",
    price: 23.4,
    price_date: daysAgo(5),
  });

  assert.equal(fuelPriceFreshness(manualLocalFresh, NOW).key, "fresh");
  assert.equal(fuelPriceFreshness(manualLocalStale, NOW).key, "missing");
  assert.equal(fuelPriceFreshness(manualLocalStale, NOW).label, "Utdatert");
  assert.match(fuelPriceFreshness(manualLocalStale, NOW).description, /48 timer/);
  // Landsgjennomsnitt beholder 7/30-dagersregelen
  assert.equal(fuelPriceFreshness(nationalOlder, NOW).key, "fresh");

  const view = fuelStationsOverview(
    [manualLocalFresh, manualLocalStale, nationalOlder],
    "bensin95",
    VALID_RATE,
    NOW
  );
  assert.deepEqual(view.freshStations.map((s) => s.id), ["manual-fresh"]);
  assert.deepEqual(view.outdatedStations.map((s) => s.id), ["manual-stale"]);
  assert.equal(view.averages.no.row.id, "avg-5d");
});

// Punkt 2: Mange rapporter fra én stasjon skjuler ikke andre stasjoner eller landsgjennomsnitt
test("loadFuelOverviewPrices separates averages and paginates locals so one station never crowds out others", async () => {
  const crowded = Array.from({ length: 120 }, (_, i) =>
    makeRow({
      id: `okq8-${i}`,
      country: "SE",
      fuel: "bensin95",
      station_or_area: "OKQ8 Nordby",
      price: 18.0 + (i % 5) * 0.1,
      price_date: new Date(NOW - i * 60000).toISOString(),
    })
  );
  const otherLocal = makeRow({
    id: "circlek-older",
    country: "SE",
    fuel: "bensin95",
    station_or_area: "Circle K Strömstad",
    price: 17.5,
    price_date: hoursAgo(20),
  });
  const avgSe = makeRow({
    id: "avg-se",
    country: "SE",
    fuel: "bensin95",
    is_average: true,
    source: "eu_weekly_oil_bulletin",
    station_or_area: "Sverige",
    price: 19.2,
    price_date: daysAgo(6),
  });
  const allRows = [...crowded, otherLocal, avgSe];

  const entity = {
    async filter(query, opts = {}) {
      const matched = allRows
        .filter(
          (r) =>
            r.country === query.country &&
            r.fuel === query.fuel &&
            r.is_average === query.is_average
        )
        .sort((a, b) => Date.parse(b.price_date) - Date.parse(a.price_date));
      const start = opts.cursor ? Number(opts.cursor) : opts.skip || 0;
      const limit = opts.limit || 100;
      const items = matched.slice(start, start + limit);
      const nextOffset = start + items.length;
      const hasMore = nextOffset < matched.length;
      return {
        items,
        has_more: hasMore,
        next_cursor: hasMore ? String(nextOffset) : null,
      };
    },
  };

  const loaded = await loadFuelOverviewPrices(entity, {
    averageLimit: 5,
    localPageSize: 50,
    maxLocalPages: 5,
  });
  assert.ok(loaded.some((r) => r.id === "avg-se"), "Landsgjennomsnitt skal alltid være med");
  assert.ok(loaded.some((r) => r.id === "circlek-older"), "Andre stasjoner på side 3 skal alltid være med");

  const view = fuelStationsOverview(loaded, "bensin95", VALID_RATE, NOW);
  assert.deepEqual(
    view.freshStations.map((s) => s.id),
    ["circlek-older", "okq8-0"]
  );
  assert.equal(view.averages.se.row.id, "avg-se");
});

// Punkt 3: Nyere ugyldige prisposter skal ikke skjule fortsatt gyldige observasjoner
test("newer invalid rows (wrong currency, missing currency, zero/negative/NaN price, future/invalid date) never mask valid observations", () => {
  const validSe = makeRow({
    id: "valid-se",
    country: "SE",
    currency: "SEK",
    station_or_area: "OKQ8 Strömstad",
    price: 18.4,
    price_date: hoursAgo(6),
  });
  const corruptRows = [
    makeRow({ id: "wrong-curr", currency: "NOK", price: 12.0, price_date: hoursAgo(1) }),
    makeRow({ id: "null-curr", currency: null, price: 13.0, price_date: hoursAgo(1) }),
    makeRow({ id: "zero-price", price: 0, price_date: hoursAgo(1) }),
    makeRow({ id: "neg-price", price: -5, price_date: hoursAgo(1) }),
    makeRow({ id: "nan-price", price: "abc", price_date: hoursAgo(1) }),
    makeRow({ id: "future-date", price: 10.0, price_date: new Date(NOW + 2 * HOUR).toISOString() }),
    makeRow({ id: "bad-date", price: 10.0, price_date: "ikke-en-dato" }),
  ];

  const view = fuelStationsOverview([validSe, ...corruptRows], "bensin95", VALID_RATE, NOW);
  assert.equal(view.excludedWrongCurrency, 1);
  assert.ok(view.excludedInvalidNewer >= 5);
  assert.deepEqual(view.freshStations.map((s) => s.id), ["valid-se"]);
  assert.equal(view.outdatedStations.length, 0);

  // Samme beskyttelse gjelder pickFuelPrice / landsgjennomsnitt
  assert.equal(pickFuelPrice([validSe, ...corruptRows], "SE", "bensin95", NOW).id, "valid-se");

  // Legacy-stasjon UTEN noen gyldig rad vises fortsatt i Utdatert
  const legacyOnly = makeRow({
    id: "legacy-only",
    country: "NO",
    currency: null,
    station_or_area: "Circle K Busterudgata",
    price: 19.9,
    price_date: hoursAgo(1),
  });
  const viewLegacy = fuelStationsOverview([legacyOnly], "bensin95", VALID_RATE, NOW);
  assert.equal(viewLegacy.freshStations.length, 0);
  assert.equal(viewLegacy.outdatedStations[0].id, "legacy-only");
  assert.equal(viewLegacy.outdatedStations[0].fresh.label, "Valuta mangler");
});

// Punkt 4: Skjul «Billigst» helt dersom valutakurs er veiledende (8–30 d) eller mangler
test("hides cheapest label completely when exchange rate is guided or missing, shows only when valid", () => {
  const se = makeRow({ id: "se", country: "SE", currency: "SEK", station_or_area: "OKQ8 Nordby", price: 17.5 });
  const no = makeRow({ id: "no", country: "NO", currency: "NOK", station_or_area: "St1 Halden", price: 19.5 });

  const valid = fuelStationsOverview([se, no], "bensin95", VALID_RATE, NOW);
  assert.equal(valid.canShowCheapestLabel, true);
  assert.equal(valid.hasGuidedSwedishFresh, false);
  assert.equal(valid.hasUnratedSwedishFresh, false);
  assert.equal(valid.cheapestFresh.id, "se");

  const guided = fuelStationsOverview([se, no], "bensin95", GUIDED_RATE, NOW);
  assert.equal(guided.hasGuidedSwedishFresh, true);
  assert.equal(guided.canShowCheapestLabel, false);

  const missing = fuelStationsOverview([se, no], "bensin95", null, NOW);
  assert.equal(missing.hasUnratedSwedishFresh, true);
  assert.equal(missing.canShowCheapestLabel, false);

  // En enkelt fersk stasjon skal heller ikke merkes som "billigst"
  const single = fuelStationsOverview([se], "bensin95", VALID_RATE, NOW);
  assert.equal(single.canShowCheapestLabel, false);
});

// Sortering & adskillelse mellom lokale priser og landsgjennomsnitt
test("sorts fresh stations cheapest-first in NOK and isolates national averages", () => {
  const rows = [
    makeRow({ id: "halden", country: "NO", currency: "NOK", station_or_area: "St1 Halden", price: 19.5 }),
    makeRow({ id: "nordby", country: "SE", currency: "SEK", station_or_area: "OKQ8 Nordby", price: 18.0 }),
    makeRow({ id: "stromstad", country: "SE", currency: "SEK", station_or_area: "OKQ8 Strömstad", price: 18.0 }),
    makeRow({ id: "svinesund", country: "NO", currency: "NOK", station_or_area: "Esso Svinesundparken", price: 18.2 }),
    makeRow({ id: "avg-no", country: "NO", currency: "NOK", is_average: true, source: "ssb", station_or_area: "Norge", price: 23.4, price_date: daysAgo(4) }),
  ];
  const view = fuelStationsOverview(rows, "bensin95", VALID_RATE, NOW);
  assert.deepEqual(
    view.freshStations.map((s) => s.id),
    ["stromstad", "nordby", "svinesund", "halden"]
  );
  assert.equal(view.averages.no.row.id, "avg-no");
  assert.equal(view.averages.se.row, null);
});

// Punkt 5: Tilgangsregler (RLS), servervalidering, duplikatvarsling, spamgrense og godkjenning
test("FuelReports RLS blocks direct non-admin create/read/update/delete", async () => {
  const schemaText = await readFile(
    new URL("../base44/entities/FuelReports.jsonc", import.meta.url),
    "utf8"
  );
  const schema = JSON.parse(schemaText);
  for (const op of ["read", "create", "update", "delete"]) {
    assert.deepEqual(
      schema.rls[op],
      { user_condition: { role: "admin" } },
      `RLS for FuelReports.${op} skal kreve admin`
    );
  }
});

test("validateReport and validatePhotoUri reject invalid currency, price, control chars, and unsafe photo URIs", () => {
  assert.equal(
    validateReport({
      country: "SE",
      currency: "SEK",
      fuel: "bensin95",
      price: "18,49",
      station_or_area: "OKQ8 Nordby",
      observed_at: new Date(NOW).toISOString(),
    }, NOW),
    null
  );
  assert.ok(validateReport({ country: "SE", currency: "NOK", fuel: "bensin95", price: 18.5, station_or_area: "OKQ8 Nordby", observed_at: new Date(NOW).toISOString() }, NOW));
  assert.ok(validateReport({ country: "SE", fuel: "bensin95", price: 3.5, station_or_area: "OKQ8 Nordby", observed_at: new Date(NOW).toISOString() }, NOW));
  assert.ok(validateReport({ country: "SE", fuel: "bensin95", price: 18.5, station_or_area: "OKQ8\nFake", observed_at: new Date(NOW).toISOString() }, NOW));
  assert.ok(validateReport({ country: "SE", fuel: "bensin95", price: 18.5, station_or_area: "OKQ8 Nordby", observed_at: new Date(NOW + 2 * HOUR).toISOString() }, NOW));
  assert.equal(validatePhotoUri("private://bucket/file-123.jpg"), null);
  assert.equal(validatePhotoUri(null), null);
  assert.ok(validatePhotoUri("javascript:alert(1)"));
  assert.ok(validatePhotoUri("https://evil.example/a.png"));
  assert.ok(validatePhotoUri("data:image/png;base64,abc"));
});

test("submit and moderate handlers enforce auth, admin role, forced pending status, spam limit, duplicate warning, and safe approval/rejection", async () => {
  const reports = [];
  const prices = [{ id: "nat-se", country: "SE", fuel: "bensin95", price: 19.0, currency: "SEK", is_average: true, source: "eu_weekly_oil_bulletin", price_date: daysAgo(2) }];
  let nextRep = 1;
  let nextPrice = 1;

  const makeClient = (user) => ({
    auth: {
      async me() {
        if (!user) throw Object.assign(new Error("Unauthorized"), { status: 401 });
        return user;
      },
    },
    asServiceRole: {
      entities: {
        FuelReports: {
          async filter(query) {
            return {
              items: reports.filter((r) =>
                Object.entries(query).every(([k, v]) => r[k] === v)
              ),
            };
          },
          async get(id) {
            return reports.find((r) => r.id === id) || null;
          },
          async create(row) {
            const created = { ...row, id: `rep-${nextRep++}`, created_date: new Date(NOW).toISOString() };
            reports.push(created);
            return created;
          },
          async update(id, patch) {
            const target = reports.find((r) => r.id === id);
            Object.assign(target, patch);
            return target;
          },
        },
        FuelPrices: {
          async get(id) {
            return prices.find((r) => r.id === id) || null;
          },
          async create(row) {
            const created = { ...row, id: `pub-${nextPrice++}` };
            prices.push(created);
            return created;
          },
          async update(id, patch) {
            const target = prices.find((r) => r.id === id);
            Object.assign(target, patch);
            return target;
          },
          async delete(id) {
            const idx = prices.findIndex((r) => r.id === id);
            if (idx >= 0) prices.splice(idx, 1);
          },
        },
      },
    },
  });

  const post = (body) =>
    new Request("http://localhost/fn", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  // 1. Uinnlogget avvises
  const unauth = await handleSubmitFuelReport(
    post({ country: "SE", fuel: "bensin95", price: 18.4, station_or_area: "OKQ8 Nordby", observed_at: new Date(NOW).toISOString() }),
    { createClientFromRequest: () => makeClient(null), clock: () => NOW }
  );
  assert.equal(unauth.status, 401);

  // 2. Klienten kan IKKE sette status: "approved" eller source eller currency
  const okRes = await handleSubmitFuelReport(
    post({
      country: "SE",
      fuel: "bensin95",
      price: 18.4,
      station_or_area: "OKQ8 Nordby",
      observed_at: new Date(NOW).toISOString(),
      status: "approved",
      source: "ssb",
    }),
    { createClientFromRequest: () => makeClient({ id: "u1", role: "user" }), clock: () => NOW }
  );
  assert.equal(okRes.status, 200);
  assert.equal(reports[0].status, "pending");
  assert.equal(reports[0].source, "user_report");
  assert.equal(reports[0].currency, "SEK");

  // 3. Duplikat innen 24 t gir advarsel, force:true oppretter ny rapport
  const dupWarn = await handleSubmitFuelReport(
    post({ country: "SE", fuel: "bensin95", price: 18.4, station_or_area: "  okq8  nordby ", observed_at: new Date(NOW).toISOString() }),
    { createClientFromRequest: () => makeClient({ id: "u1", role: "user" }), clock: () => NOW }
  );
  assert.equal((await dupWarn.json()).status, "warning");
  assert.equal(reports.length, 1);

  const forced = await handleSubmitFuelReport(
    post({ country: "SE", fuel: "bensin95", price: 18.4, station_or_area: "OKQ8 Nordby", observed_at: new Date(NOW).toISOString(), force: true }),
    { createClientFromRequest: () => makeClient({ id: "u1", role: "user" }), clock: () => NOW }
  );
  assert.equal(forced.status, 200);
  assert.equal(reports.length, 2);

  // 4. Vanlig bruker kan IKKE godkjenne
  const forbidden = await handleModerateFuelReport(
    post({ id: reports[0].id, action: "approve" }),
    { createClientFromRequest: () => makeClient({ id: "u1", role: "user" }), clock: () => NOW }
  );
  assert.equal(forbidden.status, 403);

  // 5. Admin godkjenner -> publiserer lokal rad (is_average: false), rører ikke landssnitt
  const approved = await handleModerateFuelReport(
    post({ id: reports[0].id, action: "approve" }),
    { createClientFromRequest: () => makeClient({ id: "admin1", role: "admin" }), clock: () => NOW }
  );
  assert.equal(approved.status, 200);
  assert.equal(reports[0].status, "approved");
  const pubRow = prices.find((p) => p.id === reports[0].fuel_prices_id);
  assert.ok(pubRow);
  assert.equal(pubRow.is_average, false);
  assert.equal(pubRow.source, FUEL_USER_REPORT_SOURCE);

  // 6. Admin avviser -> sletter kun egen lokal rad, aldri landsgjennomsnitt
  const rejected = await handleModerateFuelReport(
    post({ id: reports[0].id, action: "reject" }),
    { createClientFromRequest: () => makeClient({ id: "admin1", role: "admin" }), clock: () => NOW }
  );
  assert.equal(rejected.status, 200);
  assert.equal(reports[0].status, "rejected");
  assert.equal(reports[0].fuel_prices_id, null);
  assert.ok(prices.some((p) => p.id === "nat-se"));
  assert.ok(!prices.some((p) => p.id === "pub-1"));

  // 7. Spambeskyttelse: maks 10 rapporter per 24 t per bruker
  for (let i = 0; i < 8; i += 1) {
    const r = await handleSubmitFuelReport(
      post({ country: "SE", fuel: "bensin95", price: 18.4, station_or_area: `Stasjon ${i}`, observed_at: new Date(NOW).toISOString(), force: true }),
      { createClientFromRequest: () => makeClient({ id: "u1", role: "user" }), clock: () => NOW }
    );
    assert.equal(r.status, 200);
  }
  const spam = await handleSubmitFuelReport(
    post({ country: "SE", fuel: "bensin95", price: 18.4, station_or_area: "Stasjon 11", observed_at: new Date(NOW).toISOString(), force: true }),
    { createClientFromRequest: () => makeClient({ id: "u1", role: "user" }), clock: () => NOW }
  );
  assert.equal(spam.status, 429);
});

// Punkt 7: Dynamisk oppdaging av nyeste EU-fil + domene-lås + avvisning av utdatert fil
test("discovers newest EU Weekly Oil Bulletin tax-inclusive xlsx link and enforces origin + 21-day rule", () => {
  const html = `
    <a href="https://evil.example/document/download/aaa?filename=Weekly%20Oil%20Bulletin%20Weekly%20prices%20with%20Taxes%20-%202026-12-21.xlsx">Evil</a>
    <a href="/document/download/old-id?filename=Weekly%20Oil%20Bulletin%20Weekly%20prices%20with%20Taxes%20-%202026-09-21.xlsx">Old</a>
    <a href="/document/download/no-tax?filename=Weekly%20Oil%20Bulletin%20Weekly%20prices%20without%20taxes%20-%202026-12-22.xlsx">Without taxes</a>
    <a href="/document/download/new-id?filename=Weekly%20Oil%20Bulletin%20Weekly%20prices%20with%20Taxes%20-%202026-12-21.xlsx">Newest</a>
  `;
  const found = discoverEuWeeklyUrl(html);
  assert.equal(new URL(found.url).origin, EU_ALLOWED_ORIGIN);
  assert.equal(found.filenameDate, "2026-12-21");
  assert.ok(found.url.includes("/document/download/new-id"));

  assert.equal(assertEuPriceDateFresh("2026-12-21", NOW), 5);
  assert.throws(
    () => assertEuPriceDateFresh("2026-09-21", NOW),
    /utdatert.*2026-09-21/i
  );
  assert.throws(() => discoverEuWeeklyUrl("<p>Ingen lenker</p>"));
  assert.throws(() =>
    discoverEuWeeklyUrl(html, "https://attacker.example/weekly-oil-bulletin_en")
  );
});

// Rev 3 – Punkt 1: Ufullstendig prisgrunnlag skal aldri kåre billigste stasjon
test("incomplete pagination (max pages, repeated cursor, empty/no-progress with has_more) disables cheapest label", async () => {
  const seRow = makeRow({ id: "se-1", country: "SE", station_or_area: "OKQ8 Nordby", price: 17.5, price_date: hoursAgo(2) });
  const noRow = makeRow({ id: "no-1", country: "NO", currency: "NOK", station_or_area: "Circle K Halden", price: 21.5, price_date: hoursAgo(2) });

  // 1a. Nådd sidegrense mens next_cursor fortsatt finnes
  const maxPagesEntity = {
    async filter(query, opts = {}) {
      if (query.is_average) return { items: [], has_more: false, next_cursor: null };
      if (query.country === "SE" && query.fuel === "bensin95") {
        const pageNo = opts.cursor ? Number(opts.cursor) : 0;
        return {
          items: [pageNo === 0 ? seRow : makeRow({ id: `se-p-${pageNo}`, price_date: hoursAgo(3 + pageNo) })],
          has_more: true,
          next_cursor: String(pageNo + 1),
        };
      }
      if (query.country === "NO" && query.fuel === "bensin95") {
        return { items: [noRow], has_more: false, next_cursor: null };
      }
      return { items: [], has_more: false, next_cursor: null };
    },
  };
  const maxRes = await loadFuelOverviewWithMeta(maxPagesEntity, { localPageSize: 1, maxLocalPages: 2 });
  assert.equal(maxRes.completeness.complete, false);
  assert.equal(maxRes.completeness.byFuel.bensin95, false);
  assert.equal(maxRes.completeness.byFuel.diesel, true);
  assert.equal(maxRes.completeness.groups["SE|bensin95"].reason, "max_pages_reached");

  const maxOverview = fuelStationsOverview(maxRes.rows, "bensin95", VALID_RATE, NOW, {
    isComplete: maxRes.completeness.byFuel.bensin95,
  });
  assert.equal(maxOverview.isComplete, false);
  assert.equal(maxOverview.canShowCheapestLabel, false);

  // 1b. Gjentatt cursor-løkke
  const loopEntity = {
    async filter(query) {
      if (query.is_average) return { items: [], has_more: false, next_cursor: null };
      if (query.country === "SE" && query.fuel === "bensin95") {
        return { items: [seRow], has_more: true, next_cursor: "same-cursor" };
      }
      return { items: query.country === "NO" && query.fuel === "bensin95" ? [noRow] : [], has_more: false, next_cursor: null };
    },
  };
  const loopRes = await loadFuelOverviewWithMeta(loopEntity, { localPageSize: 10, maxLocalPages: 5 });
  assert.equal(loopRes.completeness.byFuel.bensin95, false);
  assert.equal(loopRes.completeness.groups["SE|bensin95"].reason, "repeated_cursor");

  // 1c. has_more: true med tom side / null nye rader
  const emptyMoreEntity = {
    async filter(query) {
      if (query.is_average) return { items: [], has_more: false, next_cursor: null };
      if (query.country === "SE" && query.fuel === "bensin95") {
        return { items: [], has_more: true, next_cursor: null };
      }
      return { items: [], has_more: false, next_cursor: null };
    },
  };
  const emptyRes = await loadFuelOverviewWithMeta(emptyMoreEntity);
  assert.equal(emptyRes.completeness.byFuel.bensin95, false);
  assert.equal(emptyRes.completeness.groups["SE|bensin95"].reason, "empty_page_with_more");

  let callCount = 0;
  const noProgressEntity = {
    async filter(query) {
      if (query.is_average) return { items: [], has_more: false, next_cursor: null };
      if (query.country === "SE" && query.fuel === "bensin95") {
        callCount += 1;
        return { items: [seRow], has_more: true, next_cursor: null };
      }
      return { items: [], has_more: false, next_cursor: null };
    },
  };
  const noProgRes = await loadFuelOverviewWithMeta(noProgressEntity, { maxLocalPages: 5 });
  assert.equal(noProgRes.completeness.byFuel.bensin95, false);
  assert.equal(noProgRes.completeness.groups["SE|bensin95"].reason, "no_progress_with_more");
  assert.equal(callCount, 2);

  // 1d. Rå array på full sidestørrelse uten has_more-metadata er ufullstendig
  const rawArrayEntity = {
    async filter(query) {
      if (query.is_average) return [];
      if (query.country === "SE" && query.fuel === "bensin95") return [seRow];
      return [];
    },
  };
  const rawRes = await loadFuelOverviewWithMeta(rawArrayEntity, { localPageSize: 1, maxLocalPages: 3 });
  assert.equal(rawRes.completeness.byFuel.bensin95, false);
  assert.equal(rawRes.completeness.groups["SE|bensin95"].reason, "unknown_completeness_full_page");

  // 1e. Komplett grunnlag beholder Billigst-merking
  const completeOverview = fuelStationsOverview([seRow, noRow], "bensin95", VALID_RATE, NOW, {
    isComplete: true,
  });
  assert.equal(completeOverview.canShowCheapestLabel, true);
});

// Rev 3 – Punkt 2: Kalkulatoren blander aldri lokal pris og landsgjennomsnitt
test("fuelCalculatorView only compares local-vs-local or average-vs-average and never mixes scopes", () => {
  const localSe = makeRow({ id: "loc-se", country: "SE", currency: "SEK", is_average: false, station_or_area: "OKQ8 Nordby", price: 18.0, price_date: hoursAgo(2) });
  const localNo = makeRow({ id: "loc-no", country: "NO", currency: "NOK", is_average: false, station_or_area: "Circle K Halden", price: 21.0, price_date: hoursAgo(2) });
  const avgSe = makeRow({ id: "avg-se", country: "SE", currency: "SEK", is_average: true, source: "eu_weekly_oil_bulletin", station_or_area: "Sverige", price: 19.0, price_date: daysAgo(5) });
  const avgNo = makeRow({ id: "avg-no", country: "NO", currency: "NOK", is_average: true, source: "ssb", station_or_area: "Norge", price: 22.0, price_date: daysAgo(5) });

  // Lokal SE + bare landsgjennomsnitt NO -> skal IKKE blandes
  const mixed1 = fuelStationsOverview([localSe, avgNo], "bensin95", VALID_RATE, NOW);
  const calcMixed1 = fuelCalculatorView(mixed1, "bensin95", VALID_RATE, 40, NOW);
  assert.equal(calcMixed1.mode, "none");
  assert.equal(calcMixed1.differenceText, null);
  assert.match(calcMixed1.missingNote, /blandes ikke|sammenlignes ikke/i);

  // Lokal NO + bare landsgjennomsnitt SE -> skal IKKE blandes
  const mixed2 = fuelStationsOverview([localNo, avgSe], "bensin95", VALID_RATE, NOW);
  const calcMixed2 = fuelCalculatorView(mixed2, "bensin95", VALID_RATE, 40, NOW);
  assert.equal(calcMixed2.mode, "none");
  assert.equal(calcMixed2.differenceText, null);
  assert.match(calcMixed2.missingNote, /blandes ikke|sammenlignes ikke/i);

  // Lokal SE + begge landsgjennomsnitt -> faller rent tilbake til landsgjennomsnitt mot landsgjennomsnitt
  const avgPairOv = fuelStationsOverview([localSe, avgSe, avgNo], "bensin95", VALID_RATE, NOW);
  const calcAvg = fuelCalculatorView(avgPairOv, "bensin95", VALID_RATE, 40, NOW);
  assert.equal(calcAvg.mode, "average");
  assert.equal(calcAvg.basisLabel, "Landsgjennomsnitt");
  assert.equal(calcAvg.se.row.id, "avg-se");
  assert.equal(calcAvg.no.row.id, "avg-no");
  assert.ok(calcAvg.differenceText);

  // Fersk lokal SE + fersk lokal NO (ufullstendig) -> lokal mot lokal, tydelig merket ufullstendig
  const localIncompleteOv = fuelStationsOverview([localSe, localNo, avgSe, avgNo], "bensin95", VALID_RATE, NOW, { isComplete: false });
  const calcLocalInc = fuelCalculatorView(localIncompleteOv, "bensin95", VALID_RATE, 40, NOW);
  assert.equal(calcLocalInc.mode, "local");
  assert.equal(calcLocalInc.basisLabel, "Innlastede lokale priser");
  assert.match(calcLocalInc.incompleteNote, /ufullstendig/i);
  assert.equal(calcLocalInc.se.row.id, "loc-se");
  assert.equal(calcLocalInc.no.row.id, "loc-no");
});

// Rev 3 – Punkt 3a: Kontroller hvert omdirigeringshopp FØR neste HTTP-forespørsel
test("fetchWithOriginCheckedRedirects checks every hop before sending next request", async () => {
  const mkRedirect = (status, location) =>
    new Response(null, { status, headers: location ? { location } : {} });

  // Blokkering av fremmed domene på hopp 1 (før 2. kall gjøres!)
  const calledForeign = [];
  await assert.rejects(
    () =>
      fetchWithOriginCheckedRedirects(`${EU_ALLOWED_ORIGIN}/start`, {
        allowedOrigin: EU_ALLOWED_ORIGIN,
        fetcher: async (url, opts) => {
          calledForeign.push({ url, redirect: opts.redirect });
          return mkRedirect(302, "https://evil.example/payload.xlsx");
        },
      }),
    /domene/i
  );
  assert.equal(calledForeign.length, 1, "Skal aldri sende forespørsel til fremmed domene");
  assert.equal(calledForeign[0].redirect, "manual");

  // Blokkering av nedgradering til http:// før neste kall
  const calledHttp = [];
  await assert.rejects(
    () =>
      fetchWithOriginCheckedRedirects(`${EU_ALLOWED_ORIGIN}/start`, {
        allowedOrigin: EU_ALLOWED_ORIGIN,
        fetcher: async (url) => {
          calledHttp.push(url);
          return mkRedirect(301, "http://energy.ec.europa.eu/insecure.xlsx");
        },
      }),
    /HTTPS/i
  );
  assert.equal(calledHttp.length, 1);

  // Blokkering av løkke
  const calledLoop = [];
  await assert.rejects(
    () =>
      fetchWithOriginCheckedRedirects(`${EU_ALLOWED_ORIGIN}/a`, {
        allowedOrigin: EU_ALLOWED_ORIGIN,
        fetcher: async (url) => {
          calledLoop.push(url);
          return url.endsWith("/a") ? mkRedirect(302, "/b") : mkRedirect(302, "/a");
        },
      }),
    /løkke/i
  );
  assert.equal(calledLoop.length, 2);

  // Blokkering av maks hopp
  await assert.rejects(
    () =>
      fetchWithOriginCheckedRedirects(`${EU_ALLOWED_ORIGIN}/0`, {
        allowedOrigin: EU_ALLOWED_ORIGIN,
        maxRedirects: 2,
        fetcher: async (url) => {
          const n = Number(new URL(url).pathname.slice(1));
          return mkRedirect(302, `/${n + 1}`);
        },
      }),
    /For mange omdirigeringer/i
  );

  // Manglende Location-header
  await assert.rejects(
    () =>
      fetchWithOriginCheckedRedirects(`${EU_ALLOWED_ORIGIN}/missing`, {
        allowedOrigin: EU_ALLOWED_ORIGIN,
        fetcher: async () => mkRedirect(302, ""),
      }),
    /Location/i
  );

  // Gyldig same-origin https-omdirigering tillates
  const calledOk = [];
  const okRes = await fetchWithOriginCheckedRedirects(`${EU_ALLOWED_ORIGIN}/old`, {
    allowedOrigin: EU_ALLOWED_ORIGIN,
    fetcher: async (url) => {
      calledOk.push(url);
      if (url.endsWith("/old")) return mkRedirect(302, "/new/file.xlsx");
      return new Response("ok-body", { status: 200 });
    },
  });
  assert.equal(okRes.status, 200);
  assert.deepEqual(calledOk, [
    `${EU_ALLOWED_ORIGIN}/old`,
    `${EU_ALLOWED_ORIGIN}/new/file.xlsx`,
  ]);
});

// Rev 3 – Punkt 3b: Verifiser datoen inne i selve EU-prisfilen (A2)
test("verifies EU workbook A2 date against filename date and 21-day freshness limit", () => {
  const serialFor = (iso) =>
    Math.round((Date.parse(`${iso}T00:00:00.000Z`) - Date.UTC(1899, 11, 30)) / DAY);

  const wbXml = `<workbook><workbookPr date1904="0"/></workbook>`;
  const sharedStringsXml = `<sst><si><t>in EUR</t></si><si><t>Euro-super 95</t></si><si><t>Automotive gas oil</t></si></sst>`;
  const makeSheet = (isoDate) => `
    <worksheet><sheetData>
      <row r="1">
        <c r="A1" t="s"><v>0</v></c>
        <c r="B1" t="s"><v>1</v></c>
        <c r="C1" t="s"><v>2</v></c>
      </row>
      <row r="2">
        <c r="A2"><v>${serialFor(isoDate)}</v></c>
        <c r="B2" t="inlineStr"><is><t>1000 l</t></is></c>
        <c r="C2" t="inlineStr"><is><t>1000 l</t></is></c>
        <c r="D2"/>
      </row>
    </sheetData></worksheet>
  `;

  // Fersk fil der A2 og filnavn stemmer -> godkjent
  const freshDate = parseEuWorkbookDateFromXml(wbXml, makeSheet("2026-12-21"), sharedStringsXml);
  assert.equal(freshDate, "2026-12-21");
  assert.deepEqual(
    verifyEuWorkbookDate(freshDate, { filenameDate: "2026-12-21", now: NOW }),
    { date: "2026-12-21", ageDays: 5 }
  );

  // Utdatert A2-dato selv om filnavnet later som filen er fersk -> avvist
  const staleDate = parseEuWorkbookDateFromXml(wbXml, makeSheet("2026-09-21"), sharedStringsXml);
  assert.throws(
    () => verifyEuWorkbookDate(staleDate, { filenameDate: "2026-12-21", now: NOW }),
    /stemmer ikke/i
  );
  assert.throws(() => assertEuDatesMatch("2026-12-14", "2026-12-21"), /stemmer ikke/i);
  assert.throws(
    () => verifyEuWorkbookDate(staleDate, { filenameDate: null, now: NOW }),
    /utdatert.*2026-09-21/i
  );

  // Ugyldig kalenderdato som Date.parse ellers ville rullet over
  assert.throws(() => assertEuPriceDateFresh("2026-02-31", NOW), /Uleselig dato/i);
});
