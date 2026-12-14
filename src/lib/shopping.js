import { isCustomShoppingItem } from "./customShoppingItem.js";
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
import { rankProductCounterparts } from "./productCounterparts.js";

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

// Årsakene kommer fra sammenligningen selv: en gammel valutakurs skal aldri
// omtales som en gammel pris. Én setning for handlelisten, også når årsakene
// er blandet mellom varene.
const GUIDED_CAUSE_TEXT = {
  price: (n) => `${n} med veiledende priser (kontrollert 8–30 dager siden)`,
  rate: (n) => `${n} med veiledende valutakurs (8–30 dager gammel)`,
  both: (n) => `${n} med både veiledende priser og valutakurs`,
};

export function guidedSummary(guidedRows, totalRows) {
  const rows = guidedRows || [];
  const counts = { price: 0, rate: 0, both: 0 };
  for (const row of rows) {
    const causes = row?.cmp?.cause || [];
    const price = causes.includes("price");
    const rate = causes.includes("rate");
    if (price && rate) counts.both += 1;
    else if (rate) counts.rate += 1;
    else counts.price += 1;
  }
  const parts = ["price", "rate", "both"]
    .filter((key) => counts[key])
    .map((key) => GUIDED_CAUSE_TEXT[key](counts[key]));
  if (!parts.length) return null;
  return `${rows.length} av ${totalRows} varer inngår ikke i totalsummen: ${parts.join(", ")}.`;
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
    if (isCustomShoppingItem(item)) return {
      item, custom: true, cmp: { status: "missing" }, mode: "packages",
      noCost: null, seCost: null, noReferenceCost: null, seReferenceCost: null,
      personal: false,
    };
    const product = productsById[item.product_id];
     const personal =
      product?.country === "SE" &&
      !product.is_variant_group &&
      product.quantity > 0 &&
      Number(item.personal_no_price) > 0;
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
    const entry = matchByProduct[item.product_id];
    const matches = Array.isArray(entry) ? entry : entry ? [entry] : [];
    const oppositeIds = [...new Set(matches.map((m) =>
      m.no_product_id === item.product_id ? m.se_product_id : m.no_product_id
    ))];
    // The grouped input already identifies each product; ignore conflicting IDs.
    const observationsFor = (id) => (obsByProduct[id] || [])
      .filter((row) => row.product_id == null || row.product_id === id)
      .map((row) => row.product_id == null ? { ...row, product_id: id } : row);
    const selected = rankProductCounterparts({
      product,
      obs: observationsFor(item.product_id),
      others: oppositeIds.map((id) => productsById[id]).filter(Boolean),
      otherObs: oppositeIds.flatMap(observationsFor),
      matches,
      rate,
      packages: packagesFor(product) ?? 1,
      desiredAmount: selectedAmount,
    })[0];
    const paired = selected?.other || null;
    let noProduct = product?.country === "NO" ? product : paired;
    const seProduct = product?.country === "SE" ? product : paired;
    if (personal)
      noProduct = { ...product, id: `personal-no:${item.id}`, country: "NO" };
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
          personalObservations || observationsFor(noProduct.id),
          "NO",
          { packages: noPackages ?? 1, rate },
        )
      : null;
    const seInfo = seProduct
      ? priceInfo(observationsFor(seProduct.id), "SE", {
          packages: sePackages ?? 1,
          rate,
        })
      : null;
    const cmp = comparePair(noInfo, seInfo, {
      noSize: noProduct
        ? { qty: noProduct.quantity, unit: noProduct.unit }
        : null,
      seSize: seProduct
        ? { qty: seProduct.quantity, unit: seProduct.unit }
        : null,
      noUncertain: !!(noProduct?.package_uncertain || noProduct?.is_variant_group),
      seUncertain: !!(seProduct?.package_uncertain || seProduct?.is_variant_group),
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
      noUncertain: !!(noProduct?.package_uncertain || noProduct?.is_variant_group),
      seUncertain: !!(seProduct?.package_uncertain || seProduct?.is_variant_group),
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