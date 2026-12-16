import { ALL_OFFER_AREAS, offersForArea } from "./storeOfferLinks.js";
import {
  RATE_GUIDED_LABEL,
  bundlePrice,
  campaignStatus,
  convertSekToNok,
  fmtDate,
  formatKr,
  freshnessStatus,
  isUsablePrice,
  offerConditions,
  packageText,
  perPackagePrice,
  rateGuard,
  stockholmDate,
  toBaseUnit,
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
    shortDateText: endDay ? `Til ${endDay.slice(8, 10)}.${endDay.slice(5, 7)}${endDay.slice(0,4) !== stockholmDate(now).slice(0,4) ? "." + endDay.slice(0,4) : ""}` : null,
    dateText: valid
      ? `Til og med ${fmtDate(value)}`
      : value
        ? "Sluttdato er ugyldig"
        : "Sluttdato mangler",
  };
}

// Manglende valuta blir aldri SEK av seg selv: bare en dokumentert valuta kan
// vises, og bare SEK kan regnes om til NOK.
export function offerCurrency(obs) {
  const value = typeof obs?.currency === "string" ? obs.currency.trim() : "";
  return value ? value.toUpperCase() : null;
}

// Compact offer cards only. Retain the original terms for the detail view and
// purchase calculations. Never abbreviate mixed/unknown free-text conditions.
export function compactOfferConditions(conditions = []) {
  return [...new Set(conditions.map(text => {
    const limit = text.trim().match(/^Maks\s+(\d+)\s+pakker?\s+per\s+husholdning\.?$/i);
    if (limit) return `Maks ${limit[1]} pk. per husstand`;
    if (text === "Krever butikkens app/medlemskap") return "App-/medlemstilbud";
    return text;
  }))];
}

