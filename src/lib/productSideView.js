import {
  PRICE_TYPE_LABELS,
  bundlePrice,
  fmtDate,
  formatKr,
  formatUnitPrice,
  offerAlternative,
  offerConditions,
  perPackagePrice,
  seToNok,
  sideUnitPrice,
  unitPriceText,
} from "./pricing.js";
import { amountUnitSuffix, formatAmount } from "./comparisonPreview.js";
import { priceNoticeFor, priceSourceLine } from "./priceLabels.js";

// Mengden en pris gjelder, som tekst: «per pakke», «per kg» eller «per enhet».
// Samme etikett brukes i prisfeltet, beregningsforklaringen og prislisten, slik
// at en kg-pris aldri blir omtalt som en pakkepris.
export function amountBasisLabel(obs, product) {
  return amountUnitSuffix(obs, product).trim().replace(/^\//, "per ");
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
  return {
    label,
    available: true,
    unitText: unit
      ? formatUnitPrice(unit.value, unit.unit, { approximate: swedish })
      : null,
    amountText: swedish
      ? hasNok
        ? `ca. ${formatKr(nok)}`
        : formatAmount(bundle, currency)
      : formatKr(bundle),
    amountSuffix: multiple ? " totalt" : amountUnitSuffix(obs, product),
    // Svensk originalpris beholdes ved siden av den omregnede summen.
    original:
      swedish && (hasNok || multiple)
        ? `${multiple ? `${Number(obs.min_packages)} for ` : ""}${formatKr(
            bundle,
          ).replace(/ kr$/, "")} SEK`
        : null,
    sourceLine: priceSourceLine(obs, country),
    priceTypeLine:
      obs.price_type && obs.price_type !== "regular"
        ? PRICE_TYPE_LABELS[obs.price_type] || null
        : null,
    conditions,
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