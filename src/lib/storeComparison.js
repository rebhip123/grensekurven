import { shoppingStoreGroups } from "./shoppingStoreGroups.js";
import { buildShoppingRows, savingTotals, swedishCheckoutEstimate } from "./shopping.js";
import { OFFER_AREAS } from "./storeOfferLinks.js";

const STORE_LINKS = Object.fromEntries(
  OFFER_AREAS.flatMap((area) =>
    area.stores.map((store) => [store.id, { ...store, areaName: area.name }]),
  ),
);

function findStoreMeta(storeId, label = "") {
  if (!storeId) return null;
  if (STORE_LINKS[storeId]) return STORE_LINKS[storeId];
  const norm = label.toLowerCase();
  return (
    Object.values(STORE_LINKS).find((s) =>
      norm.includes(s.name.toLowerCase()),
    ) || null
  );
}

function isVerifiedPhysicalSeObs(obs) {
  return Boolean(
    obs &&
      !obs.is_demo &&
      obs.source !== "personal" &&
      obs.store_country === "SE" &&
      obs.channel === "store" &&
      obs.location_verified === true &&
      obs.store_id &&
      obs.store_name?.trim(),
  );
}

function hasMemberCondition(rows = []) {
  return rows.some((r) => {
    const parts = r.seInfo?.parts?.length ? r.seInfo.parts.map((p) => p.obs) : [r.seInfo?.obs];
    return parts.some((o) => Boolean(o?.membership_required) || o?.price_type === "member");
  });
}

function hasStaleOrGuidedPrice(rows = []) {
  return rows.some((r) => r.seInfo?.obs && r.seInfo.fresh !== true);
}

function resolveCatalogSeProductId(row, matchByProduct = {}, pMap = {}) {
  const candidates = [row?.catalogSeProductId, row?.seProduct?.id];
  for (const id of candidates) {
    if (id && !String(id).startsWith("personal-se:")) return id;
  }
  if (row?.product?.country === "SE" && row.product.id) return row.product.id;
  const itemPid = row?.item?.product_id;
  if (itemPid && pMap[itemPid]?.country === "SE") return itemPid;
  if (itemPid && Array.isArray(matchByProduct[itemPid])) {
    const approved = matchByProduct[itemPid].find(
      (m) => m?.status === "approved" && m.se_product_id,
    );
    if (approved?.se_product_id) return approved.se_product_id;
  }
  return null;
}

function stripPersonalSe(item) {
  const {
    personal_se_price,
    personal_se_price_recorded_at,
    personal_se_price_includes_pant,
    ...rest
  } = item || {};
  return rest;
}

