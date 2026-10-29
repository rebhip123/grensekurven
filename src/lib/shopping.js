import {
  priceInfo,
  comparePair,
  toBaseUnit,
  packagesNeeded,
  formatAmount,
  pairUnitPrices,
  unitDiffLine,
} from "./pricing.js";

const roundMoney = (value) => Math.round(value * 100) / 100;

// Én summeringsregel for forsiden og handlelisten. Begge sider av hver vare
// regnes for SAMME mengde (seEquivalentCost), slik at avrunding til hele pakker
// aldri blir en falsk besparelse.
export function savingTotals(rows) {
  const comparable = (rows || []).filter(
    (row) =>
      row.cmp?.status === "ok" &&
      row.noCost != null &&
      row.seEquivalentCost != null,
  );
  const noTotal = comparable.reduce((sum, row) => sum + row.noCost, 0);
  const seTotal = comparable.reduce(
    (sum, row) => sum + row.seEquivalentCost,
    0,
  );
  const saving = comparable.length ? roundMoney(noTotal - seTotal) : null;
  return {
    count: comparable.length,
    noTotal,
    seTotal,
    saving,
    savingPct:
      saving != null && noTotal > 0
        ? Math.round((saving / noTotal) * 100)
        : null,
  };
}

// Svensk prisoverslag og dekning regnes over nøyaktig de varene som faktisk
// inngår i det svenske beløpet (pris finnes og er ikke eksempeldata).
export function swedishEstimate(rows) {
  const priced = (rows || []).filter(
    (row) => row.seCost != null && !row.seInfo?.demo,
  );
  return {
    estimate: priced.length
      ? priced.reduce((total, row) => total + row.seCost, 0)
      : null,
    coverage: priced.length,
    total: (rows || []).length,
  };
}

export function buildShoppingRows(
  items,
  productsById,
  obsByProduct,
  matchByProduct,
  rate,
) {
  return items.map((item) => {
    const product = productsById[item.product_id];
    const match = matchByProduct[item.product_id];
    const paired =
      match?.status === "approved"
        ? productsById[
            match.no_product_id === item.product_id
              ? match.se_product_id
              : match.no_product_id
          ]
        : null;
    let noProduct = product?.country === "NO" ? product : paired;
    const seProduct = product?.country === "SE" ? product : paired;
    const personal =
      product?.country === "SE" &&
      !product.is_variant_group &&
      product.quantity > 0 &&
      Number(item.personal_no_price) > 0;
    if (personal)
      noProduct = { ...product, id: `personal-no:${item.id}`, country: "NO" };
    const mode =
      item.desired_quantity != null && item.desired_unit
        ? "amount"
        : "packages";
    const desiredBase =
      mode === "amount"
        ? toBaseUnit(item.desired_quantity, item.desired_unit)
        : toBaseUnit((item.quantity || 1) * product?.quantity, product?.unit);
    const packagesFor = (p) =>
      !p
        ? null
        : p.id === item.product_id && mode === "packages"
          ? item.quantity
          : packagesNeeded(desiredBase, p);
    const noPackages = packagesFor(noProduct),
      sePackages = packagesFor(seProduct);
    const personalObservations = personal
      ? [
          {
            source: "personal",
            price: Number(item.personal_no_price),
            price_basis: product.sold_by_weight ? "unit" : "package",
            store_country: "NO",
            store_name: "Din norske referansepris",
            store_id: `personal:${item.id}`,
            currency: "NOK",
            price_type: "regular",
            is_current: true,
            confirmed_at: item.personal_no_price_recorded_at,
          },
        ]
      : null;
    const noInfo = noProduct
      ? priceInfo(
          personalObservations || obsByProduct[noProduct.id] || [],
          "NO",
          { packages: noPackages ?? 1, rate: rate?.rate },
        )
      : null;
    const seInfo = seProduct
      ? priceInfo(obsByProduct[seProduct.id] || [], "SE", {
          packages: sePackages ?? 1,
          rate: rate?.rate,
        })
      : null;
    const cmp = comparePair(noInfo, seInfo, {
      noSize: noProduct
        ? { qty: noProduct.quantity, unit: noProduct.unit }
        : null,
      seSize: seProduct
        ? { qty: seProduct.quantity, unit: seProduct.unit }
        : null,
      noUncertain: !!noProduct?.package_uncertain,
      seUncertain: !!seProduct?.package_uncertain,
    });
    const noCost =
      noInfo?.nok != null && noPackages != null
        ? noInfo.nok * noPackages
        : null;
    const seCost =
      seInfo?.nok != null && sePackages != null
        ? seInfo.nok * sePackages
        : null;
    // Prisoverslaget over er det du faktisk betaler for hele pakker. Besparelsen
    // må derimot gjelde SAMME mengde på begge sider, ellers blir avrunding til
    // hele pakker en falsk gevinst (800 g mot 500 g er ikke en besparelse).
    const noBase = noProduct
      ? toBaseUnit(noProduct.quantity, noProduct.unit)
      : null;
    const seBase = seProduct
      ? toBaseUnit(seProduct.quantity, seProduct.unit)
      : null;
    const sameUnit = !!noBase && !!seBase && noBase.unit === seBase.unit;
    const noAmount =
      noBase && noPackages != null
        ? { qty: noBase.qty * noPackages, unit: noBase.unit }
        : null;
    const seAmount =
      seBase && sePackages != null
        ? { qty: seBase.qty * sePackages, unit: seBase.unit }
        : null;
    // Svensk pris for nøyaktig den mengden som kjøpes i Norge.
    const seEquivalentCost =
      sameUnit && seInfo?.nok != null && noAmount
        ? roundMoney((seInfo.nok / seBase.qty) * noAmount.qty)
        : null;
    const savingSame =
      noCost != null && seEquivalentCost != null
        ? roundMoney(noCost - seEquivalentCost)
        : null;
    const savingPct =
      savingSame != null && noCost > 0
        ? Math.round((savingSame / noCost) * 100)
        : null;
    const seExtra =
      sameUnit && seAmount && noAmount
        ? roundMoney((seAmount.qty - noAmount.qty) * 1000) / 1000
        : null;
    // Mer innhold i svenske hele pakker skal forklares, ikke skjules i tallet.
    const extraNote =
      seExtra > 1e-6
        ? `Svenske hele pakker: ${formatAmount(seAmount)} dekker ${formatAmount(noAmount)} · ${formatAmount({ qty: seExtra, unit: seAmount.unit })} ekstra.`
        : null;
    // Enhetsprisene i NOK: samme regel som forsiden, søket og produktsiden.
    const unitPrices = pairUnitPrices(noInfo, seInfo, {
      noSize: noProduct
        ? { qty: noProduct.quantity, unit: noProduct.unit }
        : null,
      seSize: seProduct
        ? { qty: seProduct.quantity, unit: seProduct.unit }
        : null,
      noUncertain: !!noProduct?.package_uncertain,
      seUncertain: !!seProduct?.package_uncertain,
    });
    return {
      item,
      product,
      noProduct,
      seProduct,
      noPackages,
      sePackages,
      noInfo,
      seInfo,
      cmp,
      noCost,
      seCost,
      sameAmount: noAmount && seEquivalentCost != null,
      noAmount,
      seAmount,
      seEquivalentCost,
      savingSame,
      savingPct,
      extraNote,
      unitPrices,
      unitDiff: unitDiffLine(cmp),
      mode,
      personal,
    };
  });
}