import {
  priceInfo,
  comparePair,
  perPackagePrice,
  bundlePrice,
  seToNok,
  unitPriceText,
  sideUnitPrice,
  unitDiffLine,
  formatKr,
  packageText,
  fmtDate,
  offerAlternative,
  offerConditions,
  PRICE_TYPE_LABELS,
} from "./pricing.js";
import {
  amountUnitSuffix,
  differences,
  formatAmount,
  resolveRelation,
  withoutBrandDifference,
} from "./comparisonPreview.js";
import { pairAssessment } from "./pairAssessments.js";
import { isOnlinePrice, priceNoticeFor, priceSourceLine } from "./priceLabels.js";

// Slår sammen sidene som er lastet inn (første side + «Vis flere»), slik at
// posisjon, filtre og alle innlastede varer kan gjenopprettes ved retur.
export function mergeCatalogPages(pages) {
  const valid = (pages || []).filter(Boolean);
  if (!valid.length) return null;
  const first = valid[0];
  const last = valid[valid.length - 1];
  const unique = (rows) => [
    ...new Map((rows || []).map((row) => [row.id, row])).values(),
  ];
  return {
    ...first,
    items: unique(valid.flatMap((page) => page.items || [])),
    observations: unique(valid.flatMap((page) => page.observations || [])),
    matches: unique(valid.flatMap((page) => page.matches || [])),
    related_products: unique(
      valid.flatMap((page) => page.related_products || []),
    ),
    related_observations: unique(
      valid.flatMap((page) => page.related_observations || []),
    ),
    total: first.total,
    has_more: !!last.has_more,
    truncated: valid.some((page) => page.truncated),
  };
}

// Pristypen, når den sier noe ut over vanlig pris. Sluttdatoen står i
// datolinjen, så den gjentas ikke her.
function priceTypeLine(obs) {
  if (!obs || !obs.price_type || obs.price_type === "regular") return null;
  return PRICE_TYPE_LABELS[obs.price_type] || null;
}

// Én side av et godkjent varepar, slik kortet viser den: enhetspris i NOK,
// pakkepris, svensk originalpris og kildelinje.
function pairSide(product, info, unit, rate) {
  if (!product) return null;
  const obs = info?.obs || info?.preview || null;
  if (!obs)
    return {
      product,
      available: false,
      name: product.name,
      brand: product.brand || null,
      packageLabel: packageText(product) || "Pakning ikke dokumentert",
      sourceLine: "Ingen pris registrert",
    };
  const multiple = Number(obs.min_packages) > 1;
  const currency = obs.currency || (product.country === "SE" ? "SEK" : "NOK");
  const converted = currency === "SEK" && info?.nok != null;
  const perUnit = /^\s*\//.test(amountUnitSuffix(obs, product));
  const hasNok = info?.nok != null;
  return {
    product,
    available: true,
    name: product.name,
    brand: product.brand || "Ukjent merke",
    packageLabel: packageText(product) || "Pakning ikke dokumentert",
    unitValue: unit?.value ?? null,
    unit: unit?.unit ?? null,
    approximated: converted,
    // Et beregningsgrunnlag vises i NOK. En medlemspris eller annen reserve
    // beholdes i sin egen valuta uten å gjøres til sammenligningsgrunnlag.
    // Enhetsbeløpet gjentas bare når det ikke allerede er vist over.
    amountText:
      perUnit && unit?.value != null
        ? null
        : hasNok
          ? `${converted ? "ca. " : ""}${formatKr(info.nok)}`
          : formatAmount(perPackagePrice(obs), currency),
    amountSuffix: amountUnitSuffix(obs, product),
    original:
      currency === "SEK" && (hasNok || multiple)
        ? `${multiple ? `${obs.min_packages} for ` : ""}${formatKr(
            multiple ? bundlePrice(obs) : perPackagePrice(obs),
          ).replace(/ kr$/, "")} SEK`
        : null,
    sourceLine: priceSourceLine(obs, product.country),
    dateLine: obs.valid_until
      ? `Til og med ${fmtDate(obs.valid_until)}`
      : obs.confirmed_at
        ? `Kontrollert ${fmtDate(obs.confirmed_at)}`
        : "Kontrolldato ukjent",
    priceTypeLine: priceTypeLine(obs),
    priceNotice: priceNoticeFor(obs, product.country, rate),
    conditions: offerConditions(obs),
  };
}

