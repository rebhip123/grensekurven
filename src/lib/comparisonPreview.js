import {
  perPackagePrice,
  seToNok,
  isActivePrice,
  toBaseUnit,
  comparisonFreshness,
} from "@/lib/pricing";

// Fem utvalgte par som forhåndsvises i pristestvisningen. Parene er fortsatt
// pending og vises aldri i offentlig sammenligning eller bekreftede summer.
export const PREVIEW_PAIRS = [
  { match_id: "6ae3420838179ffc3980ba73", title: "Kjøttdeig 14 %" },
  { match_id: "6ae3420838179ffc3980ba77", title: "Bacon, skivet" },
  { match_id: "6ae3420838179ffc3980ba7b", title: "Brie" },
  {
    match_id: "6ae3416e0b261eff03ba6f7a",
    title: "Pastasaus Classico",
    no_variant: "Pastasaus",
  },
  {
    match_id: "6ae3416e0b261eff03ba6f79",
    title: "Pastasaus Bolognese",
    no_variant: "Bolognese",
  },
];

export function formatAmount(value, currency = "NOK") {
  if (value == null || !Number.isFinite(Number(value))) return "–";
  const number = Number(value).toLocaleString("nb-NO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "NOK" ? `${number} kr` : `${number} ${currency}`;
}

export function untilLabel(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return "";
  return `til ${new Date(value).toLocaleDateString("nb-NO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })}`;
}

export function controlLabel(iso) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return "ikke oppgitt";
  return new Date(iso).toLocaleString("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function priceLabel(obs) {
  switch (obs.price_type) {
    case "regular":
      return "Vanlig pris";
    case "offer":
      return "Tilbudspris";
    case "member":
      return "Medlemspris";
    case "multiprice":
      return `Flerkjøp${obs.min_packages ? `, ${obs.min_packages} stk` : ""}`;
    default:
      return "Pris";
  }
}

function conditions(obs) {
  const list = [];
  if (obs.membership_required) list.push("Medlemskap kreves");
  if (Number(obs.min_packages) > 1)
    list.push(`Minst ${Number(obs.min_packages)} pakker`);
  if (Number(obs.max_packages) > 1)
    list.push(`Maks ${Number(obs.max_packages)} kjøp`);
  return list;
}

// Aktive, dokumenterte priser. Utgåtte tilbud og eksempeldata holdes utenfor.
function activePrices(obsList, productId) {
  return (obsList || []).filter(
    (o) =>
      o.product_id === productId &&
      o.is_current &&
      !o.is_demo &&
      perPackagePrice(o) != null &&
      isActivePrice(o),
  );
}

const cheapest = (list) =>
  [...list].sort((a, b) => perPackagePrice(a) - perPackagePrice(b))[0] || null;

export function sidePrices(obsList, productId) {
  const active = activePrices(obsList, productId);
  const byType = (type) => active.filter((o) => o.price_type === type);
  const regular = byType("regular");
  const offers = byType("offer");
  const primary = cheapest(regular.length ? regular : offers);
  const alternatives = [...byType("member"), ...byType("multiprice")]
    .filter((o) => o !== primary)
    .sort((a, b) => perPackagePrice(a) - perPackagePrice(b));
  return { primary, alternatives, hasRegular: regular.length > 0 };
}

function buildPrice(obs, product, rate) {
  const packagePrice = perPackagePrice(obs);
  const nok = obs.currency === "SEK" ? seToNok(packagePrice, rate?.rate) : packagePrice;
  const base = product.package_uncertain
    ? null
    : toBaseUnit(product.quantity, product.unit);
  return {
    obs,
    label: priceLabel(obs),
    packagePrice,
    currency: obs.currency,
    nok,
    unitValue: base && nok != null ? nok / base.qty : null,
    unit: base?.unit || null,
    conditions: conditions(obs),
    confirmed: obs.confirmed_at,
    validUntil: obs.valid_until || null,
    store: obs.store_name,
    sourceLabel: obs.source,
  };
}

function buildSide(product, prices, rate) {
  return {
    product,
    primary: prices.primary ? buildPrice(prices.primary, product, rate) : null,
    alternatives: prices.alternatives.map((o) => buildPrice(o, product, rate)),
    hasRegular: prices.hasRegular,
  };
}

function relation(noP, seP) {
  const sameGtin =
    noP.barcode && seP.barcode && String(noP.barcode) === String(seP.barcode);
  const sameBrand =
    (noP.brand || "").toLowerCase() === (seP.brand || "").toLowerCase();
  const samePackage =
    noP.package_label &&
    seP.package_label &&
    noP.package_label.replace(/\s/g, "") === seP.package_label.replace(/\s/g, "");
  const identical = Boolean(sameGtin && sameBrand && samePackage);
  return {
    identical,
    label: identical ? "Identisk vare" : "Tilsvarende vare",
    note: identical
      ? "Samme GTIN, merke og pakningsstørrelse på begge sider."
      : "Ikke samme vare: vurder forskjellene under før en eventuell godkjenning.",
  };
}

function differences(noP, seP) {
  const out = [];
  if ((noP.brand || "").toLowerCase() !== (seP.brand || "").toLowerCase())
    out.push(`Ulikt merke: ${noP.brand || "ukjent"} mot ${seP.brand || "ukjent"}`);
  const noFat = (noP.name || "").match(/(\d+)\s*%/);
  const seFat = (seP.name || "").match(/(\d+)\s*%/);
  if (noFat && seFat && noFat[1] !== seFat[1])
    out.push(`Fettinnhold ${noFat[1]} % mot ${seFat[1]} %`);
  if ((noP.package_label || "") !== (seP.package_label || ""))
    out.push(
      `Pakning ${noP.package_label || "ukjent"} mot ${seP.package_label || "ukjent"}`,
    );
  return out;
}

function compare(noSide, seSide) {
  const no = noSide.primary;
  const se = seSide.primary;
  if (!no || !se || no.nok == null || se.nok == null) return null;
  const sameQuantity =
    noSide.product.quantity === seSide.product.quantity &&
    noSide.product.unit === seSide.product.unit;
  const sameSize =
    noSide.product.package_label === seSide.product.package_label &&
    no.unit === se.unit &&
    no.unitValue != null &&
    se.unitValue != null;
  const useUnit =
    !sameSize && no.unitValue != null && se.unitValue != null && no.unit === se.unit;
  const noValue = useUnit ? no.unitValue : no.nok;
  const seValue = useUnit ? se.unitValue : se.nok;
  const diff = noValue - seValue;
  const pct = noValue > 0 ? Math.round((diff / noValue) * 100) : null;
  return {
    sameQuantity,
    sameSize,
    useUnit,
    unit: no.unit,
    diff,
    pct,
    cheaper: diff > 0 ? "Sverige" : diff < 0 ? "Norge" : null,
    basis: sameSize
      ? `Lik pakning (${noSide.product.package_label}), så pakkepris kan sammenlignes direkte.`
      : useUnit
        ? `Ulik pakning (${noSide.product.package_label} mot ${seSide.product.package_label}). Prisforskjellen er derfor regnet per ${no.unit}.`
        : "Pakningsstørrelsen er ikke sammenlignbar; viser pakkepriser.",
  };
}

export function buildCard(cfg, match, productById, obsList, rate) {
  const noP = productById[match.no_product_id];
  const seP = productById[match.se_product_id];
  if (!noP || !seP) return null;

  const noSide = buildSide(noP, sidePrices(obsList, noP.id), rate);
  const seSide = buildSide(seP, sidePrices(obsList, seP.id), rate);
  const comparison = compare(noSide, seSide);
  const freshness = comparisonFreshness(
    noSide.primary?.obs,
    seSide.primary?.obs,
  );
  // Ordinær pris er standard. Kortet regnes som klart først når begge sider
  // har en vanlig pris og dokumentert pakningsstørrelse.
  const issues = [];
  const ordinaryIssue = (side, country) => {
    if (!side.primary) return `Ordinær ${country} pris mangler`;
    if (side.primary.obs.price_type !== "regular")
      return `Bare ${side.primary.label.toLowerCase()} på ${country} side`;
    return null;
  };
  [ordinaryIssue(noSide, "norsk"), ordinaryIssue(seSide, "svensk")]
    .filter(Boolean)
    .forEach((issue) => issues.push(issue));
  if (
    [noSide, seSide].some(
      (side) => side.primary && side.primary.unitValue == null,
    )
  )
    issues.push("Dokumentert pakningsstørrelse mangler");

  const nonRegular = [noSide, seSide].filter(
    (side) => side.primary && side.primary.obs.price_type !== "regular",
  );

  return {
    ...cfg,
    match,
    noSide,
    seSide,
    relation: relation(noP, seP),
    differences: differences(noP, seP),
    comparison,
    freshness,
    issues,
    nonRegularNote: nonRegular.length
      ? `Merk: ${nonRegular.map((side) => side.primary.label.toLowerCase()).join(" og ")} er brukt, ikke ordinær pris.`
      : null,
    ready: issues.length === 0,
    variant: cfg.no_variant || null,
  };
}