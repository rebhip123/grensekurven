import { categoryFor } from "../../base44/shared/catalogPolicy.js";
import { categoryLabel } from "./comparisonFilters.js";
import { homeDrinkPairAllowed } from "./homeDrinkComparison.js";

export const HOME_CATEGORY_SECTIONS = [
  { id: "drinks", title: "Drikke og brett" },
  { id: "meat", title: "Kjøtt og bacon" },
  { id: "dairy", title: "Ost og meieri" },
  { id: "sweets", title: "Godteri og snacks" },
  { id: "coffee", title: "Kaffe og te" },
  { id: "baby", title: "Baby og barn" },
];

// No new source, price calculation, product mapping or ranking algorithm.
// Use only confirmed positive comparisons from the existing sorted list.
export function categoryHighlights(cards, excluded = []) {
  const seen = new Set(excluded);
  const groups = HOME_CATEGORY_SECTIONS.map(section => ({ ...section, cards: [] }));
  const index = new Map(groups.map(group => [group.id, group]));
  for (const card of cards || []) {
    const no = card.noSide?.product;
    const se = card.seSide?.product;
    if (!card.match_id || seen.has(card.match_id) ||
        card.match?.status !== "approved" || card.match?.match_method === "demo" ||
        card.pair?.suitable === false || card.price?.status !== "confirmed" ||
        !Number.isFinite(card.price.saving?.kr) || card.price.saving.kr <= 0 ||
        !card.view?.diffText || !no?.id || !se?.id ||
        no.country !== "NO" || se.country !== "SE" || !homeDrinkPairAllowed(no,se) ||
        [no, se].some(p => p.is_demo || p.is_sample || p.package_uncertain || p.is_variant_group) ||
        [card.noSide, card.seSide].some(side => !side.primary?.obs ||
          side.primary.obs.is_demo || side.primary.obs.is_sample ||
          side.primary.conditional || side.primary.freshness?.key !== "fresh" ||
          side.primary.obs.membership_required || Number(side.primary.obs.min_packages ?? 1) !== 1 ||
          !["regular", "offer"].includes(side.primary.obs.price_type) ||
          (side.primary.obs.price_type === "offer" && !side.primary.validUntil)) ||
        ![card.view.no, card.view.se].every(v => v.available && Number.isFinite(v.unitValue) && v.unit)) continue;
    const id = categoryFor(no);
    const group = index.get(id);
    if (!group || categoryFor(se) !== id || group.cards.length >= 3) continue;
    // The category page uses the existing normalized Norwegian category label.
    group.categoryLabel = categoryLabel(no);
    group.cards.push(card);
    seen.add(card.match_id);
  }
  return groups;
}
