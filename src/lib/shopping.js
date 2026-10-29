import {
  priceInfo,
  comparePair,
  toBaseUnit,
  packagesNeeded,
  formatAmount,
  offerAlternative,
  pairUnitPrices,
  unitDiffLine,
} from "./pricing.js";

const roundMoney = (value) => Math.round(value * 100) / 100;
const roundAmount = (value) => Math.round(value * 1000) / 1000;

// Én summeringsregel for forsiden og handlelisten. Begge sider av hver vare
// regnes for brukerens VALGTE mengde (noReferenceCost/seReferenceCost), aldri
// for norske hele pakker. Pakkeavrunding er et utlegg, ikke en besparelse.
export function savingTotals(rows) {
  const comparable = (rows || []).filter(
    (row) =>
      row.cmp?.status === "ok" &&
      row.noReferenceCost != null &&
      row.seReferenceCost != null,
  );
  const noTotal = comparable.reduce(
    (sum, row) => sum + row.noReferenceCost,
    0,
  );
  const seTotal = comparable.reduce(
    (sum, row) => sum + row.seReferenceCost,
    0,
  );
  const saving = comparable.length ? roundMoney(noTotal - seTotal) : null;
  return {
    count: comparable.length,
    noTotal: roundMoney(noTotal),
    seTotal: roundMoney(seTotal),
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

// Overskytende mengde fra avrunding til hele pakker forklares på den siden som
// avrundes – den er mer innhold, ikke en besparelse.
function roundedExtraNote(amount, selected, label) {
  if (!amount || !selected || amount.unit !== selected.unit) return null;
  const extra = roundAmount(amount.qty - selected.qty);
  if (!(extra > 1e-6)) return null;
  return `${label}: ${formatAmount(amount)} dekker ${formatAmount(selected)} · ${formatAmount({ qty: extra, unit: amount.unit })} ekstra.`;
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
    // Brukerens valgte mengde: enten den eksplisitt ønskede mengden, eller
    // innholdet i de pakkene som er valgt på varens egen side.
    const selectedAmount =
      mode === "amount"
        ? toBaseUnit(item.desired_quantity, item.desired_unit)
        : toBaseUnit((item.quantity || 1) * product?.quantity, product?.unit);
    const packagesFor = (p) =>
      !p
        ? null
        : p.id === item.product_id && mode === "packages"
          ? item.quantity
          : packagesNeeded(selectedAmount, p);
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
    // Faktisk utlegg for hele pakker. Svensk prisoverslag skal fortsatt gjelde
    // de pakkene du faktisk må kjøpe.
    const noCost =
      noInfo?.nok != null && noPackages != null
        ? noInfo.nok * noPackages
        : null;
    const seCost =
      seInfo?.nok != null && sePackages != null
        ? seInfo.nok * sePackages
        : null;
    const noBase = noProduct
      ? toBaseUnit(noProduct.quantity, noProduct.unit)
      : null;
    const seBase = seProduct
      ? toBaseUnit(seProduct.quantity, seProduct.unit)
      : null;
    const noAmount =
      noBase && noPackages != null
        ? { qty: noBase.qty * noPackages, unit: noBase.unit }
        : null;
    const seAmount =
      seBase && sePackages != null
        ? { qty: seBase.qty * sePackages, unit: seBase.unit }
        : null;
    // Enhetsprisene i NOK (per kg/l/stk) er de dokumenterte prisene i
    // pricing.js. Begge referansebeløpene regnes for brukerens valgte mengde,
    // slik at norsk avrunding til hele pakker aldri endrer mengdegrunnlaget.
    // Ulike enheter (kr/kg mot kr/l) gir ingen sammenligning.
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
    const comparedUnit =
      selectedAmount != null && selectedAmount.unit === unitPrices.unit
        ? unitPrices.unit
        : null;
    const noReferenceCost =
      comparedUnit != null
        ? roundMoney(unitPrices.no * selectedAmount.qty)
        : null;
    const seReferenceCost =
      comparedUnit != null
        ? roundMoney(unitPrices.se * selectedAmount.qty)
        : null;
    const savingSame =
      noReferenceCost != null && seReferenceCost != null
        ? roundMoney(noReferenceCost - seReferenceCost)
        : null;
    const savingPct =
      savingSame != null && noReferenceCost > 0
        ? Math.round((savingSame / noReferenceCost) * 100)
        : null;
    // Overskytende mengde fra avrunding forklares på den siden som avrundes.
    const noExtraNote = roundedExtraNote(
      noAmount,
      selectedAmount,
      "Norske hele pakker",
    );
    const extraNote = roundedExtraNote(
      seAmount,
      selectedAmount,
      "Svenske hele pakker",
    );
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
      sameAmount: noReferenceCost != null && seReferenceCost != null,
      selectedAmount,
      noAmount,
      seAmount,
      noReferenceCost,
      seReferenceCost,
      savingSame,
      savingPct,
      noExtraNote,
      extraNote,
      unitPrices,
      // Billigere tilbud per side vises som alternativ, aldri som grunnlag.
      noOfferAlt: offerAlternative(noInfo),
      seOfferAlt: offerAlternative(seInfo),
      unitDiff: unitDiffLine(cmp),
      mode,
      personal,
    };
  });
}