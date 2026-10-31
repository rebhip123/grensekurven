import {
  amountUnitSuffix,
  buildCard,
  formatAmount,
  withoutBrandDifference,
} from "./comparisonPreview.js";
import {
  KILDE_LABELS,
  offerAlternative,
  toBaseUnit,
  unitDiffText,
} from "./pricing.js";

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

// Kildemerkingen følger prisenes eget grunnlag. Den norske siden kalles alltid
// «Norsk referansepris» – selve kilden, butikken og kontrolldatoen står i
// produktdetaljene og i databasen. Svenske priser er en kjedepris uten
// dokumentert butikksted, eller en dokumentert butikkpris når stedet er
// verifisert.
export function sideSourceLabel(side) {
  const price = side.primary;
  if (!price) return "Ingen pris registrert";
  if (price.sourceLabel === "store_offers")
    return price.locationVerified
      ? "Dokumentert butikkpris"
      : "Butikkens tilbudsside (referanse)";
  if (side.product.country === "NO") return "Norsk referansepris";
  if (price.sourceLabel === "primat") return "Svensk kjede-/referansepris";
  return KILDE_LABELS[price.sourceLabel] || "Referansepris";
}

// Butikk-/kjedelinjen på svensk side. En navngitt butikk er bare en dokumentert
// lokal pris når stedet er verifisert; ellers er prisen en kjedereferanse.
export function storeLine(side) {
  const price = side.primary;
  if (!price || side.product.country !== "SE") return null;
  if (price.locationVerified)
    return price.store
      ? `${price.store} · dokumentert butikkpris`
      : "Dokumentert butikkpris";
  return price.store
    ? `${price.store} – kjedereferanse`
    : "Kjedereferanse uten dokumentert sted";
}

function sideView(side) {
  const product = side.product;
  const price = side.primary;
  if (!price) return { available: false, product };
  const approximated = price.currency === "SEK" && price.nok != null;
  // En reservepris i feil valuta vises i sin egen valuta, aldri omregnet.
  const amountText =
    price.nok != null
      ? `${approximated ? "ca. " : ""}${formatAmount(price.nok)}`
      : formatAmount(price.packagePrice, price.currency || "NOK");
  return {
    available: true,
    product,
    brand: product.brand || "Ukjent merke",
    name: product.name,
    packageLabel: product.package_label || "Pakning ikke dokumentert",
    // Beløpets enhet kommer fra prisobservasjonen, ikke fra vareflagget alene.
    amountSuffix: amountUnitSuffix(price.obs, product),
    sourceLabel: sideSourceLabel(side),
    storeLine: storeLine(side),
    nok: price.nok,
    approximated,
    amountText,
    original: approximated ? formatAmount(price.packagePrice, "SEK") : null,
    unitValue: price.unitValue,
    unit: price.unit,
    priceLabel: price.label,
    validUntil: price.validUntil,
    conditions: price.conditions,
    // Billigere tilbud vises som alternativ når ordinærprisen er grunnlaget.
    alternative: offerAlternative(side.info),
    hasRegular: side.hasRegular,
    freshness: price.freshness,
  };
}

// Kort vurderingstekst: merke og pakning står allerede på hver side, så her
// gjentas bare det som faktisk skiller varene. GTIN og hele beregningen ligger
// i produktdetaljene.
function shortAssessment(pair) {
  return withoutBrandDifference(pair.differences).join(" · ");
}

// Merking og farge styres av price.status, ikke av om det finnes et tall.
const STATUS_VIEW = {
  confirmed: { tone: "confirmed", label: "Bekreftet prisforskjell", note: null },
  guided: {
    tone: "guided",
    label: "Veiledende prisforskjell – ikke bekreftet",
    note: "Minst én pris er 8–30 dager gammel.",
  },
  conditional: {
    tone: "conditional",
    label: "Betinget prisforskjell – krever vilkår",
    note: null,
  },
  blocked: { tone: "none", label: "Ingen beregnet prisforskjell", note: null },
  missing: { tone: "none", label: "Prisgrunnlag mangler", note: null },
};

function statusView(price) {
  const base = STATUS_VIEW[price.status] || STATUS_VIEW.blocked;
  const blocking = (price.blocking || []).join(" · ");
  let note = base.note;
  if (price.status === "conditional")
    note = `Kjøpsvilkår: ${blocking}`.replace(/ · $/, "");
  else if (price.status === "guided")
    // Merkingen sier om det er prisen, kursen eller begge som gjør den veiledende.
    note = blocking || base.note;
  else if (price.status === "blocked" || price.status === "missing")
    note = blocking || null;
  return { key: price.status, tone: base.tone, label: base.label, note };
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
  // Enhetsprisen er alltid hovedsammenligningen – også når pakningene er like
  // store. Én felles regel gir samme tekst her som i søket og handlelisten.
  const unitMain = no.unitValue != null && se.unitValue != null;
  const saving = card.price.saving;
  const diffText = saving
    ? unitDiffText({
        unit: saving.unit,
        savingKr: saving.kr,
        savingPct: saving.pct,
        sameUnitPrice: saving.sameUnitPrice,
      })
    : null;
  const basis = diffText
    ? `per ${saving.unit}: enhetsprisene i NOK, norsk enhetspris som grunnlag for prosenten`
    : null;

  return {
    no,
    se,
    unitMain,
    sameAmount,
    basis,
    diffText,
    saving,
    status: statusView(card.price),
    rateNote: card.rateNote || null,
    rateKey: card.rate?.key || null,
    pairText: shortAssessment(card.pair),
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