// Felles validering for brukerrapporterte drivstoffpriser.
export const COUNTRIES = { NO: "NOK", SE: "SEK" };
export const FUELS = ["bensin95", "diesel"];
// Tillatte literpriser: bensin 10–40, diesel 10–45
export const PRICE_LIMITS = { bensin95: [10, 40], diesel: [10, 45] };
export const PUBLIC_SOURCE = "Brukerrapportert – godkjent for visning";

export function fuelLabel(fuel) {
  return fuel === "diesel" ? "Diesel" : "Bensin 95";
}

// Returnerer en feilstreng, eller null hvis alt er gyldig
export function validateReport({ country, fuel, price, station_or_area, observed_at }) {
  if (!COUNTRIES[country]) return "Ugyldig land.";
  if (!FUELS.includes(fuel)) return "Ugyldig drivstofftype.";
  const p = Number(price);
  const [min, max] = PRICE_LIMITS[fuel];
  if (!isFinite(p) || p < min || p > max) {
    return `${fuelLabel(fuel)} må være mellom ${min} og ${max} per liter.`;
  }
  const station = String(station_or_area || "").trim();
  if (!station || station.length > 100) return "Oppgi stasjon eller område (maks 100 tegn).";
  const d = new Date(observed_at || "");
  if (!observed_at || Number.isNaN(d.getTime())) return "Ugyldig dato og klokkeslett.";
  if (d.getTime() > Date.now() + 10 * 60 * 1000) return "Tidspunktet kan ikke være i fremtiden.";
  if (Date.now() - d.getTime() > 30 * 24 * 3600 * 1000) {
    return "Tidspunktet er for gammelt (maks 30 dager tilbake).";
  }
  return null;
}

// Normaliserer stasjonsnavn for duplikatvarsling
export function normalizeStation(s) {
  return String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
}