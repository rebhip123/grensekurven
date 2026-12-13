// Shared server-side validation; browser input is never trusted.
export const COUNTRIES = { NO: "NOK", SE: "SEK" };
export const FUELS = ["bensin95", "diesel"];
export const PRICE_LIMITS = { bensin95: [10, 40], diesel: [10, 45] };
export const PUBLIC_SOURCE = "Brukerrapportert – godkjent for visning";
const HOUR = 3600000;
export function fuelLabel(fuel) { return fuel === "diesel" ? "Diesel" : "Bensin 95"; }
export function validateReport(body, now = Date.now()) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Ugyldig rapport.";
  const { country, fuel, price, station_or_area, observed_at } = body;
  if (country !== "NO" && country !== "SE") return "Ugyldig land.";
  if (!FUELS.includes(fuel)) return "Ugyldig drivstofftype.";
  const [min, max] = PRICE_LIMITS[fuel];
  if (typeof price !== "number" || !Number.isFinite(price) || price < min || price > max || Math.abs(price*100-Math.round(price*100))>1e-7)
    return `${fuelLabel(fuel)} må være mellom ${min} og ${max} per liter (maks to desimaler).`;
  if (typeof station_or_area !== "string" || !station_or_area.trim() || station_or_area.trim().length>100 || /[\u0000-\u001f\u007f]/.test(station_or_area))
    return "Oppgi stasjon og område (maks 100 tegn).";
  if (typeof observed_at !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(observed_at))
    return "Ugyldig dato og klokkeslett.";
  const d = new Date(observed_at);
  if (!Number.isFinite(d.getTime()) || d.toISOString()!==observed_at) return "Ugyldig dato og klokkeslett.";
  if (d.getTime()>now) return "Tidspunktet kan ikke være i fremtiden.";
  if (now-d.getTime()>7*24*HOUR) return "Tidspunktet er for gammelt (maks 7 dager tilbake).";
  return null;
}
export function normalizeStation(s) {
  return String(s || "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}
// Same-account repeated unchanged reports within one hour cannot bypass the
// cooldown with force. A changed price can still be submitted for review.
export function recentOwnDuplicate(rows, body, now=Date.now()) {
  return (rows || []).some(r => r.country===body.country && r.fuel===body.fuel &&
    normalizeStation(r.station_or_area)===normalizeStation(body.station_or_area) &&
    Number(r.price)===body.price && r.status!=="rejected" &&
    Number.isFinite(Date.parse(r.created_date)) && Date.parse(r.created_date)>now-HOUR);
}
