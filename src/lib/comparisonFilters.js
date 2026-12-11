import { CATEGORIES, categoryFor } from "../../base44/shared/catalogPolicy.js";
import { isOnlinePrice } from "./priceLabels.js";

// Samme kategoriregel som katalogen og forsiden, uten å endre lagrede kategorier.
const KATEGORI_NAVN = Object.fromEntries(CATEGORIES.map(({ id, name }) => [id, name]));

export const UKJENT_KATEGORI = "Annet";

export function categoryLabel(product) {
  return KATEGORI_NAVN[categoryFor(product)] || UKJENT_KATEGORI;
}

function categoryMatches(product, category) {
  if (!category) return true;
  // Gamle bokmerker kan inneholde rå kategorinavn. Behold disse lenkene,
  // mens nye filtervalg bruker de felles norske navnene.
  return categoryLabel(product) === category ||
    String(product?.category || "").trim() === category;
}

// Butikkmerket på svensk side: navngitt butikk når den er dokumentert, ellers
// kjeden. Nettbutikk er alltid merket som nettbutikk.
export function storeLabel(card) {
  const price = card?.seSide?.primary;
  if (!price) return "Ukjent butikk";
  const navn = String(price.store || price.sourceLabel || "Ukjent butikk").trim();
  if (isOnlinePrice({ channel: price.channel, source: price.sourceLabel }) && !/nettbutikk/i.test(navn))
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
  if (isOnlinePrice({ channel: price.channel, source: price.sourceLabel })) return "online";
  if (price.locationVerified === true && price.channel === "store") return "local";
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
      categoryMatches(card.noSide.product, category) &&
      (!store || storeLabel(card) === store) &&
      (!scope || priceScope(card) === scope) &&
      (!confirmedOnly || card.price?.status === "confirmed") &&
      matchesQuery(card, query),
  );
}