import { priceInfo, comparePair, toBaseUnit, packagesNeeded } from "./pricing.js";

// Keep the actual approved match, its opposite SKU and its own observations
// together. Never sort or select these three independent arrays separately.
export function rankProductCounterparts({ product, obs = [], others = [], otherObs = [], matches = [], rate = null, packages = 1, desiredAmount = undefined }) {
  if (!product?.id || !["NO", "SE"].includes(product.country)) return [];
  const ownIsNo = product.country === "NO";
  const oppositeCountry = ownIsNo ? "SE" : "NO";
  const byId = new Map(others.map((item) => [item.id, item]));
  const ownInfo = priceInfo(obs.filter((row) => row.product_id === product.id), product.country, { packages, rate });
  const amount = desiredAmount === undefined
    ? toBaseUnit(Number(packages) * product.quantity, product.unit)
    : desiredAmount;
  const options = [];
  for (const match of matches) {
    // A legacy demo edge may be approved but must never drive a real price comparison.
    if (match.status !== "approved" || match.match_method === "demo") continue;
    if ((ownIsNo ? match.no_product_id : match.se_product_id) !== product.id) continue;
    const otherId = ownIsNo ? match.se_product_id : match.no_product_id;
    const other = byId.get(otherId);
    if (!other || other.country !== oppositeCountry || other.id === product.id) continue;
    if (!product.is_demo && (other.is_demo || other.is_sample)) continue;
    const counterpartPrices = otherObs.filter((row) => row.product_id === other.id);
    const otherPackages = packagesNeeded(amount, other);
    const otherInfo = priceInfo(counterpartPrices, oppositeCountry, { packages: otherPackages ?? 1, rate });
    const noProduct = ownIsNo ? product : other;
    const seProduct = ownIsNo ? other : product;
    const noInfo = ownIsNo ? ownInfo : otherInfo;
    const seInfo = ownIsNo ? otherInfo : ownInfo;
    const comparison = comparePair(noInfo, seInfo, {
      rate,
      noSize: { qty: noProduct.quantity, unit: noProduct.unit },
      seSize: { qty: seProduct.quantity, unit: seProduct.unit },
      noUncertain: !!(noProduct.package_uncertain || noProduct.is_variant_group),
      seUncertain: !!(seProduct.package_uncertain || seProduct.is_variant_group),
    });
    options.push({ match, other, counterpartPrices, comparison, otherPackages });
  }
  const statusRank = { ok: 0, guided: 1, missing: 2, incompatible: 3, demo: 4 };
  const rank = (option) => statusRank[option.comparison.status] ?? 5;
  const unitPrice = (option) => {
    const value = ownIsNo ? option.comparison.seUnitNok : option.comparison.noUnitNok;
    return Number.isFinite(value) ? value : Infinity;
  };
  // The existing price policy is authoritative. A cheaper guided price
  // cannot displace a confirmed one, and incompatible units never win.
  options.sort((a, b) =>
    rank(a) - rank(b) ||
    (unitPrice(a) - unitPrice(b) || 0) ||
    String(a.other.id).localeCompare(String(b.other.id)) ||
    String(a.match.id).localeCompare(String(b.match.id))
  );
  const seen = new Set();
  return options.filter(({ other }) => {
    if (seen.has(other.id)) return false;
    seen.add(other.id);
    return true;
  });
}

// Preserve all approved edges; a single overwritten map entry is order-dependent.
export function indexApprovedMatches(matches) {
  const indexed = Object.create(null);
  for (const match of matches || []) {
    if (match.status !== "approved" || match.match_method === "demo" || !match.no_product_id || !match.se_product_id) continue;
    (indexed[match.no_product_id] ||= []).push(match);
    (indexed[match.se_product_id] ||= []).push(match);
  }
  return indexed;
}