// Etikett for valgene i butikkfilteret. Samme regel som radene, men med landet
// skrevet ut, slik at en norsk nettbutikk ikke fremstår som svensk kjedepris.
export function storeOptionLabel(store) {
  if (!store) return "";
  const name = store.name || "Ukjent butikk";
  const country = store.store_country || store.country;
  if (isOnlinePrice(store))
    return `${name} · ${country === "NO" ? "norsk nettpris" : "nettpris"}`;
  if (
    store.source === "primat" &&
    country === "SE" &&
    !store.location_verified
  )
    return `${name} · svensk kjedepris, sted ikke verifisert`;
  return name;
}

// Package metadata may have been corrected after a price was recorded.
// Recalculate for explicitly documented price bases; never turn a legacy
// unknown price basis into a package price or divide a per-kg price twice.
export function catalogueUnitPriceText(obs, product) {
  if (!obs || !product || product.package_uncertain || product.is_variant_group) return null;
  if (!["package", "bundle", "unit"].includes(obs.price_basis)) return unitPriceText(obs);
  if (product.sold_by_weight && obs.price_basis !== "unit") return null;
  const unit = sideUnitPrice(
    perPackagePrice(obs),
    obs,
    { qty: product.quantity, unit: product.unit },
  );
  if (!unit) return null;
  return unitPriceText({
    unit_price: unit.value,
    unit_price_unit: unit.unit,
    currency: obs.currency || (product.country === "SE" ? "SEK" : "NOK"),
  });
}

