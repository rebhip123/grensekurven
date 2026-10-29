import {
  priceInfo,
  comparePair,
  perPackagePrice,
  bundlePrice,
  seToNok,
  unitPriceText,
  sideUnitPrice,
  formatUnitPrice,
  unitDiffLine,
  formatKr,
  packageText,
  fmtDate,
  offerAlternative,
  offerConditions,
} from "./pricing.js";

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

// En norsk nettbutikk (MENY, Oda) er en nettpris, aldri en svensk kjedepris –
// uansett verifiseringsflagg.
function isOnline(store) {
  return (
    store.channel === "online" || ["meny", "oda"].includes(store.source)
  );
}

// Land- og kildeetikett for én pris (rad i listen).
function storeLabel(obs) {
  if (isOnline(obs)) return " · nettpris";
  if (
    obs.source === "primat" &&
    obs.store_country === "SE" &&
    !obs.location_verified
  )
    return " · svensk kjedepris, sted ikke verifisert";
  return "";
}

// Etikett for valgene i butikkfilteret. Samme regel som radene, men med landet
// skrevet ut, slik at en norsk nettbutikk ikke fremstår som svensk kjedepris.
export function storeOptionLabel(store) {
  if (!store) return "";
  const name = store.name || "Ukjent butikk";
  const country = store.store_country || store.country;
  if (isOnline(store))
    return `${name} · ${country === "NO" ? "norsk nettpris" : "nettpris"}`;
  if (
    store.source === "primat" &&
    country === "SE" &&
    !store.location_verified
  )
    return `${name} · svensk kjedepris, sted ikke verifisert`;
  return name;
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
      rate: data.rate?.rate,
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
          rate: data.rate?.rate,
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
      product.country === "SE" ? seToNok(displayPrice, data.rate?.rate) : null;
    const amount = formatKr(displayPrice).replace(/ kr$/, "");
    return {
      product,
      flag: product.country === "SE" ? "🇸🇪" : "🇳🇴",
      display,
      subtitle: [product.brand, packageText(product)]
        .filter(Boolean)
        .join(" · "),
      priceText: display
        ? `${multiple ? `${display.min_packages} for ` : ""}${amount} ${display.currency || (product.country === "SE" ? "SEK" : "NOK")}${product.sold_by_weight ? "/kg" : ""}`
        : "Pris mangler",
      priceSub:
        nok != null
          ? `≈ ${formatKr(nok).replace(/ kr$/, "")} NOK${multiple ? " totalt" : ""}`
          : null,
      // Dokumentert enhetspris vises bare når pakningen er entydig.
      unitText:
        display && !product.package_uncertain ? unitPriceText(display) : null,
      storeText: display
        ? `${display.store_name || "Ukjent butikk"}${storeLabel(display)}`
        : null,
      dateText: display?.valid_until
        ? `Til og med ${fmtDate(display.valid_until)}`
        : display?.confirmed_at
          ? `Kontrollert ${fmtDate(display.confirmed_at)}`
          : "Kontrolldato ukjent",
      // Norsk referansepris og svensk pris vist samlet ved godkjent varepar
      pairText:
        other && otherInfo?.preview
          ? (() => {
              const p = otherInfo.preview;
              const mult = Number(p.min_packages) > 1;
              const amt = formatKr(
                mult ? bundlePrice(p) : perPackagePrice(p),
              ).replace(/ kr$/, "");
              return `${other.country === "NO" ? "🇳🇴" : "🇸🇪"} ${mult ? `${p.min_packages} for ` : ""}${amt} ${p.currency || (other.country === "NO" ? "NOK" : "SEK")}${other.sold_by_weight ? "/kg" : ""}`;
            })()
          : null,
      // Referanseetiketten følger referansens eget land, ikke varens.
      pairLabel:
        other && otherInfo?.preview
          ? other.country === "NO"
            ? "Norsk referanse"
            : "Svensk referanse"
          : null,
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
      unitPairText:
        noUnit && seUnit && noUnit.unit === seUnit.unit
          ? `${formatUnitPrice(noUnit.value, noUnit.unit)} · ${formatUnitPrice(seUnit.value, seUnit.unit, { approximate: true })}`
          : null,
      approx: !!comparison.approx,
      guided: comparison.status === "guided",
      status: comparison.status,
      demo: !!display?.is_demo,
    };
  });
}