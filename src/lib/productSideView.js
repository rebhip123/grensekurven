import {
  DIFF_MARKS,
  PRICE_TYPE_LABELS,
  bundlePrice,
  fmtDate,
  formatKr,
  formatUnitPrice,
  freshnessStatus,
  offerAlternative,
  offerConditions,
  perPackagePrice,
  seToNok,
  sideUnitPrice,
  unitPriceText,
} from "./pricing.js";
import { amountUnitSuffix, formatAmount } from "./comparisonPreview.js";
import { priceNoticeFor, priceSourceLine } from "./priceLabels.js";
import { storageLabel } from "./productDifferences.js";

// Mengden en pris gjelder, som tekst: «per pakke», «per kg» eller «per enhet».
// Samme etikett brukes i prisfeltet, beregningsforklaringen og prislisten, slik
// at en kg-pris aldri blir omtalt som en pakkepris.
export function amountBasisLabel(obs, product) {
  return amountUnitSuffix(obs, product).trim().replace(/^\//, "per ");
}

// Et beløp som ikke er omregnet skrives alltid med valutakode, også NOK, slik
// at «kr» aldri kan leses som en annen valuta enn prisens egen.
function amountInCurrency(value, currency) {
  return currency === "NOK"
    ? `${formatKr(value).replace(/ kr$/, "")} NOK`
    : formatAmount(value, currency);
}

// Én rad i prislisten: flerkjøpets totalpris merkes «totalt», ellers prisens
// eget grunnlag (kg/l/pakke). Beløpet står alltid i prisens egen valuta.
export function priceListAmount(obs, product) {
  const multiple = Number(obs?.min_packages) > 1;
  const amount = multiple ? bundlePrice(obs) : perPackagePrice(obs);
  const currency = obs?.currency || (product?.country === "SE" ? "SEK" : "NOK");
  const suffix = multiple
    ? ` totalt for ${Number(obs.min_packages)} pakker`
    : amountUnitSuffix(obs, product);
  return `${formatKr(amount).replace(/ kr$/, "")} ${currency}${suffix}`;
}

// Produktsidens ene prisfelt, med samme priser og etiketter som Matvarer:
// dokumentert enhetspris i NOK er hovedtallet, svensk omregning er merket
// «ca.», pakkeprisen og den svenske originalprisen står under, og en
// reservepris beholder beløpet i sin egen valuta uten å bli
// sammenligningsgrunnlag.
export function sidePriceView({ label, country, info, reserve, product, rate }) {
  const swedish = country === "SE";
  const expected = swedish ? "SEK" : "NOK";
  const obs = info?.preview || reserve || null;
  if (!obs)
    return {
      label,
      available: false,
      emptyNote: swedish
        ? "Ingen gjeldende svensk pris akkurat nå."
        : "Norsk sammenligning er ikke tilgjengelig for denne varen ennå.",
    };
  const multiple = Number(obs.min_packages) > 1;
  const bundle = multiple ? bundlePrice(obs) : perPackagePrice(obs);
  const currency = obs.currency || expected;
  // Valutaen valideres før omregning: bare en svensk pris som faktisk står i SEK
  // kan regnes om.
  const foreign = Boolean(obs.currency) && obs.currency !== expected;
  const nok =
    swedish && !foreign && obs.currency === "SEK" ? seToNok(bundle, rate) : null;
  const hasNok = swedish ? nok != null : !foreign;
  // Enhetsprisen regnes fra prisvelgerens grunnlag. En reservepris har ingen
  // grunnlagspris og gir derfor ingen enhetspris.
  const unit = info?.obs
    ? sideUnitPrice(
        info.nok,
        info.obs,
        { qty: product?.quantity, unit: product?.unit },
        !!product?.package_uncertain,
      )
    : null;
  const conditions = offerConditions(obs);
  // Statusen hører til prisen selv, ikke til en eventuell beregning: en
  // eksempelpris eller en pris uten dokumentert kontroll skal merkes også når
  // varen ikke har motpart. Reglene er de samme som ellers i appen.
  const status = freshnessStatus(obs);
  const statusText =
    status.key === "demo"
      ? DIFF_MARKS.demo
      : status.key === "missing"
        ? `${status.label} – ${status.description.toLowerCase()}`
        : null;
  const amountText = hasNok
    ? swedish ? `ca. ${formatKr(nok)}` : formatKr(bundle)
    : amountInCurrency(bundle, currency);
  const amountSuffix = multiple ? " totalt" : amountUnitSuffix(obs, product);
  return {
    label,
    available: true,
    storageLabel: storageLabel(product),
    unitText: unit
      ? formatUnitPrice(unit.value, unit.unit, { approximate: swedish })
      : null,
    // Beløpet står alltid i prisens egen valuta. En omregnet svensk pris er
    // den eneste som vises i NOK, og da merket «ca.».
    amountText,
    amountSuffix,
    // The compact product overview leads with the actual Swedish checkout
    // amount. The same NOK conversion and unit comparison are still visible.
    summaryAmountText: swedish && obs.currency === "SEK" ? amountInCurrency(bundle, currency) : amountText,
    summaryAmountSuffix: multiple ? ` totalt for ${Number(obs.min_packages)} pakker` : amountSuffix,
    // Svensk originalpris beholdes ved siden av den omregnede summen – i
    // prisens faktiske valuta, aldri en fastsatt en. Samme etiketter som i
    // prislisten: «per pakke», «/kg», «/l» eller flerkjøpets totalpris med
    // antall, slik at beløpet aldri står uten mengdegrunnlag.
    original: swedish && hasNok ? priceListAmount(obs, product) : null,
    sourceLine: priceSourceLine(obs, country),
    priceTypeLine:
      obs.price_type && obs.price_type !== "regular"
        ? PRICE_TYPE_LABELS[obs.price_type] || null
        : null,
    conditions,
    statusText,
    notice: priceNoticeFor(obs, country, rate),
    dateLine: obs.valid_until
      ? `Til og med ${fmtDate(obs.valid_until)}`
      : obs.confirmed_at
        ? `Kontrollert ${fmtDate(obs.confirmed_at)}`
        : "Kontrolldato ukjent",
    demonstratedUnit: unit ? null : unitPriceText(obs),
    alternative: offerAlternative(info),
    foreignNote: foreign
      ? `Prisen står i ${obs.currency} (forventet ${expected}) – vises uten omregning og uten sammenligning.`
      : null,
    noNokNote:
      swedish && nok == null && !foreign
        ? "Ingen NOK-verdi – valutakursen kan ikke brukes."
        : null,
    basisNote: info?.obs
      ? null
      : conditions.length > 0
        ? "Prisen er betinget – vilkårene over må være oppfylt, og den inngår ikke i beregningen."
        : "Prisen kan ikke brukes i beregningen – den vises bare som opplysning.",
  };
}