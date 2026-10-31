import { KILDE_LABELS } from "./pricing.js";

// Nettbutikkpris er en nettpris – aldri en dokumentert lokal butikkpris.
export function isOnlinePrice(obs) {
  return obs?.channel === "online" || ["meny", "oda"].includes(obs?.source);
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
  if (obs.source === "primat") return "Svensk kjede-/referansepris";
  return KILDE_LABELS[obs.source] || "Referansepris";
}

// Butikk-/kjedelinjen på svensk side. En navngitt butikk er bare en dokumentert
// lokal pris når stedet er verifisert; ellers er prisen en kjedereferanse.
export function storeLineFor(obs, country) {
  if (!obs || country !== "SE") return null;
  const name = obs.store_name || obs.store_chain || null;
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
  const line = storeLineFor(obs, "SE") || sourceLabelFor(obs, "SE");
  return online ? `${line} · nettpris` : line;
}