// Beløpet står alltid i prisens egen valuta. En rå flerkjøpspris er totalen for
// hele kjøpet og merkes aldri «per pakke»; pakkeprisen vises som egen linje.
// Kontrolltidspunktet `now` styrer prisen, kampanjen og valutavurderingen.
export function offerCardView(obs, product, rate, now = new Date()) {
  const currency = offerCurrency(obs);
  const code = currency ? ` ${currency}` : "";
  const min = Math.max(1, Number(obs?.min_packages) || 1);
  const perUnit = obs?.price_basis === "unit";
  // En dokumentert prisbasis vinner over varens veieindikasjon: en pakkepris er
  // aldri en kilopris.
  const documentedBasis = ["package", "bundle", "unit"].includes(
    obs?.price_basis,
  );
  const unit = perUnit
    ? unitFamily(obs?.unit_price_unit) || unitFamily(product?.unit)
    : !documentedBasis && product?.sold_by_weight
      ? unitFamily(product?.unit)
      : null;
  const suffix = unit ? `/${unit}` : "";
  // Prisen vises med valutakode, ikke «kr», så valutaer aldri blandes.
  const amount = (value) => formatKr(value).replace(/ kr$/, "");
  const bundle = !perUnit && min > 1;
  const headline = bundle
    ? `${min} for ${amount(bundlePrice(obs))}${code}`
    : `${amount(obs?.price)}${code}${suffix}`;
  // Omregningen gjelder samme beløp som overskriften: hele flerkjøpet når
  // kortet viser en total, ellers prisen for én pakke. Bare dokumentert SEK
  // går gjennom SEK → NOK, og vakten vurderes på samme kontrolltidspunkt.
  const guard = currency === "SEK" ? rateGuard(rate, now) : null;
  const nok = guard
    ? convertSekToNok(bundle ? bundlePrice(obs) : obs?.price, guard, now)
    : null;
  const status = freshnessStatus(obs, now);
  // Derive a unit price only for a documented fixed sale package.
  // No guess for loose weight, uncertain quantities or multi-buy groups.
  const qty = toBaseUnit(product?.quantity, product?.unit);
  const packageValue = perPackagePrice(obs);
  const unitPriceLine = currency === "SEK" &&
    obs?.price_basis === "package" && min === 1 &&
    !product?.sold_by_weight && !product?.package_uncertain && !product?.is_variant_group &&
    !product?.is_demo && !product?.is_sample &&
    qty && ["kg", "l"].includes(qty.unit) && packageValue != null
      ? `${amount(packageValue / qty.qty)} SEK/${qty.unit}`
      : null;
  return {
    unitPriceLine,
    title: product?.name || "Ukjent vare",
    packageLabel: packageText(product) || null,
    storeLabel: obs?.store_name || null,
    expiry: offerExpiry(obs, now),
    // Vilkårene kommer fra den felles hjelperen. Beløpet skrives med én
    // valuta – «60,00 SEK», ikke «60,00 kr SEK».
    conditions: offerConditions(obs).map((text) =>
      text
        .replace(/ kr( [A-Z]{3})?\b/g, currency ? "$1" : "")
        .replace(/\s+$/, ""),
    ),
    priceHeadline: headline,
    pricePerPackage: bundle
      ? `${amount(perPackagePrice(obs))}${code} per pakke`
      : null,
    nokLine:
      nok == null ? null : `≈ ${amount(nok)} NOK${bundle ? "" : suffix}`,
    // En NOK-verdi finnes bare for SEK. Andre valutaer vises i egen valuta
    // med merknad, og manglende valuta merkes som uoppgitt.
    rateNote:
      currency == null
        ? "Valuta er ikke oppgitt – ikke omregnet"
        : currency === "SEK"
          ? guard.key === "guided"
            ? RATE_GUIDED_LABEL
            : null
          : currency === "NOK"
            ? null
            : `Vises i ${currency} – ikke omregnet til NOK`,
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
  expandAll = false,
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
  const capPerStore = expandAll
    ? Number.POSITIVE_INFINITY
    : selected
      ? OFFERS_MAX
      : OFFERS_PER_STORE;
  const perStore = {};
  const items = [];
  for (const obs of pool) {
    if (!expandAll && items.length >= OFFERS_MAX) break;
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
    // Flere gyldige tilbud finnes enn det som vises i utvalget.
    hasMore: pool.length > items.length,
    expanded: expandAll,
  };
}
// Dedicated offers page: the same eligibility and terms as the home page,
// with store filtering based only on active offers in the selected area.
// Keep the entire valid set accessible via "Se alle", without duplicating reads.
export const AREA_OFFER_PAGE_SIZE = 6;
export function selectAreaOffers({observations=[],productsById={},areaId,storeId=null,rate=null,now=new Date(),expanded=false}={}) {
  const area=selectOffers({observations:offersForArea(observations,areaId),productsById,rate,now,expandAll:true});
  const stores=offerStoreOptions(area.items.map(row=>row.obs));
  const selected=stores.find(store=>store.id===storeId)||null;
  const pool=selected?area.items.filter(row=>row.obs.store_id===selected.id):area.items;
  let items=pool;
  if(!expanded && pool.length>AREA_OFFER_PAGE_SIZE){
    if(areaId===ALL_OFFER_AREAS&&!selected){
      // First pass: show a spread of stores. Then fill spare slots using
      // the original order; no active offer is lost from the full list.
      const counts=new Map();
      items=pool.filter(row=>{
        const key=row.obs.store_id||"ukjent";
        const count=counts.get(key)||0;
        counts.set(key,count+1);
        return count<OFFERS_PER_STORE;
      }).slice(0,AREA_OFFER_PAGE_SIZE);
      if(items.length<AREA_OFFER_PAGE_SIZE){
        const shown=new Set(items.map(row=>row.obs.id));
        items=[...items,...pool.filter(row=>!shown.has(row.obs.id)).slice(0,AREA_OFFER_PAGE_SIZE-items.length)];
      }
    }else items=pool.slice(0,AREA_OFFER_PAGE_SIZE);
  }
  return {items,stores,total:pool.length,selectedStoreId:selected?.id||null,selectedStoreLabel:selected?.label||null,hasMore:pool.length>items.length};
}
