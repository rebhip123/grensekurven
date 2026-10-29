import { buildCard, formatAmount } from "./comparisonPreview.js";
import { KILDE_LABELS, toBaseUnit } from "./pricing.js";

// De fire vareparene som er godkjent og vises på forsiden, i visningsrekkefølge.
// Kortet tegnes bare når koblingen faktisk er godkjent i databasen, slik at
// pending-par (bl.a. Brie) aldri når forsiden.
export const FRONT_PAGE_PAIRS = [
  {
    match_id: "6ae3420838179ffc3980ba73",
    title: "First Price kjøttdeig 14 %",
  },
  { match_id: "6ae3420838179ffc3980ba77", title: "Gilde Stjernebacon" },
  {
    match_id: "6ae3416e0b261eff03ba6f7a",
    title: "Barilla Classico",
    no_variant: "Pastasaus",
  },
  {
    match_id: "6ae3416e0b261eff03ba6f79",
    title: "Mutti Bolognese",
    no_variant: "Pastasaus",
  },
];

// Kildemerkingen følger prisenes eget grunnlag: MENY er en nettpris, Primat er
// en kjedepris uten dokumentert butikksted, og butikktilbud er bare en
// dokumentert butikkpris når stedet er verifisert.
export function sideSourceLabel(side) {
  const price = side.primary;
  if (!price) return "Ingen pris registrert";
  if (price.sourceLabel === "store_offers")
    return price.locationVerified
      ? "Dokumentert butikkpris"
      : "Butikkens tilbudsside (referanse)";
  if (price.sourceLabel === "meny") return "MENY-nettpris";
  if (price.sourceLabel === "primat") return "Svensk kjede-/referansepris";
  return KILDE_LABELS[price.sourceLabel] || "Referansepris";
}

function sideView(side) {
  const product = side.product;
  const price = side.primary;
  if (!price) return { available: false, product };
  const approximated = price.currency === "SEK";
  return {
    available: true,
    product,
    brand: product.brand || "Ukjent merke",
    name: product.name,
    packageLabel: product.package_label || "Pakning ikke dokumentert",
    sourceLabel: sideSourceLabel(side),
    nok: price.nok,
    approximated,
    original: approximated ? formatAmount(price.packagePrice, "SEK") : null,
    unitValue: price.unitValue,
    unit: price.unit,
    priceLabel: price.label,
    validUntil: price.validUntil,
    conditions: price.conditions,
    hasRegular: side.hasRegular,
    freshness: price.freshness,
  };
}

function packageNote(card) {
  const differences = card.pair.differences;
  if (!differences.length) return card.pair.note;
  return `${card.pair.note} ${differences.join(" · ")}.`;
}

// Alt visningen trenger, regnet ut fra de samme prisvaktene som resten av appen.
export function homeCardView(card) {
  const no = sideView(card.noSide);
  const se = sideView(card.seSide);
  const noBase = toBaseUnit(
    card.noSide.product.quantity,
    card.noSide.product.unit,
  );
  const seBase = toBaseUnit(
    card.seSide.product.quantity,
    card.seSide.product.unit,
  );
  const sameAmount = Boolean(
    noBase &&
      seBase &&
      noBase.unit === seBase.unit &&
      Math.abs(noBase.qty - seBase.qty) < 1e-9,
  );
  // Ulike pakninger: kr/kg er hovedsammenligningen, og prisforskjellen oppgis
  // per samme mengde som den norske pakken.
  const unitMain = !sameAmount && no.unitValue != null && se.unitValue != null;
  const saving = card.price.saving;
  const basis = saving
    ? unitMain
      ? `per ${card.noSide.product.package_label || `${noBase.qty} ${noBase.unit}`} – samme mengde som norsk pakke`
      : `per pakke (${card.noSide.product.package_label || "samme mengde"} på begge sider)`
    : null;
  const unitGap =
    saving && unitMain ? Math.abs(no.unitValue - se.unitValue) : null;

  return {
    no,
    se,
    unitMain,
    sameAmount,
    basis,
    unitGap,
    saving,
    pairText: packageNote(card),
  };
}

export function buildFrontPageCards(matches, productById, observations, rate) {
  return FRONT_PAGE_PAIRS.map((cfg) => {
    const match = (matches || []).find((m) => m.id === cfg.match_id);
    if (!match || match.status !== "approved") return null;
    const card = buildCard(cfg, match, productById, observations, rate);
    // Uten en brukbar pris på begge sider finnes ingen prisforskjell å vise.
    // Utløper et tilbud uten annen brukbar pris, forsvinner kortet automatisk.
    if (!card || card.price.status === "missing") return null;
    return { ...card, view: homeCardView(card) };
  }).filter(Boolean);
}