export function buildCatalogRows(data) {
  const observations = [
    ...(data.observations || []),
    ...(data.related_observations || []),
  ];
  const products = new Map(
    [...(data.items || []), ...(data.related_products || [])].map((product) => [
      product.id,
      product,
    ]),
  );
  const grouped = {};
  for (const obs of observations) (grouped[obs.product_id] ||= []).push(obs);
  return (data.items || []).map((product) => {
    const own = priceInfo(grouped[product.id] || [], product.country, {
      rate: data.rate,
    });
    const display = own.preview;
    const match = (data.matches || []).find(
      (m) =>
        m.status === "approved" &&
        [m.no_product_id, m.se_product_id].includes(product.id),
    );
    const other = match
      ? products.get(
          product.country === "SE" ? match.no_product_id : match.se_product_id,
        )
      : null;
    const otherInfo = other
      ? priceInfo(grouped[other.id] || [], other.country, {
          rate: data.rate,
        })
      : null;
    const noProduct = product.country === "NO" ? product : other;
    const seProduct = product.country === "SE" ? product : other;
    const comparison = other
      ? comparePair(
          product.country === "NO" ? own : otherInfo,
          product.country === "SE" ? own : otherInfo,
          {
            noSize: { qty: noProduct?.quantity, unit: noProduct?.unit },
            seSize: { qty: seProduct?.quantity, unit: seProduct?.unit },
            noUncertain: !!noProduct?.package_uncertain,
            seUncertain: !!seProduct?.package_uncertain,
          },
        )
      : { status: "missing" };
    // Enhetsprisene i NOK for begge sider av vareparet.
    const infoFor = (country) =>
      (product.country === country ? own : otherInfo) || null;
    const noUnitInfo = infoFor("NO");
    const seUnitInfo = infoFor("SE");
    const noUnit = sideUnitPrice(
      noUnitInfo?.nok,
      noUnitInfo?.obs,
      { qty: noProduct?.quantity, unit: noProduct?.unit },
      !!noProduct?.package_uncertain,
    );
    const seUnit = sideUnitPrice(
      seUnitInfo?.nok,
      seUnitInfo?.obs,
      { qty: seProduct?.quantity, unit: seProduct?.unit },
      !!seProduct?.package_uncertain,
    );
    const multiple = Number(display?.min_packages) > 1;
    const displayPrice = multiple
      ? bundlePrice(display)
      : perPackagePrice(display);
    const nok =
      product.country === "SE" ? seToNok(displayPrice, data.rate) : null;
    const amount = formatKr(displayPrice).replace(/ kr$/, "");
    const country = product.country === "NO" ? "NO" : "SE";
    const relation = other
      ? resolveRelation(pairAssessment(match.id), noProduct, seProduct)
      : null;
    // Samme variantforskjeller som forsiden viser, uten merkelinjen som
    // allerede står som eget felt på hver side.
    const variantText = other
      ? withoutBrandDifference(differences(noProduct, seProduct)).join(" · ")
      : "";
    return {
      product,
      display,
      country,
      subtitle: [product.brand, packageText(product)]
        .filter(Boolean)
        .join(" · "),
      priceText: display
        ? `${multiple ? `${display.min_packages} for ` : ""}${amount} ${display.currency || (country === "SE" ? "SEK" : "NOK")}`
        : "Pris mangler",
      // Rettet etikett: beløpets enhet følger prisobservasjonens prisgrunnlag,
      // ikke bare vareflagget (kg/l/pakke).
      // priceText er hele flerkjøpets pris, ikke den normaliserte pakkeprisen.
      amountSuffix: display
        ? multiple
          ? " totalt"
          : amountUnitSuffix(display, product)
        : "",
      priceSub:
        nok != null
          ? `ca. ${formatKr(nok).replace(/ kr$/, "")} NOK${multiple ? " totalt" : ""}`
          : null,
      // Dokumentert enhetspris vises bare når pakningen er entydig.
      unitText:
        catalogueUnitPriceText(display, product),
      // Norsk referansepris uten butikknavn; svensk butikk/kjede navngis.
      sourceLine: display
        ? priceSourceLine(display, country)
        : "Ingen pris registrert",
      dateText: display?.valid_until
        ? `Til og med ${fmtDate(display.valid_until)}`
        : display?.confirmed_at
          ? `Kontrollert ${fmtDate(display.confirmed_at)}`
          : "Kontrolldato ukjent",
      priceTypeLine: priceTypeLine(display),
      priceNotice: priceNoticeFor(display, country, data.rate),
      conditions: offerConditions(display),
      // Et billigere tilbud vises som alternativ – aldri som grunnlaget.
      offerText: offerAlternative(own),
      saving:
        (comparison.status === "ok" || comparison.status === "guided") &&
        comparison.savingKr > 0
          ? { kr: comparison.savingKr, pct: comparison.savingPct }
          : null,
      savingBasis: comparison.basisLabel,
      // Samme visningsregel som forsiden og handlelisten: forskjell per enhet,
      // alltid merket med sammenligningens status (veiledende/eksempeldata).
      savingText: unitDiffLine(comparison),
      approx: !!comparison.approx,
      guided: comparison.status === "guided",
      status: comparison.status,
      demo: !!display?.is_demo,
      // Svenske varer uten norsk motpart vises fortsatt – med tydelig manglende
      // sammenligningspris, aldri en gjettet besparelse.
      missingNote: other
        ? null
        : country === "SE"
          ? "Norsk sammenligningspris mangler"
          : "Svensk sammenligningspris mangler",
      // Godkjent varepar: Norge og Sverige side ved side, med én fremhevet
      // prisforskjell. Teksten kommer fra den felles enhetsforskjellen.
      pair: other
        ? {
            kind: relation.kind,
            relationLabel: relation.label,
            unit:
              noUnit && seUnit && noUnit.unit === seUnit.unit
                ? noUnit.unit
                : null,
            variantText,
            diffText: unitDiffLine(comparison),
            basis: comparison.basisLabel,
            tone:
              comparison.status === "ok"
                ? "confirmed"
                : comparison.status === "guided" ||
                    comparison.status === "demo"
                  ? "guided"
                  : "none",
            note:
              comparison.status === "incompatible"
                ? "Enhetene er ikke sammenlignbare."
                : null,
            no: pairSide(noProduct, infoFor("NO"), noUnit, data.rate),
            se: pairSide(seProduct, infoFor("SE"), seUnit, data.rate),
          }
        : null,
    };
  });
}
