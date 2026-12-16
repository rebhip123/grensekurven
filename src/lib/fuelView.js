import { convertSekToNok, DIFF_MARKS, fuelComparison, fuelDifferenceText, fuelPriceFreshness, isUserReportedFuel, rateGuard } from "./pricing.js";

export const FUEL_TYPES = [
  { key: "bensin95", label: "Bensin 95" },
  { key: "diesel", label: "Diesel" },
];

// Keep the existing newest-price choice. Legacy rows without currency may
// still be shown, but must never be silently interpreted as NOK or SEK.
export function pickFuelPrice(rows, country, fuel) {
  const expected = country === "NO" ? "NOK" : "SEK";
  return (rows || [])
    .filter(row => row.country === country && row.fuel === fuel && (!row.currency || row.currency === expected))
    .sort((a, b) => new Date(b.price_date || 0) - new Date(a.price_date || 0))[0] || null;
}

function side(row, country, guard, now) {
  const expected = country === "NO" ? "NOK" : "SEK";
  const currency = row?.currency === expected ? expected : null;
  const price = row?.price != null && Number.isFinite(Number(row.price)) && Number(row.price) > 0 ? Number(row.price) : null;
  const usableRow = currency && price != null ? row : null;
  const fresh = row && !currency ? {key:"missing",label:"Valuta mangler",description:"Valuta er ikke oppgitt"}
    : row && price == null ? {key:"missing",label:"Pris mangler",description:"Ingen gyldig literpris"}
    : fuelPriceFreshness(row, now);
  const reported = isUserReportedFuel(row);
  return {
    row, country, currency, price, fresh, reported, usableRow,
    scope: !row ? null : row.is_average ? "Landsgjennomsnitt" : row.station_or_area || "Sted ikke oppgitt",
    nok: country === "SE" && usableRow ? convertSekToNok(price, guard, new Date(now)) : null,
  };
}

export function fuelPairView(rows, fuel, rate, liters = 1, now = Date.now()) {
  const guard = rateGuard(rate, new Date(now));
  const no = side(pickFuelPrice(rows, "NO", fuel), "NO", guard, now);
  const se = side(pickFuelPrice(rows, "SE", fuel), "SE", guard, now);
  const comparison = fuelComparison(no.usableRow, se.usableRow, guard, liters, now);
  const mixedScope = !!(no.row && se.row && Boolean(no.row.is_average) !== Boolean(se.row.is_average));
  const scopeNote = mixedScope
    ? "Ulikt prisgrunnlag: landsgjennomsnitt mot lokal pris."
    : no.row?.is_average || se.row?.is_average
      ? "Landsgjennomsnitt – ikke lokale pumpepriser."
      : null;
  const guidedNote = comparison.basis.key === "guided"
    ? comparison.causes.includes("rate")
      ? comparison.causes.includes("price") ? DIFF_MARKS.guided_both : DIFF_MARKS.guided_rate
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
    no, se, guard, comparison, mixedScope, scopeNote, guidedNote, missingNote,
    differenceText: comparison.difference == null ? null : fuelDifferenceText(comparison.noCost, comparison.seCost),
  };
}
