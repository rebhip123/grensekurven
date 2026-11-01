import {
  RATE_GUIDED_LABEL,
  bundlePrice,
  campaignStatus,
  fmtDate,
  formatKr,
  freshnessStatus,
  isUsablePrice,
  offerConditions,
  packageText,
  perPackagePrice,
  rateGuard,
  seToNok,
  stockholmDate,
  unitFamily,
} from "./pricing.js";

// Ukens tilbud er et begrenset utvalg av det som allerede er hentet. Her ligger
// reglene for hvilke tilbud som kan vises, butikkvalget og teksten på kortet –
// uten nye pris- eller valutaberegninger. Alt gjenbruker den felles prisvakten.
export const OFFERS_PER_STORE = 2;
export const OFFERS_MAX = 6;

// Samme stedsregel som før: bare dokumenterte svenske butikksteder. En
// kjedereferanse eller nettpris er ikke et sted og skal ikke kunne velges.
export function offerPlace(obs) {
  return (
    obs.store_country === "SE" &&
    obs.location_verified === true &&
    obs.channel !== "online"
  );
}

// Butikkene skilles på butikk-ID, ikke kjede: to MaxiMat-butikker er to valg.
// Har to butikker samme navn, merkes de med sted eller en kort ID-bakdel.
export function offerStoreOptions(observations) {
  const byId = new Map();
  for (const obs of observations || []) {
    const id = obs.store_id;
    if (!id || byId.has(id)) continue;
    byId.set(id, { id, name: obs.store_name || "Ukjent butikk" });
  }
  const stores = [...byId.values()];
  const sameName = new Map();
  for (const store of stores)
    sameName.set(store.name, (sameName.get(store.name) || 0) + 1);
  return stores.map((store) => ({
    id: store.id,
    label:
      sameName.get(store.name) > 1
        ? `${store.name} (${store.id.slice(-4)})`
        : store.name,
  }));
}

// «Utløper i dag» krever at sluttdatoen faktisk er i dag i Sverige og at
// tilbudet fortsatt er aktivt. Sluttdatoen vises uansett ved siden av.
export function offerExpiry(obs, now = new Date()) {
  const status = campaignStatus(obs, now);
  const value = obs?.valid_until || null;
  const valid = !!value && Number.isFinite(Date.parse(value));
  const endDay = !valid
    ? null
    : /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value
      : stockholmDate(new Date(value));
  const expiresToday =
    status === "active" && !!endDay && endDay === stockholmDate(now);
  return {
    status,
    expiresToday,
    label: expiresToday ? "Utløper i dag" : null,
    dateText: valid
      ? `Til og med ${fmtDate(value)}`
      : value
        ? "Sluttdato er ugyldig"
        : "Sluttdato mangler",
  };
}

// Beløpet står alltid i prisens egen valuta. En rå flerkjøpspris er totalen for
// hele kjøpet og merkes aldri «per pakke»; pakkeprisen vises som egen linje.
export function offerCardView(obs, product, rate, now = new Date()) {
  const guard = rateGuard(rate);
  const min = Math.max(1, Number(obs?.min_packages) || 1);
  const perUnit = obs?.price_basis === "unit";
  const currency = obs?.currency || "SEK";
  const unit = perUnit
    ? unitFamily(obs?.unit_price_unit) || unitFamily(product?.unit)
    : product?.sold_by_weight
      ? unitFamily(product?.unit)
      : null;
  const suffix = unit ? `/${unit}` : "";
  // Prisen vises med valutakode, ikke «kr», så NOK og SEK aldri blandes.
  const amount = (value) => formatKr(value).replace(/ kr$/, "");
  const bundle = !perUnit && min > 1;
  const headline = bundle
    ? `${min} for ${amount(bundlePrice(obs))} ${currency}`
    : `${amount(obs?.price)} ${currency}${suffix}`;
  // NOK bare når valutavakten tillater omregning; beløpet merkes «ca.».
  const nok = seToNok(obs?.price, guard);
  const status = freshnessStatus(obs, now);
  return {
    title: product?.name || "Ukjent vare",
    packageLabel: packageText(product) || null,
    storeLabel: obs?.store_name || null,
    expiry: offerExpiry(obs, now),
    // Vilkårene kommer fra den felles hjelperen. Beløpet skrives med én
    // valuta – «60,00 SEK», ikke «60,00 kr SEK».
    conditions: offerConditions(obs).map((text) =>
      text.replace(/ kr (SEK|NOK)\b/g, " $1"),
    ),
    priceHeadline: headline,
    pricePerPackage: bundle
      ? `${amount(perPackagePrice(obs))} ${currency} per pakke`
      : null,
    nokLine:
      nok == null
        ? null
        : `≈ ${amount(nok)} NOK${bundle ? "" : suffix}`,
    rateNote: guard.key === "guided" ? RATE_GUIDED_LABEL : null,
    statusLabel: status.key === "fresh" ? null : status.label,
  };
}

// Butikkvalget ligger i URL-en, så en retur fra en vare beholder filteret.
export function readStoreParam(source) {
  const params =
    typeof source === "string" ? new URLSearchParams(source) : source;
  const value = params?.get?.("butikk");
  return value ? value : null;
}

export function selectOffers({
  observations = [],
  productsById = {},
  storeId = null,
  rate = null,
  now = new Date(),
} = {}) {
  const placed = (observations || []).filter(offerPlace);
  const stores = offerStoreOptions(placed);
  const usable = placed.filter((obs) => isUsablePrice(obs, now));
  // Et ukjent butikkvalg (utdatert lenke) faller tilbake til alle butikker.
  const selected = storeId && stores.some((s) => s.id === storeId) ? storeId : null;
  const pool = selected
    ? usable.filter((obs) => obs.store_id === selected)
    : usable;
  // Filteret er tatt på hele det gyldige utvalget først. Deretter fordeles
  // kortene: høyst to per butikk, slik at flere butikker blir synlige. Er én
  // butikk valgt, ville den grensen skjult butikkens egne tilbud, og bare
  // totalgrensen gjelder.
  const capPerStore = selected ? OFFERS_MAX : OFFERS_PER_STORE;
  const perStore = {};
  const items = [];
  for (const obs of pool) {
    if (items.length >= OFFERS_MAX) break;
    const key = obs.store_id || "ukjent";
    const used = perStore[key] || 0;
    if (used >= capPerStore) continue;
    perStore[key] = used + 1;
    const product = productsById[obs.product_id] || null;
    items.push({
      obs,
      product,
      view: offerCardView(obs, product, rate, now),
    });
  }
  return {
    stores,
    items,
    selectedStoreId: selected,
    selectedStoreLabel: stores.find((s) => s.id === selected)?.label || null,
    // Antall gyldige tilbud i det valgte utvalget, til «viser N av M».
    total: pool.length,
    shown: items.length,
    capPerStore,
    max: OFFERS_MAX,
  };
}