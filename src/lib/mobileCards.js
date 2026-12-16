import { colaPack, colaOptions, bestPerLitre, isSupportedDrinkVariant } from "./colaPacks.js";
import { freshnessStatus, packageCost } from "./pricing.js";

// Quick-add is deliberately limited to a documented Swedish sale package.
// A shared offer, loose weight or multi-buy must be opened to choose quantity.
export function quickAddProduct(vm, now = Date.now()) {
  const p = vm?.product, o = vm?.display;
  if (!p?.id || p.country !== "SE" || p.is_demo || p.is_sample ||
      vm.demo || p.package_uncertain || p.is_variant_group || p.sold_by_weight ||
      !(Number(p.quantity) > 0) || !p.unit || !o ||
      o.product_id !== p.id || o.store_country !== "SE" || o.currency !== "SEK" ||
      o.is_demo || o.is_sample || o.is_current !== true ||
      !["regular", "offer"].includes(o.price_type) || o.price_basis !== "package" ||
      Number(o.min_packages ?? 1) !== 1 || o.membership_required ||
      o.max_packages || o.conditions || (o.price_type === "offer" && !o.valid_until) ||
      freshnessStatus(o, now).key !== "fresh" ||
      !(packageCost(o, 1) > 0)) return null;
  return p;
}

// Only the current, filtered and loaded search results are considered.
// The exact validated shared tray may compete but is never silently quick-added.
export function bestVisibleCola(rows, rate, variant, country, now = Date.now()) {
  if (!["SE", "NO"].includes(country) || !isSupportedDrinkVariant(variant)) return null;
  const candidates = rows.filter(vm => {
    const p = vm.product, o = vm.display, pack = colaPack(p);
    return pack && p.country === country && !p.is_sample && !vm.demo &&
      (pack.shared ? ["Original", "Zero"].includes(variant) : pack.variant === variant) && !p.sold_by_weight &&
      o?.product_id === p.id && o.store_country === country &&
      o.is_current === true && !o.is_demo && !o.is_sample &&
      ["regular", "offer"].includes(o.price_type) && o.price_basis === "package" &&
      Number(o.min_packages ?? 1) === 1 && !o.membership_required &&
      (pack.shared ? o.location_verified === true : !o.conditions && !o.max_packages);
  });
  const options = colaOptions(candidates.map(vm => vm.product),
    candidates.map(vm => vm.display), rate, variant, "Alle", 1, now);
  const winner = bestPerLitre(options);
  if (!winner) return null;
  const vm = candidates.find(v => v.product.id === winner.product.id && v.display.id === winner.obs.id);
  return vm ? { ...winner, vm, compared: options.filter(r => !r.shared || r.confirmedTray).length } : null;
}

// Search cards show the actual Swedish sale currency before an optional NOK conversion.
// The winner always represents exactly one eligible package (including shared-tray offers).
export function visibleDrinkAmounts(winner) {
  const currency=winner?.obs?.currency, pack=Number(winner?.obs?.price), litres=Number(winner?.total)/1000;
  if(!["SEK","NOK"].includes(currency) || winner.qty!==1 || winner.obs.price_basis!=="package" || !(pack>0) || !(litres>0) || !Number.isFinite(pack/litres))return null;
  return {currency,pack,perLitre:pack/litres};
}

// Use the dense overview only when both sides have a usable, confirmed
// ordinary price. All campaign, reserve and uncertain cases keep their
// original detailed layout and purchase conditions.
export function compactPair(vm) {
  const p = vm.pair;
  return p?.tone === "confirmed" && !vm.demo && !p.note && !vm.offerText &&
    p.diffText && [p.no, p.se].every(v => v?.available &&
      Number.isFinite(v.unitValue) && v.unit === p.unit && v.amountText &&
      v.product && !v.product.is_demo && !v.product.is_sample &&
      !v.product.sold_by_weight && !v.product.package_uncertain &&
      !v.product.is_variant_group && !v.priceTypeLine && !v.priceNotice &&
      !v.conditions?.length && !v.dateLine?.startsWith("Til og med"));
}

