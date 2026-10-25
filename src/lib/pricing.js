import {
  campaignStatus,
  perPackagePrice,
  bundlePrice,
} from "../../base44/shared/pricePolicy.js";
export { perPackagePrice, bundlePrice, campaignStatus };

export const UNIT_FACTOR = {
  kg: 1,
  g: 0.001,
  l: 1,
  liter: 1,
  cl: 0.01,
  ml: 0.001,
  stk: 1,
  st: 1,
};
export const PRICE_TYPE_LABELS = {
  regular: "Vanlig pris",
  offer: "Kampanjepris",
  member: "App-/medlemspris",
  multiprice: "Flerkjøp",
  deposit: "Pant",
};
export const KILDE_LABELS = {
  kassalapp: "Kassalapp",
  primat: "Prisdata från primat.nu",
  meny: "MENY nettbutikk",
  oda: "Oda nettbutikk",
  store_offers: "Butikkens tilbudsside",
  manual: "Manuell registrering",
};
export const FIXED_SOURCES = {
  NO: { chain: "meny", name: "MENY" },
  SE: { chain: "willys", name: "Willys" },
};

export function formatKr(value, decimals = 2) {
  if (value == null || !Number.isFinite(Number(value))) return "–";
  return (
    Number(value).toLocaleString("nb-NO", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + " kr"
  );
}
export function seToNok(sek, rate) {
  if (
    sek == null ||
    !Number.isFinite(Number(sek)) ||
    !Number.isFinite(Number(rate)) ||
    Number(rate) <= 0
  )
    return null;
  return (Number(sek) * Number(rate)) / 100;
}
export function unitFamily(unit) {
  const u = (unit || "").toLowerCase();
  if (["kg", "g"].includes(u)) return "kg";
  if (["l", "liter", "cl", "ml"].includes(u)) return "l";
  if (["stk", "st"].includes(u)) return "stk";
  return null;
}
export function toBaseUnit(qty, unit) {
  const family = unitFamily(unit);
  if (
    !family ||
    qty == null ||
    !Number.isFinite(Number(qty)) ||
    Number(qty) <= 0
  )
    return null;
  return { qty: Number(qty) * UNIT_FACTOR[unit.toLowerCase()], unit: family };
}
export function obsAgeDays(obs) {
  const timestamp = obs?.confirmed_at ? Date.parse(obs.confirmed_at) : NaN;
  if (!Number.isFinite(timestamp) || timestamp > Date.now() + 5 * 60000)
    return null;
  return Math.max(0, Math.floor((Date.now() - timestamp) / 86400000));
}
export function freshnessStatus(obs) {
  if (!obs)
    return {
      key: "missing",
      label: "Mangler",
      tone: "slate",
      description: "Ingen dokumentert pris",
    };
  const campaign = campaignStatus(obs);
  if (campaign !== "active")
    return {
      key: "missing",
      label: campaign === "expired" ? "Utgått tilbud" : "Ikke gjeldende",
      tone: "slate",
      description: "Prisen brukes ikke i beregninger",
    };
  if (obs.is_demo)
    return {
      key: "demo",
      label: "Eksempeldata",
      tone: "amber",
      description: "Ikke ekte butikkpris",
    };
  const age = obsAgeDays(obs);
  if (age == null)
    return {
      key: "old",
      label: "Veiledende pris",
      tone: "amber",
      description: "Bekreftelsestid mangler – ferskheten er usikker",
    };
  if (age <= 7)
    return {
      key: "fresh",
      label: "Oppdatert",
      tone: "green",
      description: "Kontrollert siste 7 dager",
    };
  if (age <= 30)
    return {
      key: "old",
      label: "Veiledende pris",
      tone: "amber",
      description: `Kontrollert for ${age} dager siden`,
    };
  return {
    key: "missing",
    label: "Utdatert",
    tone: "slate",
    description: "Sist kontrollert for over 30 dager siden",
  };
}
export const priceStatus = freshnessStatus;
export function isStale(obs) {
  return freshnessStatus(obs).key !== "fresh";
}
export function unitPriceText(obs) {
  if (obs?.unit_price == null || !Number.isFinite(Number(obs.unit_price)))
    return null;
  return `${Number(obs.unit_price).toLocaleString("nb-NO", { maximumFractionDigits: 2 })} ${obs.currency || "kr"}/${obs.unit_price_unit || "stk"}`;
}
export function fmtDate(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return "–";
  return new Date(value).toLocaleDateString("nb-NO", {
    timeZone: "Europe/Stockholm",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export function packageText(product) {
  return (
    product?.package_label ||
    (product?.quantity != null && product?.unit
      ? `${product.quantity} ${product.unit}`
      : null)
  );
}
export function offerConditions(obs) {
  if (!obs) return [];
  return [
    obs.membership_required || obs.price_type === "member"
      ? "Krever butikkens app/medlemskap"
      : null,
    Number(obs.min_packages) > 1
      ? `Kjøp ${obs.min_packages} pakker for ${formatKr(bundlePrice(obs))} ${obs.currency || ""}`
      : null,
    obs.max_packages ? `Maks ${obs.max_packages} pakker per husholdning` : null,
    obs.deposit_extra ? "Pant kommer i tillegg" : null,
    obs.conditions || null,
  ].filter(Boolean);
}
// Complete groups only; leftovers require a single price in the SAME store.
export function packageCost(obs, packages = 1, singlePrice = null) {
  const quantity = Number(packages),
    unit = perPackagePrice(obs);
  if (!obs || unit == null || !Number.isFinite(quantity) || quantity <= 0)
    return null;
  if (!Number.isInteger(quantity) && obs.price_basis !== "unit") return null;
  if (obs.membership_required || obs.price_type === "member") return null;
  if (obs.max_packages && quantity > obs.max_packages) return null;
  const group = Math.max(1, Number(obs.min_packages) || 1);
  if (!Number.isInteger(group)) return null;
  if (group === 1) return unit * quantity;
  if (quantity < group) return null;
  const remainder = quantity % group;
  if (remainder && (!singlePrice || singlePrice.store_id !== obs.store_id))
    return null;
  return (
    Math.floor(quantity / group) * unit * group +
    remainder * (perPackagePrice(singlePrice) || 0)
  );
}
export function pickPrice(observations, country, { packages = 1 } = {}) {
  const candidates = (observations || []).filter(
    (o) =>
      o.store_country === country &&
      (!o.currency || o.currency === (country === "SE" ? "SEK" : "NOK")) &&
      o.price_type !== "deposit" &&
      perPackagePrice(o) != null &&
      freshnessStatus(o).key !== "missing",
  );
  if (!candidates.length) return null;
  const unconditional = candidates.filter(
    (o) =>
      !o.membership_required &&
      o.price_type !== "member" &&
      !(Number(o.min_packages) > 1),
  );
  const cheapest = (values) =>
    values.slice().sort((a, b) => perPackagePrice(a) - perPackagePrice(b))[0] ||
    null;
  let selected = null,
    total = null;
  for (const observation of candidates) {
    const single = cheapest(
      unconditional.filter((o) => o.store_id === observation.store_id),
    );
    const cost = packageCost(observation, packages, single);
    if (cost != null && (total == null || cost < total)) {
      selected = observation;
      total = cost;
    }
  }
  return {
    base: selected,
    member: cheapest(
      candidates.filter(
        (o) => o.membership_required || o.price_type === "member",
      ),
    ),
    multi: selected?.min_packages > 1 ? selected : null,
    preview: cheapest(candidates),
    total,
    otherStore: false,
  };
}
export function priceInfo(
  observations,
  country,
  { packages = 1, rate = null } = {},
) {
  const picks = pickPrice(observations, country, { packages });
  const chosen = picks?.base || null,
    freshness = freshnessStatus(chosen);
  const average = chosen ? picks.total / packages : null;
  return {
    obs: chosen,
    preview: chosen || picks?.preview || null,
    nok: country === "SE" ? seToNok(average, rate) : average,
    member: picks?.member || null,
    multi: picks?.multi || null,
    demo: !!chosen?.is_demo,
    stale: !!chosen && freshness.key !== "fresh",
    fresh: freshness.key === "fresh",
    freshness,
    otherStore: false,
  };
}
export function comparePair(
  noInfo,
  seInfo,
  { rate = null, noSize = null, seSize = null } = {},
) {
  if (
    !noInfo?.obs ||
    !seInfo?.obs ||
    !Number.isFinite(noInfo.nok) ||
    !Number.isFinite(seInfo.nok) ||
    noInfo.nok <= 0 ||
    seInfo.nok <= 0
  )
    return { status: "missing" };
  const noFresh = freshnessStatus(noInfo.obs),
    seFresh = freshnessStatus(seInfo.obs);
  if (noFresh.key === "missing" || seFresh.key === "missing")
    return { status: "missing" };
  const noBase = noSize && toBaseUnit(noSize.qty, noSize.unit);
  const seBase = seSize && toBaseUnit(seSize.qty, seSize.unit);
  if (!noBase || !seBase || noBase.unit !== seBase.unit)
    return { status: "incompatible" };
  const unequal = Math.abs(noBase.qty - seBase.qty) > 1e-9;
  const swedishEquivalent = (seInfo.nok * noBase.qty) / seBase.qty;
  const result = {
    approx: true,
    savingKr: noInfo.nok - swedishEquivalent,
    savingPct: Math.round((1 - swedishEquivalent / noInfo.nok) * 100),
    perUnit: unequal ? noBase.unit : null,
    basisLabel: unequal
      ? "for samme mengde som den norske pakken"
      : "per pakke",
  };
  // Demo pairs get real numbers too, but are always labeled as an example.
  if (noInfo.demo || seInfo.demo) return { status: "demo", ...result };
  return { status: "ok", ...result };
}
export function packagesNeeded(desiredBase, product) {
  const size = toBaseUnit(product?.quantity, product?.unit);
  if (
    !size ||
    !desiredBase ||
    size.unit !== desiredBase.unit ||
    !(desiredBase.qty > 0)
  )
    return null;
  return product.sold_by_weight
    ? desiredBase.qty / size.qty
    : Math.max(1, Math.ceil(desiredBase.qty / size.qty - 1e-9));
}
export function effectivePriceNok(obs, country, rate) {
  return country === "SE"
    ? seToNok(perPackagePrice(obs), rate)
    : perPackagePrice(obs);
}
export function bestPrice(observations, country) {
  return pickPrice(observations, country)?.base || null;
}

export function fuelDifferenceText(norwegianCost, swedishCost) {
  if (!Number.isFinite(norwegianCost) || !Number.isFinite(swedishCost))
    return "Prisgrunnlag mangler";
  const difference = norwegianCost - swedishCost;
  return difference > 0
    ? `Ca. ${formatKr(difference)} lavere i Sverige`
    : difference < 0
      ? `Sverige er ca. ${formatKr(Math.abs(difference))} dyrere`
      : "Samme beregnede pris";
}