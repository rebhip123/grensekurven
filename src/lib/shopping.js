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
  perPackagePrice,
  convertSekToNok,
  isActivePrice,
  freshnessStatus,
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

// Extended Swedish checkout estimate keeping SEK visible even when FX is missing or invalid.
// Checkout sum includes explicitly documented deposit (price_type: "deposit") while savingTotals stays goods-only.
export function swedishCheckoutEstimate(rows) {
  const list = rows || [];
  const pricedSek = list.filter(
    (row) =>
      (row.seCheckoutSek != null || row.seSekCost != null || row.seCost != null) && !row.seInfo?.demo,
  );
  const pricedNok = pricedSek.filter((row) => row.seCost != null);
  const hasAnySek = pricedSek.some((row) => row.seCheckoutSek != null || row.seSekCost != null);
  const goodsEstimateSek = hasAnySek
    ? roundMoney(
        pricedSek.reduce(
          (total, row) => total + (row.seSekCost != null ? row.seSekCost : 0),
          0,
        ),
      )
    : null;
  const depositEstimateSek = hasAnySek
    ? roundMoney(
        pricedSek.reduce(
          (total, row) => total + (row.seDepositSek != null ? row.seDepositSek : 0),
          0,
        ),
      )
    : 0;
  const estimateSek = hasAnySek
    ? roundMoney(
        pricedSek.reduce(
          (total, row) =>
            total +
            (row.seCheckoutSek != null
              ? row.seCheckoutSek
              : row.seSekCost != null
                ? row.seSekCost
                : 0),
          0,
        ),
      )
    : null;
  const fxMissing =
    pricedSek.length > 0 && pricedNok.length < pricedSek.length;
  const hasUnknownDeposit = pricedSek.some((row) =>
    Boolean(row.seHasUnknownDeposit),
  );
  const allHaveCheckoutSek =
    pricedNok.length > 0 && pricedNok.every((row) => row.seCheckoutSek != null);
  const firstRate = pricedNok[0]?.seInfo?.rate ?? null;
  const sameRate =
    allHaveCheckoutSek &&
    firstRate &&
    pricedNok.every(
      (row) =>
        row.seInfo?.rate?.value === firstRate.value &&
        row.seInfo?.rate?.date === firstRate.date,
    );
  const totalFromRate =
    sameRate && estimateSek != null ? convertSekToNok(estimateSek, firstRate) : null;
  const estimate =
    pricedNok.length > 0 && !fxMissing
      ? totalFromRate != null
        ? roundMoney(totalFromRate)
        : roundMoney(
            pricedNok.reduce(
              (total, row) =>
                total +
                (row.seCheckoutNok != null
                  ? row.seCheckoutNok
                  : row.seCheckoutSek != null && row.seInfo?.rate
                    ? (convertSekToNok(row.seCheckoutSek, row.seInfo.rate) ?? 0)
                    : row.seCost + (row.seDepositNok != null ? row.seDepositNok : 0)),
              0,
            ),
          )
      : null;
  return {
    estimate,
    estimateSek,
    goodsEstimateSek,
    depositEstimateSek,
    coverage: pricedSek.length,
    nokCoverage: pricedNok.length,
    total: list.length,
    fxMissing,
    hasUnknownDeposit,
    isProvisional:
      pricedSek.length < list.length || hasUnknownDeposit || fxMissing,
  };
}

// Only uses explicitly documented price_type: "deposit" rows from the original schema.
// Never reads deposit_amount (absent from PriceObservations.jsonc) and never treats boolean deposit_extra as 1 SEK.
function catalogDepositInfo(observations = [], matchedStoreId = null) {
  const list = observations || [];
  const hasDepositExtra = list.some((o) => Boolean(o?.deposit_extra));
  const eligibleDeposits = list.filter(
    (o) =>
      o &&
      !o.is_demo &&
      !o.is_sample &&
      o.price_type === "deposit" &&
      o.store_country === "SE" &&
      (!o.currency || o.currency === "SEK") &&
      o.price_basis !== "unit" &&
      Number.isFinite(Number(o.price)) &&
      Number(o.price) > 0 &&
      isActivePrice(o) &&
      freshnessStatus(o).key === "fresh",
  );
  const exactStoreDeposit = matchedStoreId
    ? eligibleDeposits.find((o) => o.store_id === matchedStoreId)
    : null;
  const depositRow = exactStoreDeposit || eligibleDeposits.find((o) => !o.store_id) || null;
  const depositPerPackageSek = depositRow ? roundMoney(Number(depositRow.price)) : null;
  return {
    hasCatalogDeposit: hasDepositExtra || depositPerPackageSek != null,
    depositPerPackageSek,
    depositObs: depositRow,
    hasUnknownDeposit: hasDepositExtra && depositPerPackageSek == null,
  };
}

