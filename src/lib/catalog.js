import {
  priceInfo,
  comparePair,
  perPackagePrice,
  bundlePrice,
  seToNok,
  unitPriceText,
  formatKr,
  packageText,
  fmtDate,
  offerConditions,
} from "./pricing";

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
      unitText: unitPriceText(display),
      storeText: display
        ? `${display.store_name || "Ukjent butikk"}${display.channel === "online" || ["meny", "oda"].includes(display.source) ? " · nettpris" : display.source === "primat" && !display.location_verified ? " · svensk kjedepris, sted ikke verifisert" : ""}`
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
      conditions: offerConditions(display),
      saving:
        (comparison.status === "ok" || comparison.status === "guided") &&
        comparison.savingKr > 0
          ? { kr: comparison.savingKr, pct: comparison.savingPct }
          : null,
      savingBasis: comparison.basisLabel,
      approx: !!comparison.approx,
      guided: comparison.status === "guided",
      status: comparison.status,
      demo: !!display?.is_demo,
    };
  });
}