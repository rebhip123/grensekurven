import {
  amountUnitSuffix,
  buildCard,
  formatAmount,
  withoutBrandDifference,
} from "./comparisonPreview.js";
import { offerAlternative, toBaseUnit, unitDiffText } from "./pricing.js";
import { compactPriceBasis, sourceLabelFor, storeLineFor } from "./priceLabels.js";
import { productDifferences } from "./productDifferences.js";

// Forsiden er datadrevet: den viser de godkjente, ikke-demo koblingene som har
// en beregnet prisforskjell akkurat nå. Ingen par er låst på forhånd, så et par
// som mister prisgrunnlaget forsvinner av seg selv og et nytt kan komme inn.
export const MAX_FRONT_PAGE_CARDS = 6;

// Rekkefølgen mellom prisstatusene: en bekreftet forskjell går foran en
// veiledende, som går foran en betinget. Innenfor samme status sorteres det på
// hvor mye som spares per sammenligningsmengde.
const STATUS_ORDER = { confirmed: 0, guided: 1, conditional: 2, blocked: 3 };

// Et kort krever en pris på begge sider. Utløpte, utdaterte og manglende priser
// gir ingen sammenligning og vises aldri. En betinget pris (medlemskap,
// minstekjøp) kan vises med vilkårene sine, men aldri som en besparelse.
export function isFrontPageCard(card) {
  return Boolean(
    card &&
      card.price?.status &&
      card.price.status !== "missing" &&
      STATUS_ORDER[card.price.status] !== undefined &&
      card.noSide?.primary &&
      card.seSide?.primary &&
      !card.noSide.product.is_demo &&
      !card.seSide.product.is_demo,
  );
}

// Besparelsen er fortegnssatt: positiv når Sverige er billigst, negativ når
// Norge er billigst. Den må aldri måles med absoluttverdi – da ville en vare der
// Norge er billigst blitt rangert som en stor svensk besparelse.
const savingKr = (card) =>
  card.price.saving && Number.isFinite(card.price.saving.kr)
    ? card.price.saving.kr
    : null;

function better(candidate, current) {
  const a = STATUS_ORDER[candidate.price.status];
  const b = STATUS_ORDER[current.price.status];
  if (a !== b) return a < b;
  const sa = savingKr(candidate);
  const sb = savingKr(current);
  if (sa == null) return false;
  if (sb == null) return true;
  const positive = (value) => (value > 0 ? 1 : 0);
  if (positive(sa) !== positive(sb)) return positive(sa) > positive(sb);
  return sa > sb;
}

// Kildemerkingen følger prisenes eget grunnlag. Den norske siden kalles alltid
// «Norsk referansepris» – selve kilden, butikken og kontrolldatoen står i
// produktdetaljene og i databasen. Svenske priser er en kjedepris uten
// dokumentert butikksted, eller en dokumentert butikkpris når stedet er
// verifisert.
export function sideSourceLabel(side) {
  const price = side.primary;
  if (!price) return "Ingen pris registrert";
  return sourceLabelFor(
    {
      source: price.sourceLabel,
      channel: price.channel,
      location_verified: price.locationVerified,
    },
    side.product.country,
  );
}

// Samme butikk-/kjedelinje som søket bruker, så forsiden og Matvarer ikke kan
// komme til å merke samme pris ulikt.
export function storeLine(side) {
  const price = side.primary;
  if (!price) return null;
  return storeLineFor(
    {
      store_name: price.store,
      source: price.sourceLabel,
      channel: price.channel,
      location_verified: price.locationVerified,
    },
    side.product.country,
  );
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
    compactBasis: compactPriceBasis(price.obs, product.country),
    confirmedAt: price.confirmed,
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
    // Dokumenterte vareforskjeller (fersk/fryst, bearbeiding, økologisk) vises
    // som egne merkelapper, slik at besparelsen ikke leses som om varene var like.
    differences: productDifferences(
      card.noSide.product,
      card.seSide.product,
    ),
  };
}

// Alle brukbare sammenligninger, sortert slik «Mest å spare» faktisk er mest å
// spare: en bekreftet svensk besparelse først, deretter veiledende og betinget,
// og innenfor samme status den største svenske besparelsen. Er Norge billigst,
// havner paret nederst i stedet for å bli presentert som en besparelse.
export function buildAllCards(matches, productById, observations, rate) {
  // Ett kort per norsk vare: har varen flere godkjente alternativer, vises det
  // mest troverdige og deretter det som sparer mest. Alternativene er fortsatt
  // tilgjengelige på produktsiden.
  const best = new Map();
  for (const match of matches || []) {
    if (match.status !== "approved" || match.match_method === "demo") continue;
    const noProduct = productById[match.no_product_id];
    const seProduct = productById[match.se_product_id];
    if (!noProduct || !seProduct) continue;
    const card = buildCard(
      { match_id: match.id, title: noProduct.name },
      match,
      productById,
      observations,
      rate,
    );
    if (!isFrontPageCard(card)) continue;
    const current = best.get(noProduct.id);
    if (!current || better(card, current))
      best.set(noProduct.id, { ...card, view: homeCardView(card) });
  }
  return [...best.values()].sort(
    (a, b) =>
      STATUS_ORDER[a.price.status] - STATUS_ORDER[b.price.status] ||
      (savingKr(b) ?? -Infinity) - (savingKr(a) ?? -Infinity),
  );
}

// Forsiden viser et fast antall kort; oversikten viser alle.
export function buildFrontPageCards(matches, productById, observations, rate) {
  return buildAllCards(matches, productById, observations, rate).slice(
    0,
    MAX_FRONT_PAGE_CARDS,
  );
}