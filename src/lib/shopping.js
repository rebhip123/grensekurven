import {
  priceInfo,
  comparePair,
  toBaseUnit,
  packagesNeeded,
} from "./pricing.js";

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
      mode,
      personal,
    };
  });
}