import { KILDE_LABELS, freshnessStatus, rateGuard } from "./pricing.js";

// Nettbutikkpris er en nettpris – aldri en dokumentert lokal butikkpris.
export function isOnlinePrice(obs) {
  return obs?.channel === "online" || ["meny", "oda", "mathem"].includes(obs?.source);
}

// Kildemerkingen følger prisens eget grunnlag. Den norske siden kalles alltid
// «Norsk referansepris» – uten butikknavn. Svenske priser er kjedepriser uten
// dokumentert sted, eller en dokumentert butikkpris når stedet er verifisert.
export function sourceLabelFor(obs, country) {
  if (!obs) return "Ingen pris registrert";
  if (obs.source === "store_offers")
    return obs.location_verified === true
      ? "Dokumentert butikkpris"
      : "Butikkens tilbudsside (referanse)";
  if (country === "NO") return "Norsk referansepris";
  if (isOnlinePrice(obs)) return "Svensk nettpris";
  if (obs.source === "primat") return "Svensk kjede-/referansepris";
  return KILDE_LABELS[obs.source] || "Referansepris";
}

// Butikk-/kjedelinjen på svensk side. En navngitt butikk er bare en dokumentert
// lokal pris når stedet er verifisert; ellers er prisen en kjedereferanse.
export function storeLineFor(obs, country) {
  if (!obs || country !== "SE") return null;
  const name = obs.store_name || obs.store_chain || null;
  if (isOnlinePrice(obs)) return name ? `${name} · nettpris` : "Svensk nettpris";
  if (obs.location_verified === true)
    return name ? `${name} · dokumentert butikkpris` : "Dokumentert butikkpris";
  return name ? `${name} – kjedereferanse` : "Kjedereferanse uten dokumentert sted";
}

// Én linje per pris i søket: norsk referanse uten butikknavn, eller svensk
// butikk/kjede med skillet mellom kjedereferanse og dokumentert lokal pris.
export function priceSourceLine(obs, country) {
  if (!obs) return "Ingen pris registrert";
  const online = isOnlinePrice(obs);
  if (country === "NO")
    return online ? "Norsk referansepris · nettpris" : "Norsk referansepris";
  return storeLineFor(obs, "SE") || sourceLabelFor(obs, "SE");
}

// Et enkeltkort trenger også merking når ingen motpart kan gi en samlet
// sammenligningsstatus. Dette beskriver grunnlaget; det endrer ingen priser.
export function priceNoticeFor(obs, country, rate) {
  if (!obs) return null;
  const guidedPrice = freshnessStatus(obs).key === "guided";
  const fx = country === "SE" ? rateGuard(rate) : null;
  const guidedRate = fx?.key === "guided";
  const notice = guidedPrice && guidedRate
    ? "Veiledende pris og valutakurs – ikke bekreftet"
    : guidedPrice
      ? "Veiledende pris – ikke bekreftet"
      : guidedRate
        ? "Veiledende valutakurs – ikke bekreftet"
        : null;
  return [
    notice,
    fx?.key === "missing"
      ? "NOK-omregning mangler – valutakursen kan ikke brukes."
      : null,
  ].filter(Boolean).join(" · ") || null;
}

// Compact price provenance uses the exact selected observation, never the
// product's source or the time the page was opened. No price or scope changes.
export function compactPriceBasis(obs, country, now = Date.now()) {
  if (!obs) return "Ingen pris registrert";
  const label = country === "NO" ? "Referansepris" : priceSourceLine(obs, country)
    .replace(" · dokumentert butikkpris", " · butikkpris")
    .replace(" – kjedereferanse", " · referansepris")
    .replace("Kjedereferanse uten dokumentert sted", "Svensk referansepris");
  const t = Date.parse(obs.confirmed_at || "");
  const date = Number.isFinite(t) && t <= Number(now)
    ? new Date(t).toLocaleDateString("nb-NO", {timeZone:"Europe/Oslo", day:"2-digit", month:"2-digit"})
    : null;
  return label + (date ? " · sjekket " + date : " · dato mangler");
}
