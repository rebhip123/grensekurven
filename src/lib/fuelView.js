import { convertSekToNok, rateGuard, isUserReportedFuel } from "../../base44/shared/pricePolicy.js";

// Separate national statistics from local observations. Never refresh an
// observation's age just because the source was fetched again.
const DAY = 86400000;
export const AVERAGE_MAX_DAYS = { NO: 75, SE: 21 };
export const FUEL_SOURCES = {
  ssb: { label: "SSB", url: "https://www.ssb.no/statbank/table/09654/", period: "Månedspris" },
  eu_bulletin_via_fuel_prices_eu: { label: "EU / fuel-prices.eu", url: "https://www.fuel-prices.eu/Sweden/sv", period: "Ukespris" },
  eu_weekly_oil_bulletin: { label: "EU-kommisjonen", url: "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en", period: "Ukespris" },
};
export function sourceInfo(row) {
  if (row?.country === "NO" && row.source === "ssb") return FUEL_SOURCES.ssb;
  if (row?.country === "SE" && row.source === "eu_weekly_oil_bulletin") return FUEL_SOURCES.eu_weekly_oil_bulletin;
  if (row?.country === "SE" && row.source === "eu_bulletin_via_fuel_prices_eu") return FUEL_SOURCES.eu_bulletin_via_fuel_prices_eu;
  return { label: String(row?.source || "Kilde ikke oppgitt"), period: "Landsgjennomsnitt" };
}
export function fuelPeriodLabel(row) {
  const date = new Date(row?.price_date || "");
  if (!Number.isFinite(date.getTime())) return "Ukjent periode";
  if (row?.country === "NO" && row.source === "ssb")
    return date.toLocaleDateString("nb-NO", { timeZone: "UTC", month: "long", year: "numeric" });
  return date.toLocaleDateString("nb-NO", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
}
export function ageMs(row, now = Date.now()) {
  const at = Date.parse(row?.price_date || "");
  return Number.isFinite(at) && at <= now ? now - at : Infinity;
}
function valid(row, now) {
  return !!row && ["NO", "SE"].includes(row.country) &&
    ["bensin95", "diesel"].includes(row.fuel) &&
    row.currency === (row.country === "NO" ? "NOK" : "SEK") &&
    Number.isFinite(Number(row.price)) && Number(row.price) > 0 &&
    Number.isFinite(ageMs(row, now));
}
export function nationalPrice(rows, country, fuel, now = Date.now()) {
  return (rows || []).filter(r => r.is_average === true && !isUserReportedFuel(r) &&
    r.country === country && r.fuel === fuel && valid(r, now))
    .sort((a,b) => ageMs(a, now) - ageMs(b, now))[0] || null;
}
export function averageUsable(row, now = Date.now()) {
  return valid(row, now) && row.is_average === true && !isUserReportedFuel(row) &&
    !!row.source && ageMs(row, now) <= AVERAGE_MAX_DAYS[row.country] * DAY;
}
export function priceInNok(row, rate, now = Date.now()) {
  if (!valid(row, now)) return null;
  return row.country === "NO" ? Number(row.price) :
    convertSekToNok(Number(row.price), rateGuard(rate, new Date(now)), new Date(now));
}
export function nationalEstimate(no, se, rate, liters, now = Date.now()) {
  if (no?.country !== "NO" || se?.country !== "SE" || no.fuel !== se.fuel ||
      !averageUsable(no, now) || !averageUsable(se, now)) return null;
  const amount = Number(liters);
  const a = priceInNok(no, rate, now), b = priceInNok(se, rate, now);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 200 || a == null || b == null) return null;
  return { noCost: a * amount, seCost: b * amount, difference: (a-b)*amount,
    percent: (a-b)/a*100, estimated: true };
}
export function localPrices(rows, fuel, country = "all", now = Date.now()) {
  const unique = new Map();
  const sorted = (rows || []).filter(r => valid(r, now) && r.is_average !== true &&
    isUserReportedFuel(r) && r.fuel === fuel && (country === "all" || r.country === country) &&
    String(r.station_or_area || "").trim() && ageMs(r, now) <= 7 * DAY)
    .sort((a,b) => ageMs(a, now)-ageMs(b, now));
  for (const row of sorted) {
    const key = row.country + "|" + row.station_or_area.trim().toLowerCase().replace(/\s+/g," ");
    if (!unique.has(key)) unique.set(key, { ...row, recent: ageMs(row, now) <= 2 * DAY });
  }
  return [...unique.values()];
}
export function orderLocal(rows, rate, now = Date.now()) {
  const canCompare = rateGuard(rate, new Date(now)).key === "valid";
  return [...rows].sort((a,b) => {
    if (a.recent !== b.recent) return a.recent ? -1 : 1;
    if (!canCompare || !a.recent) return ageMs(a, now)-ageMs(b, now);
    return priceInNok(a, rate, now)-priceInNok(b, rate, now) || ageMs(a, now)-ageMs(b, now);
  });
}
export function observedLabel(row, now = Date.now()) {
  const hours = Math.floor(ageMs(row, now) / 3600000);
  if (!Number.isFinite(hours)) return "Ukjent tidspunkt";
  if (hours < 1) return "Siste timen";
  if (hours < 48) return hours + " t siden";
  return Math.floor(hours/24) + " d siden";
}