// Calculates the ENTIRE shopping list separately for each verified physical Swedish store branch
// using the existing pricing engine (buildShoppingRows), rather than just grouping pre-picked prices.
// Personal SE prices without verified store affiliation are kept strictly separate.
export function buildStoreComparison(
  rows = [],
  { obsByProduct = {}, productsById = {}, matchByProduct = {}, rate = null } = {},
) {
  const totalItems = (rows || []).length;
  if (!totalItems) {
    return {
      totalItems: 0,
      groups: [],
      physicalStores: [],
      canHighlightCheapest: false,
      noWinnerReason: null,
      cheapestStoreKey: null,
      cheapestBasket: null,
      crossStoreBest: null,
    };
  }

  // Derive full product/obs maps from args (falling back cleanly to row payloads when omitted).
  const pMap = { ...productsById };
  for (const r of rows) {
    if (r.product?.id && !pMap[r.product.id]) pMap[r.product.id] = r.product;
    if (r.seProduct?.id && !String(r.seProduct.id).startsWith("personal-se:") && !pMap[r.seProduct.id]) {
      pMap[r.seProduct.id] = r.seProduct;
    } else if (r.catalogSeProductId && r.seProduct && !pMap[r.catalogSeProductId]) {
      pMap[r.catalogSeProductId] = { ...r.seProduct, id: r.catalogSeProductId };
    }
    if (r.noProduct?.id && !pMap[r.noProduct.id]) pMap[r.noProduct.id] = r.noProduct;
  }

  // Discover every verified physical Swedish store branch present on any item in the list.
  const storeRegistry = new Map();
  for (const r of rows) {
    const sePid = resolveCatalogSeProductId(r, matchByProduct, pMap);
    const obsList = [
      ...(obsByProduct[sePid] || []),
      ...(r.seInfo?.parts?.map((p) => p.obs) || []),
      ...(r.seInfo?.obs ? [r.seInfo.obs] : []),
    ];
    for (const o of obsList) {
      if (isVerifiedPhysicalSeObs(o) && !storeRegistry.has(o.store_id)) {
        storeRegistry.set(o.store_id, {
          id: o.store_id,
          name: o.store_name.trim(),
        });
      }
    }
  }

  const basketItems = rows.map((r) => stripPersonalSe(r.item));

  // Evaluate the COMPLETE basket separately for each physical store branch.
  const physical = [];
  for (const store of storeRegistry.values()) {
    const storeObsMap = {};
    for (const r of rows) {
      const noPid = r.noProduct?.id;
      const sePid = resolveCatalogSeProductId(r, matchByProduct, pMap);
      if (noPid && obsByProduct[noPid]) {
        storeObsMap[noPid] = obsByProduct[noPid];
      }
      if (sePid) {
        const candidates = [
          ...(obsByProduct[sePid] || []),
          ...(r.seInfo?.parts?.map((p) => p.obs) || []),
          ...(r.seInfo?.obs ? [r.seInfo.obs] : []),
        ];
        // Deduplicate by object/id keeping only verified observations for THIS exact store_id (plus matching deposit rows).
        const seen = new Set();
        storeObsMap[sePid] = candidates.filter((o) => {
          if (!o || o.is_demo || o.source === "personal") return false;
          if (o.store_country === "SE" && o.store_id !== store.id && !(o.price_type === "deposit" && !o.store_id)) return false;
          if (o.store_country === "SE" && o.price_type !== "deposit" && !isVerifiedPhysicalSeObs(o)) return false;
          const sig = o.id || JSON.stringify([o.store_id, o.price_type, o.price, o.min_packages, o.max_packages, o.confirmed_at]);
          if (seen.has(sig)) return false;
          seen.add(sig);
          return true;
        });
      }
    }

    const storeRows = buildShoppingRows(basketItems, pMap, storeObsMap, matchByProduct, rate);
    const est = swedishCheckoutEstimate(storeRows);
    const savings = savingTotals(storeRows);
    const hasMemberTerms = hasMemberCondition(storeRows);
    const hasStalePrices = hasStaleOrGuidedPrice(storeRows);
    const completeCoverage = est.coverage === totalItems;
    const rankingEligible =
      completeCoverage &&
      !hasStalePrices &&
      !est.hasUnknownDeposit &&
      !hasMemberTerms &&
      est.estimateSek != null;

    physical.push({
      key: "store:" + store.id,
      storeId: store.id,
      label: store.name,
      kind: "store",
      itemCount: est.coverage,
      pricedCount: est.coverage,
      missingForFullList: Math.max(0, totalItems - est.coverage),
      estimateSek: est.estimateSek,
      goodsEstimateSek: est.goodsEstimateSek,
      depositEstimateSek: est.depositEstimateSek,
      estimateNok: est.estimate,
      fxMissing: est.fxMissing,
      hasUnknownDeposit: est.hasUnknownDeposit,
      hasMemberTerms,
      hasStalePrices,
      matchesFullBasis: rankingEligible,
      savingNok: savings.saving,
      comparedCount: savings.count,
      meta: findStoreMeta(store.id, store.name),
      coverageRatio: totalItems > 0 ? est.coverage / totalItems : 0,
      incompleteForRanking: !completeCoverage,
      storeRows,
    });
  }

  // Also include non-physical groups (personal SE prices, online prices, unverified references, missing, demo).
  const nonStoreGroups = shoppingStoreGroups(rows)
    .filter((g) => !g.key.startsWith("store:"))
    .map((group) => {
      const est = swedishCheckoutEstimate(group.rows);
      const savings = savingTotals(group.rows);
      return {
        key: group.key,
        label: group.label,
        kind:
          group.key === "personal"
            ? "personal"
            : group.key === "online"
              ? "online"
              : group.key === "missing"
                ? "missing"
                : group.key === "demo"
                  ? "demo"
                  : "reference",
        itemCount: group.rows.length,
        pricedCount: est.coverage,
        missingForFullList: Math.max(0, totalItems - est.coverage),
        estimateSek: est.estimateSek,
        goodsEstimateSek: est.goodsEstimateSek,
        depositEstimateSek: est.depositEstimateSek,
        estimateNok: est.estimate,
        fxMissing: est.fxMissing,
        hasUnknownDeposit: est.hasUnknownDeposit,
        hasMemberTerms: hasMemberCondition(group.rows),
        matchesFullBasis: false,
        savingNok: savings.saving,
        comparedCount: savings.count,
        meta: null,
        coverageRatio: totalItems > 0 ? est.coverage / totalItems : 0,
        incompleteForRanking: true,
      };
    });

  // Strict ranking rules for cheapest COMPLETE basket in ONE verified physical store.
  const eligible = physical.filter((g) => g.matchesFullBasis);
  const canHighlightCheapest =
    eligible.length >= 2 &&
    new Set(eligible.map((g) => g.hasUnknownDeposit)).size === 1 &&
    new Set(eligible.map((g) => g.hasMemberTerms)).size === 1;

  const cheapestBasket = canHighlightCheapest
    ? eligible.slice().sort((a, b) => a.estimateSek - b.estimateSek)[0]
    : null;

  // Separate metric: cheapest individual verified-store items across stores (only when all items have fresh eligible prices).
  let crossStoreBest = null;
  if (physical.length >= 2) {
    let totalCrossSek = 0;
    let covered = 0;
    let anyUnknownDeposit = false;
    let anyMember = false;
    const picks = [];
    for (let i = 0; i < totalItems; i += 1) {
      let bestItem = null;
      for (const store of physical) {
        const sRow = store.storeRows[i];
        const sek = sRow?.seCheckoutSek ?? sRow?.seSekCost;
        if (sek == null || !sRow?.seInfo?.obs || sRow.seInfo.fresh !== true) continue;
        if (sRow.seHasUnknownDeposit) anyUnknownDeposit = true;
        if (hasMemberCondition([sRow])) anyMember = true;
        if (!bestItem || sek < bestItem.sek) {
          bestItem = { storeId: store.storeId, storeName: store.label, sek };
        }
      }
      if (bestItem) {
        covered += 1;
        totalCrossSek += bestItem.sek;
        picks.push(bestItem);
      }
    }
    if (covered === totalItems && !anyUnknownDeposit && !anyMember) {
      const storeIdsUsed = new Set(picks.map((p) => p.storeId));
      crossStoreBest = {
        estimateSek: Math.round(totalCrossSek * 100) / 100,
        storeCount: storeIdsUsed.size,
        differsFromSingleStore: cheapestBasket
          ? Math.round((cheapestBasket.estimateSek - totalCrossSek) * 100) / 100 > 0.005
          : false,
      };
    }
  }

  let noWinnerReason = null;
  if (!canHighlightCheapest) {
    if (physical.length < 2) {
      noWinnerReason = "Minst to bekreftede grensebutikker med full prisdekning kreves for rangering.";
    } else if (physical.some((g) => g.hasStalePrices)) {
      noWinnerReason = "Utdaterte eller veiledende priser hindrer sikker rangering.";
    } else if (physical.some((g) => g.hasUnknownDeposit)) {
      noWinnerReason = "Ukjent pantbeløp hindrer sikker rangering.";
    } else if (physical.some((g) => g.hasMemberTerms)) {
      noWinnerReason = "Uavklarte medlemsvilkår hindrer sikker rangering.";
    } else {
      noWinnerReason = "Ingen butikk kåres som billigst når prisgrunnlaget er ufullstendig.";
    }
  }

  // Strip internal storeRows before returning view object
  const publicPhysical = physical.map(({ storeRows, ...rest }) => rest);

  return {
    totalItems,
    groups: [...publicPhysical, ...nonStoreGroups],
    physicalStores: publicPhysical,
    canHighlightCheapest,
    noWinnerReason,
    cheapestStoreKey: cheapestBasket ? cheapestBasket.key : null,
    cheapestBasket: cheapestBasket
      ? { key: cheapestBasket.key, label: cheapestBasket.label, estimateSek: cheapestBasket.estimateSek }
      : null,
    crossStoreBest,
  };
}
