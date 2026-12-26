import {
  convertSekToNok,
  DIFF_MARKS,
  fuelComparison,
  fuelDifferenceText,
  fuelPriceFreshness,
  isUserReportedFuel,
  rateGuard,
} from "./pricing.js";
import {
  fuelAreaPriority,
  inferAreaLabel,
  normalizeStationName,
} from "./fuelStations.js";

export const FUEL_TYPES = [
  { key: "bensin95", label: "Bensin 95" },
  { key: "diesel", label: "Diesel" },
];

const FUTURE_TOLERANCE_MS = 10 * 60 * 1000;

const expectedCurrency = (country) => (country === "NO" ? "NOK" : "SEK");

const parsePositivePrice = (value) => {
  if (value == null || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
};

const parseValidTimestamp = (value, now = Date.now()) => {
  if (!value) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  if (ms > now + FUTURE_TOLERANCE_MS) return null;
  return ms;
};

const parseTimestampForSort = (value) => {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
};

const isValidCandidate = (row, country, now) =>
  Boolean(
    row &&
      row.country === country &&
      row.currency === expectedCurrency(country) &&
      parsePositivePrice(row.price) != null &&
      parseValidTimestamp(row.price_date, now) != null
  );

// Velger nyeste gyldige pris først slik at nyere ugyldige poster (feil/manglende
// valuta, pris <= 0, NaN eller fremtidig/ugyldig dato) aldri skjuler en fortsatt
// gyldig observasjon. Har ingen gyldig rad, vises fortsatt nyeste legacy-rad
// uten feil valuta slik at brukeren får ærlig feilstatus.
export function pickFuelPrice(rows, country, fuel, now = Date.now()) {
  const expected = expectedCurrency(country);
  const matching = (rows || []).filter(
    (row) => row && row.country === country && row.fuel === fuel
  );
  const valid = matching
    .filter((row) => isValidCandidate(row, country, now))
    .sort(
      (a, b) =>
        parseValidTimestamp(b.price_date, now) -
        parseValidTimestamp(a.price_date, now)
    );
  if (valid.length > 0) return valid[0];

  return (
    matching
      .filter((row) => !row.currency || row.currency === expected)
      .sort(
        (a, b) =>
          parseTimestampForSort(b.price_date) -
          parseTimestampForSort(a.price_date)
      )[0] || null
  );
}

function side(row, country, guard, now) {
  const expected = expectedCurrency(country);
  const currency = row?.currency === expected ? expected : null;
  const price = parsePositivePrice(row?.price);
  const validDate = row ? parseValidTimestamp(row.price_date, now) != null : false;
  const usableRow = currency && price != null && validDate ? row : null;
  const fresh =
    row && !currency
      ? { key: "missing", label: "Valuta mangler", description: "Valuta er ikke oppgitt" }
      : row && price == null
        ? { key: "missing", label: "Pris mangler", description: "Ingen gyldig literpris" }
        : row && !validDate
          ? { key: "missing", label: "Ugyldig dato", description: "Prisdato mangler eller ligger i fremtiden" }
          : fuelPriceFreshness(row, now);
  const reported = isUserReportedFuel(row);
  return {
    row,
    country,
    currency,
    price,
    fresh,
    reported,
    usableRow,
    scope: !row
      ? null
      : row.is_average
        ? "Landsgjennomsnitt"
        : row.station_or_area || "Sted ikke oppgitt",
    nok:
      country === "SE" && usableRow
        ? convertSekToNok(price, guard, new Date(now))
        : null,
  };
}

export function fuelPairView(rows, fuel, rate, liters = 1, now = Date.now()) {
  const guard = rateGuard(rate, new Date(now));
  const no = side(pickFuelPrice(rows, "NO", fuel, now), "NO", guard, now);
  const se = side(pickFuelPrice(rows, "SE", fuel, now), "SE", guard, now);
  const comparison = fuelComparison(no.usableRow, se.usableRow, guard, liters, now);
  const mixedScope = !!(
    no.row &&
    se.row &&
    Boolean(no.row.is_average) !== Boolean(se.row.is_average)
  );
  const scopeNote = mixedScope
    ? "Ulikt prisgrunnlag: landsgjennomsnitt mot lokal pris."
    : no.row?.is_average || se.row?.is_average
      ? "Landsgjennomsnitt – ikke lokale pumpepriser."
      : null;
  const guidedNote =
    comparison.basis.key === "guided"
      ? comparison.causes.includes("rate")
        ? comparison.causes.includes("price")
          ? DIFF_MARKS.guided_both
          : DIFF_MARKS.guided_rate
        : DIFF_MARKS.guided
      : null;
  let missingNote = null;
  if (comparison.difference == null) {
    if (!comparison.litersOk) missingNote = "Oppgi antall liter.";
    else if (comparison.causes.includes("price") && comparison.causes.includes("rate"))
      missingNote = "Prisgrunnlag og brukbar valutakurs mangler.";
    else if (comparison.causes.includes("rate")) missingNote = "Brukbar valutakurs mangler.";
    else if (!no.row || !se.row) missingNote = "Pris mangler i ett eller begge land.";
    else missingNote = "Prisgrunnlaget er utdatert eller mangler.";
  }
  return {
    no,
    se,
    guard,
    comparison,
    mixedScope,
    scopeNote,
    guidedNote,
    missingNote,
    differenceText:
      comparison.difference == null
        ? null
        : fuelDifferenceText(comparison.noCost, comparison.seCost),
  };
}

function buildLocalEntry(row, guard, now) {
  const country = row.country;
  const expected = expectedCurrency(country);
  const currency = row.currency === expected ? expected : null;
  const price = parsePositivePrice(row.price);
  const validDate = parseValidTimestamp(row.price_date, now) != null;
  const fresh =
    !currency
      ? { key: "missing", label: "Valuta mangler", description: "Valuta er ikke oppgitt" }
      : price == null
        ? { key: "missing", label: "Pris mangler", description: "Ingen gyldig literpris" }
        : !validDate
          ? { key: "missing", label: "Ugyldig dato", description: "Prisdato mangler eller ligger i fremtiden" }
          : fuelPriceFreshness(row, now);
  const reported = isUserReportedFuel(row);
  const station = String(row.station_or_area || "").trim() || "Stasjon ikke oppgitt";
  const area = inferAreaLabel(station, country);
  const priority = fuelAreaPriority(station);
  const nok =
    currency && price != null && validDate
      ? country === "SE"
        ? convertSekToNok(price, guard, new Date(now))
        : price
      : null;
  const isFresh = Boolean(currency && price != null && validDate && fresh.key !== "missing");
  const isConfirmed =
    isFresh &&
    fresh.key === "fresh" &&
    (country === "NO" || guard.key === "valid");
  const rateGuided = country === "SE" && nok != null && guard.key === "guided";

  return {
    id: row.id || `${country}|${normalizeStationName(station)}|${row.price_date || ""}`,
    row,
    country,
    fuel: row.fuel,
    station,
    area,
    priority,
    price,
    currency,
    nok,
    fresh,
    reported,
    isFresh,
    isConfirmed,
    rateGuided,
    priceDateMs: validDate ? parseValidTimestamp(row.price_date, now) : parseTimestampForSort(row.price_date),
  };
}

// Deler drivstoffpriser for valgt drivstofftype i:
// - freshStations: ferske lokale pumpepriser (≤ 48 t for ALLE lokale priser,
//   også manuelt registrerte), deduplisert per stasjon og sortert billigst først.
// - outdatedStations: lokale priser > 48 t eller uten gyldig pris/valuta/dato.
// - averages: landsgjennomsnitt (SSB / EU Weekly Oil Bulletin), helt adskilt.
export function fuelStationsOverview(rows, fuel, rate, now = Date.now(), { isComplete = true } = {}) {
  const guard = rateGuard(rate, new Date(now));
  const ofFuel = (rows || []).filter(
    (row) => row && row.fuel === fuel && (row.country === "NO" || row.country === "SE")
  );

  // 1. Landsgjennomsnitt — aldri blandet med lokale pumpepriser.
  const averageRows = ofFuel.filter((row) => row.is_average === true);
  const averages = fuelPairView(averageRows, fuel, rate, 1, now);

  // 2. Lokale pumpepriser — filtrer bort feil valuta før gruppering, og la
  //    aldri en nyere ugyldig rad (manglende valuta, pris <= 0, ugyldig/fremtidig
  //    dato) skjule en fortsatt gyldig observasjon for samme stasjon.
  const rawLocal = ofFuel.filter((row) => row.is_average === false);
  let excludedWrongCurrency = 0;
  let excludedInvalidNewer = 0;
  let duplicateCount = 0;
  const groups = new Map();

  for (let idx = 0; idx < rawLocal.length; idx += 1) {
    const row = rawLocal[idx];
    const expected = expectedCurrency(row.country);
    if (row.currency && row.currency !== expected) {
      excludedWrongCurrency += 1;
      continue;
    }
    const normStation = normalizeStationName(row.station_or_area);
    const key = normStation
      ? `${row.country}|${normStation}`
      : `${row.country}|__unknown__|${row.id || row.price_date || idx}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  const chosenRows = [];
  for (const stationRows of groups.values()) {
    if (stationRows.length > 1) {
      duplicateCount += stationRows.length - 1;
    }
    const validCandidates = stationRows
      .filter((row) => isValidCandidate(row, row.country, now))
      .sort(
        (a, b) =>
          parseValidTimestamp(b.price_date, now) -
          parseValidTimestamp(a.price_date, now)
      );

    if (validCandidates.length > 0) {
      const winner = validCandidates[0];
      const winnerMs = parseValidTimestamp(winner.price_date, now);
      const invalidNewer = stationRows.filter(
        (row) =>
          !isValidCandidate(row, row.country, now) &&
          parseTimestampForSort(row.price_date) >= winnerMs
      );
      excludedInvalidNewer += invalidNewer.length;
      chosenRows.push(winner);
    } else {
      // Ingen gyldig rad for denne stasjonen – vis nyeste ugyldige i Utdatert.
      const fallback = [...stationRows].sort(
        (a, b) =>
          parseTimestampForSort(b.price_date) -
          parseTimestampForSort(a.price_date)
      )[0];
      chosenRows.push(fallback);
    }
  }

  const entries = chosenRows.map((row) => buildLocalEntry(row, guard, now));

  const freshStations = entries
    .filter((entry) => entry.isFresh)
    .sort((a, b) => {
      const aHasNok = a.nok != null && Number.isFinite(a.nok);
      const bHasNok = b.nok != null && Number.isFinite(b.nok);
      if (aHasNok !== bHasNok) return aHasNok ? -1 : 1;
      if (aHasNok && bHasNok) {
        const diff = a.nok - b.nok;
        if (Math.abs(diff) > 1e-6) return diff;
        if (a.isConfirmed !== b.isConfirmed) return a.isConfirmed ? -1 : 1;
      }
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.country === b.country && a.price != null && b.price != null) {
        const diff = a.price - b.price;
        if (Math.abs(diff) > 1e-6) return diff;
      }
      if (a.priceDateMs !== b.priceDateMs) return b.priceDateMs - a.priceDateMs;
      return a.station.localeCompare(b.station, "nb-NO");
    });

  const outdatedStations = entries
    .filter((entry) => !entry.isFresh)
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.priceDateMs !== b.priceDateMs) return b.priceDateMs - a.priceDateMs;
      return a.station.localeCompare(b.station, "nb-NO");
    });

  const cheapestFresh = freshStations.find((entry) => entry.nok != null) || null;
  const hasUnratedSwedishFresh = freshStations.some(
    (entry) => entry.country === "SE" && entry.nok == null
  );
  const hasGuidedSwedishFresh = freshStations.some(
    (entry) => entry.country === "SE" && entry.rateGuided
  );
  const comparableFreshCount = freshStations.filter(
    (entry) => entry.nok != null
  ).length;
  // Skjul «Billigst» helt dersom noen fersk svensk stasjon mangler gyldig kurs,
  // har veiledende kurs (8–30 dager gammel), eller dersom prisgrunnlaget er
  // ufullstendig (for eksempel fordi pagineringen stoppet før alle priser ble hentet).
  const complete = isComplete !== false;
  const canShowCheapestLabel =
    complete &&
    comparableFreshCount >= 2 &&
    !hasUnratedSwedishFresh &&
    !hasGuidedSwedishFresh &&
    Boolean(cheapestFresh?.isConfirmed);

  // Kalkulatorgrunnlag: sammenlign billigste ferske lokale SE vs NO hvis begge finnes,
  // ellers fall tilbake til landsgjennomsnitt (og merk alltid tydelig).
  const cheapestFreshSe = freshStations.find((e) => e.country === "SE" && e.nok != null) || null;
  const cheapestFreshNo = freshStations.find((e) => e.country === "NO" && e.nok != null) || null;
  const hasBothFreshLocal = Boolean(cheapestFreshSe && cheapestFreshNo);

  return {
    fuel,
    guard,
    averages,
    freshStations,
    outdatedStations,
    cheapestFresh,
    cheapestFreshSe,
    cheapestFreshNo,
    hasBothFreshLocal,
    hasUnratedSwedishFresh,
    hasGuidedSwedishFresh,
    canShowCheapestLabel,
    isComplete: complete,
    excludedWrongCurrency,
    excludedInvalidNewer,
    duplicateCount,
  };
}

// Streng kalkulatorvisning: sammenligner kun ferske lokale priser mot hverandre
// ELLER landsgjennomsnitt mot landsgjennomsnitt. Blandede grunnlag presenteres
// aldri som bekreftet besparelse.
export function fuelCalculatorView(overview, fuel, rate, liters = 1, now = Date.now()) {
  const litersOk = Number.isFinite(liters) && liters > 0;
  const isComplete = overview?.isComplete !== false;

  if (overview?.hasBothFreshLocal && overview.cheapestFreshSe?.row && overview.cheapestFreshNo?.row) {
    const pair = fuelPairView(
      [overview.cheapestFreshSe.row, overview.cheapestFreshNo.row],
      fuel,
      rate,
      liters,
      now
    );
    return {
      ...pair,
      mode: "local",
      basisLabel: isComplete ? "Billigste lokale priser" : "Innlastede lokale priser",
      isComplete,
      incompleteNote: isComplete
        ? null
        : "Ufullstendig prisgrunnlag – sammenligningen bygger kun på innlastede lokale priser.",
    };
  }

  const hasAvgSe = Boolean(overview?.averages?.se?.usableRow);
  const hasAvgNo = Boolean(overview?.averages?.no?.usableRow);
  if (hasAvgSe && hasAvgNo) {
    const pair = fuelPairView(
      [overview.averages.se.row, overview.averages.no.row],
      fuel,
      rate,
      liters,
      now
    );
    return {
      ...pair,
      mode: "average",
      basisLabel: "Landsgjennomsnitt",
      isComplete,
      incompleteNote: null,
    };
  }

  const hasFreshSe = Boolean(overview?.freshStations?.some((entry) => entry.country === "SE"));
  const hasFreshNo = Boolean(overview?.freshStations?.some((entry) => entry.country === "NO"));
  let missingNote = "Mangler sammenlignbare priser i begge land.";
  if (!litersOk) {
    missingNote = "Oppgi antall liter.";
  } else if ((hasFreshSe && hasAvgNo && !hasFreshNo) || (hasFreshNo && hasAvgSe && !hasFreshSe)) {
    missingNote =
      "Ingen bekreftet besparelse: lokal pumpepris sammenlignes ikke med landsgjennomsnitt.";
  } else if (overview?.hasUnratedSwedishFresh) {
    missingNote = "Brukbar valutakurs mangler for å sammenligne svenske og norske priser.";
  } else if (hasFreshSe || hasFreshNo) {
    missingNote =
      "Mangler fersk lokal pris i begge land og komplett landsgjennomsnitt.";
  } else if (hasAvgSe || hasAvgNo) {
    missingNote = "Landsgjennomsnitt mangler i ett av landene.";
  }

  return {
    mode: "none",
    basisLabel: "Ikke sammenlignbart",
    isComplete,
    no: null,
    se: null,
    guard: overview?.guard || null,
    comparison: null,
    mixedScope: false,
    guidedNote: null,
    scopeNote: null,
    incompleteNote: null,
    missingNote,
    differenceText: null,
  };
}