function sePartsSekTotal(seInfo, packages) {
  if (!seInfo?.obs || packages == null || !Number.isFinite(packages)) return null;
  const parts = seInfo.parts?.length ? seInfo.parts : [{ obs: seInfo.obs, packages }];
  let total = 0;
  for (const part of parts) {
    const unit = perPackagePrice(part.obs);
    if (unit == null || (part.obs?.currency && part.obs.currency !== "SEK")) return null;
    total += unit * part.packages;
  }
  return roundMoney(total);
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
      noCost: null, seCost: null, seSekCost: null, noReferenceCost: null, seReferenceCost: null,
      personal: false, personalSe: false, hasCatalogDeposit: false, seHasUnknownDeposit: false,
    };
    const product = productsById[item.product_id];
     const personal =
      product?.country === "SE" &&
      !product.is_variant_group &&
      product.quantity > 0 &&
      Number(item.personal_no_price) > 0;
    const personalSe =
      !product?.is_variant_group &&
      product?.quantity > 0 &&
      Number(item.personal_se_price) > 0;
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
    let seProduct = product?.country === "SE" ? product : paired;
    const catalogSeProductId = seProduct?.id || null;
    const seObsRaw = catalogSeProductId ? observationsFor(catalogSeProductId) : [];
    const depositInfo = catalogDepositInfo(seObsRaw);
    if (personal)
      noProduct = { ...product, id: `personal-no:${item.id}`, country: "NO" };
    if (personalSe)
      seProduct = { ...product, id: `personal-se:${item.id}`, country: "SE" };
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
    const personalSeObservations = personalSe
      ? [
          {
            source: "personal",
            price: Number(item.personal_se_price),
            price_basis: product.sold_by_weight ? "unit" : "package",
            store_country: "SE",
            store_name: "Din svenske pris",
            store_id: `personal-se:${item.id}`,
            currency: "SEK",
            price_type: "regular",
            is_current: true,
            deposit_extra:
              depositInfo.hasCatalogDeposit &&
              item.personal_se_price_includes_pant !== true,
            confirmed_at:
              item.personal_se_price_recorded_at || new Date().toISOString(),
          },
        ]
      : null;
    const seInfo = seProduct
      ? priceInfo(personalSeObservations || observationsFor(seProduct.id), "SE", {
          packages: sePackages ?? 1,
          rate,
        })
      : null;
    const matchedSeStoreId = personalSe ? null : seInfo?.obs?.store_id || null;
    const rowDeposit = seProduct
      ? catalogDepositInfo(seObsRaw, matchedSeStoreId)
      : { hasCatalogDeposit: false, depositPerPackageSek: null, depositObs: null, hasUnknownDeposit: false };
    const seSekRaw = sePartsSekTotal(seInfo, sePackages);
    const seObsNeedsDeposit = Boolean(
      seInfo?.obs &&
        (personalSe
          ? rowDeposit.hasCatalogDeposit && item.personal_se_price_includes_pant !== true
          : (seInfo.parts?.length ? seInfo.parts.map((p) => p.obs) : [seInfo.obs]).some(
              (o) => Boolean(o?.deposit_extra),
            )),
    );
    const seDepositSek =
      !personalSe && seObsNeedsDeposit && rowDeposit.depositPerPackageSek != null && sePackages != null
        ? roundMoney(rowDeposit.depositPerPackageSek * sePackages)
        : personalSe && item.personal_se_price_includes_pant !== true && rowDeposit.depositPerPackageSek != null && sePackages != null
          ? roundMoney(rowDeposit.depositPerPackageSek * sePackages)
          : null;
    const seDepositNok =
      seDepositSek != null ? convertSekToNok(seDepositSek, seInfo?.rate ?? rate) : null;
    // Personal SE price marked as including deposit must not distort goods-only food saving.
    const personalPantIncludedWithUnknownAmount =
      personalSe &&
      item.personal_se_price_includes_pant === true &&
      rowDeposit.hasCatalogDeposit &&
      rowDeposit.depositPerPackageSek == null;
    const personalPantIncludedWithKnownAmount =
      personalSe &&
      item.personal_se_price_includes_pant === true &&
      rowDeposit.depositPerPackageSek != null &&
      Number(item.personal_se_price) > rowDeposit.depositPerPackageSek;
    const seSekCost =
      personalPantIncludedWithKnownAmount && sePackages != null
        ? roundMoney(seSekRaw - rowDeposit.depositPerPackageSek * sePackages)
        : seSekRaw;
    const seCheckoutSek =
      seSekRaw != null
        ? roundMoney(seSekRaw + (seDepositSek != null ? seDepositSek : 0))
        : null;
    const seCheckoutNok =
      seCheckoutSek != null ? convertSekToNok(seCheckoutSek, seInfo?.rate ?? rate) : null;
    const seHasUnknownDeposit = Boolean(
      seInfo?.obs &&
        (personalSe
          ? rowDeposit.hasCatalogDeposit &&
            item.personal_se_price_includes_pant !== true &&
            rowDeposit.depositPerPackageSek == null
          : seObsNeedsDeposit && rowDeposit.depositPerPackageSek == null),
    );
    const seInfoForGoodsCmp =
      personalPantIncludedWithUnknownAmount && seInfo
        ? { ...seInfo, obs: null, nok: null }
        : personalPantIncludedWithKnownAmount && seInfo?.nok != null && sePackages != null
          ? {
              ...seInfo,
              nok: convertSekToNok(seSekCost / sePackages, seInfo.rate ?? rate),
            }
          : seInfo;
    const cmp = comparePair(noInfo, seInfoForGoodsCmp, {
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
    const unitPrices = pairUnitPrices(noInfo, seInfoForGoodsCmp, {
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
      seCost:
        personalPantIncludedWithKnownAmount
          ? (() => {
              const converted = convertSekToNok(seSekCost, seInfo?.rate ?? rate);
              return converted != null ? roundMoney(converted) : null;
            })()
          : seCost,
      seSekCost,
      seDepositSek,
      seDepositNok,
      seCheckoutSek,
      seCheckoutNok,
      catalogSeProductId,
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
      personalSe,
      hasCatalogDeposit: depositInfo.hasCatalogDeposit,
      seHasUnknownDeposit,
    };
  });
}