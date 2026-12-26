// Felles validering for brukerrapporterte drivstoffpriser.
export const COUNTRIES = { NO: "NOK", SE: "SEK" };
export const FUELS = ["bensin95", "diesel"];
// Tillatte literpriser: bensin 10–40, diesel 10–45
export const PRICE_LIMITS = { bensin95: [10, 40], diesel: [10, 45] };
export const PUBLIC_SOURCE = "Brukerrapportert – godkjent for visning";

export function fuelLabel(fuel) {
  return fuel === "diesel" ? "Diesel" : "Bensin 95";
}

// Normaliserer stasjonsnavn for duplikatvarsling
export function normalizeStation(s) {
  return String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
}

// Tillater kun tom verdi eller en trygg privat filreferanse (aldri javascript:/data:/http-lenker).
export function validatePhotoUri(value) {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return "Ugyldig bildereferanse.";
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 500) return "Ugyldig bildereferanse.";
  if (/[\r\n\t\0]/.test(trimmed)) return "Ugyldig bildereferanse.";
  if (/^(javascript|data|vbscript|http|https):/i.test(trimmed)) {
    return "Ugyldig bildereferanse. Last opp privat bilde via skjemaet.";
  }
  return null;
}

// Returnerer en feilstreng, eller null hvis alt er gyldig
export function validateReport(
  { country, fuel, currency, price, station_or_area, observed_at },
  now = Date.now()
) {
  if (!COUNTRIES[country]) return "Ugyldig land.";
  if (currency != null && currency !== "" && currency !== COUNTRIES[country]) {
    return `Valuta må være ${COUNTRIES[country]} for ${country}.`;
  }
  if (!FUELS.includes(fuel)) return "Ugyldig drivstofftype.";
  const rawPrice = typeof price === "string" ? price.trim().replace(",", ".") : price;
  const p = Number(rawPrice);
  const [min, max] = PRICE_LIMITS[fuel];
  if (rawPrice === "" || rawPrice == null || !Number.isFinite(p) || p < min || p > max) {
    return `${fuelLabel(fuel)} må være mellom ${min} og ${max} per liter.`;
  }
  if (typeof station_or_area !== "string") {
    return "Oppgi stasjon eller område (maks 100 tegn).";
  }
  const station = station_or_area.replace(/\s+/g, " ").trim();
  if (!station || station.length > 100 || /[\x00-\x1f\x7f]/.test(station_or_area)) {
    return "Oppgi stasjon eller område (maks 100 tegn).";
  }
  const d = new Date(observed_at || "");
  if (!observed_at || Number.isNaN(d.getTime())) return "Ugyldig dato og klokkeslett.";
  if (d.getTime() > now + 10 * 60 * 1000) return "Tidspunktet kan ikke være i fremtiden.";
  if (now - d.getTime() > 30 * 24 * 3600 * 1000) {
    return "Tidspunktet er for gammelt (maks 30 dager tilbake).";
  }
  return null;
}
