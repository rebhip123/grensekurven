import { CATEGORY_LINKS } from "./categoryLinks.js";

// Kategoriene i katalogen er delvis engelske nøkler («meat», «dairy») og delvis
// butikkenes egne norske navn («Drikke», «Pålegg & frokost»). Begge vises med et
// lesbart navn, uten å endre dataene.
const KATEGORI_NAVN = Object.fromEntries(
  CATEGORY_LINKS.map((category) => [category.id, category.name]),
);

export const UKJENT_KATEGORI = "Annet";

export function categoryLabel(product) {
  const raw = String(product?.category || "").trim();
  if (!raw) return UKJENT_KATEGORI;
  return KATEGORI_NAVN[raw.toLowerCase()] || raw;
}

// Butikkmerket på svensk side: navngitt butikk når den er dokumentert, ellers
// kjeden. Nettbutikk er alltid merket som nettbutikk.
export function storeLabel(card) {
  const price = card?.seSide?.primary;
  if (!price) return "Ukjent butikk";
  const navn = String(price.store || price.sourceLabel || "Ukjent butikk").trim();
  if (price.channel === "online" && !/nettbutikk/i.test(navn))
    return `${navn} (nettbutikk)`;
  return navn;
}

function tell(verdier) {
  const map = new Map();
  for (const verdi of verdier) map.set(verdi, (map.get(verdi) || 0) + 1);
  return [...map.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id, "nb"));
}

// Filtervalgene bygges av kortene som faktisk vises, så det aldri står en
// kategori eller butikk i listen uten treff.
export function filterOptions(cards) {
  return {
    categories: tell((cards || []).map((card) => categoryLabel(card.noSide.product))),
    stores: tell((cards || []).map((card) => storeLabel(card))),
  };
}

// En lokal pris må være en fysisk, stedfestet butikkpris. En nettpris
// blir aldri lokal selv om kilden har et butikknavn.
export function priceScope(card) {
  const price = card?.seSide?.primary;
  if (!price) return "reference";
  if (price.channel === "online") return "online";
  if (price.locationVerified === true && price.channel === "in_store") return "local";
  return "reference";
}

function searchText(value) {
  return String(value || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function matchesQuery(card, query) {
  const words = searchText(query).split(/\s+/).filter(Boolean);
  const haystack = searchText([
    card.title,
    ...[card.noSide?.product, card.seSide?.product].flatMap((p) =>
      [p?.name, p?.brand, p?.variant_description, p?.package_label, p?.barcode]),
    storeLabel(card),
  ].filter(Boolean).join(" "));
  return words.every((word) => haystack.includes(word));
}

export function filterCards(cards, { category, store, scope, query, confirmedOnly } = {}) {
  return (cards || []).filter(
    (card) =>
      (!category || categoryLabel(card.noSide.product) === category) &&
      (!store || storeLabel(card) === store) &&
      (!scope || priceScope(card) === scope) &&
      (!confirmedOnly || card.price?.status === "confirmed") &&
      matchesQuery(card, query),
  );
}