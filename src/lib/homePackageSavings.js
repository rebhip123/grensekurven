import { toBaseUnit } from "./pricing.js";
import { reviewedMeatDifference } from "./productDifferences.js";
import { homeDrinkPairAllowed } from "./homeDrinkComparison.js";

// Rank only an actual Swedish sale package against an integer number of
// Norwegian packages of equal total quantity. Never change the price guard.
export function packageSaving(card) {
  if (card?.match?.status !== "approved" || card.match.match_method === "demo" ||
      card.match.is_demo || card.match.is_sample || card.pair?.suitable !== true ||
      card.price?.status !== "confirmed" || !(card.price.saving?.kr > 0)) return null;
  if (reviewedMeatDifference(card.noSide?.product, card.seSide?.product) || !homeDrinkPairAllowed(card.noSide?.product, card.seSide?.product)) return null;
  const sides = [card.noSide, card.seSide];
  const quantities = [];
  for (let i = 0; i < sides.length; i++) {
    const side = sides[i], p = side?.product, b = side?.base, o = b?.obs;
    const country = i === 0 ? "NO" : "SE";
    if (!p?.id || p.country !== country || p.is_demo || p.is_sample ||
        p.package_uncertain || p.is_variant_group || p.sold_by_weight ||
        !o?.id || o.id !== side.primary?.obs?.id || o.product_id !== p.id ||
        o.store_country !== country || o.currency !== (i === 0 ? "NOK" : "SEK") ||
        o.is_current !== true || o.is_demo || o.is_sample ||
        o.price_basis !== "package" || !["regular", "offer"].includes(o.price_type) ||
        o.membership_required || Number(o.min_packages ?? 1) !== 1 ||
        o.max_packages || o.conditions || b.conditional ||
        (o.price_type === "offer" && !b.validUntil) ||
        b.freshness?.key !== "fresh" || !Number.isFinite(b.nok) || b.nok <= 0) return null;
    const qty = toBaseUnit(p.quantity, p.unit);
    if (!qty || qty.unit !== card.price.saving.unit) return null;
    quantities.push(qty.qty);
  }
  const ratio = quantities[1] / quantities[0];
  const noPackages = Math.round(ratio);
  if (!Number.isSafeInteger(noPackages) || noPackages < 1 ||
      Math.abs(ratio - noPackages) > 1e-8) return null;
  const kr = sides[0].base.nok * noPackages - sides[1].base.nok;
  if (!Number.isFinite(kr) || kr < 1) return null;
  return { kr, noPackages, sePackages: 1, quantity: quantities[1],
    unit: card.price.saving.unit };
}

// Only change the home-page featured selection. Preserve input ordering,
// all other comparisons, the existing category sections, and data.
export function rankedPackageCards(cards) {
  return (cards || []).map(card => ({ card, saving: packageSaving(card) }))
    .filter(row => row.saving)
    .sort((a, b) => b.saving.kr - a.saving.kr);
}
