import { buildShoppingRows, savingTotals, swedishCheckoutEstimate } from "./shopping.js";
import { isActivePrice, perPackagePrice } from "./pricing.js";
import { CATEGORIES, categoryFor } from "../../base44/shared/catalogPolicy.js";

function categoryIdFor(product) {
  const fromPolicy = categoryFor(product);
  if (fromPolicy && fromPolicy !== "other") return fromPolicy;
  const raw = String(product?.category || "").toLowerCase().trim();
  const exact = CATEGORIES.find((c) => c.id === raw || c.name.toLowerCase() === raw);
  return exact?.id || raw;
}

const INFANT_FORMULA_RE = /morsmelkerstatning|modersmj[oö]lksers[aä]ttning|mj[oö]lkers[aä]ttning|tilskuddsblanding|tillskottsn[aä]ring|\bnan\s*(?:pro|sensilac|[1-4])\b|babysemp|combiotik/i;

export function isInfantFormulaProduct(product) {
  const text = [product?.name, product?.brand, product?.variant_description].filter(Boolean).join(" ");
  return INFANT_FORMULA_RE.test(text);
}

// Specific variant signature so different infant formula types/stages are never treated as interchangeable.
export function infantFormulaKey(product) {
  const name = String(product?.name || "").toLowerCase().trim();
  const brand = String(product?.brand || "").toLowerCase().trim();
  const stage = name.match(/\b([1-4])\b/)?.[1] || "ukjent-trinn";
  const special = /sensilac|pro|ha|comfort|lf|laktosfri|mj[oö]lkfri/i.exec(name)?.[0]?.toLowerCase() || "standard";
  return [brand, stage, special].join(":");
}

// Dynamically built from the real catalogue loaded via Base44 — no fake products or hardcoded savings.
export const PRESET_DEFINITIONS = [
  {
    id: "storhandel",
    title: "Storhandel",
    subtitle: "Basisvarer til familien: kjøtt, ost, meieri og tørrvarer",
    categories: ["meat", "dairy", "pantry", "coffee"],
    requireActiveSePrice: false,
    maxItems: 8,
  },
  {
    id: "brus-godteri",
    title: "Brus og godteri",
    subtitle: "Kun brus, energidrikk og godteri med aktiv svensk pris nå",
    categories: ["drinks", "sweets"],
    requireActiveSePrice: true,
    maxItems: 6,
  },
  {
    id: "kaffe-ost-palegg",
    title: "Kaffe, ost og pålegg",
    subtitle: "Kaffe, ost, meieri og hverdagsfavoritter til frokostbordet",
    categories: ["coffee", "dairy"],
    requireActiveSePrice: false,
    maxItems: 6,
  },
  {
    id: "smabarnsfamilien",
    title: "Småbarnsfamilien",
    subtitle: "Bleier, barnemat og familievarer – kontroller alltid eksakt variant på morsmelkerstatning",
    categories: ["baby", "dairy", "pantry"],
    requireActiveSePrice: false,
    maxItems: 6,
    warnInfantFormula: true,
  },
];

function hasActiveSePrice(observations = []) {
  return observations.some(
    (o) =>
      o &&
      !o.is_demo &&
      o.store_country === "SE" &&
      o.price_type !== "deposit" &&
      (!o.currency || o.currency === "SEK") &&
      isActivePrice(o) &&
      perPackagePrice(o) != null,
  );
}

// Recalculates live price estimate and savings through the REAL pricing engine (buildShoppingRows)
// for every selected item and updated quantity — never scales previous prices linearly.
export function calculatePresetSelectionEstimate(
  items = [],
  selectedMap = {},
  qtyMap = {},
  context = null,
) {
  const chosenEntries = (items || []).filter(
    (entry) => entry?.product?.id && selectedMap[entry.product.id] !== false,
  );
  const selectedCount = chosenEntries.length;

  let activeRows;
  if (context?.productsById && context?.obsByProduct) {
    const fakeItems = chosenEntries.map((entry, idx) => {
      const id = entry.product.id;
      const qty = Math.max(1, Math.min(99, Math.floor(Number(qtyMap[id] ?? entry.quantity) || 1)));
      return {
        id: `preset-live:${id}:${idx}`,
        product_id: id,
        quantity: qty,
        checked: false,
      };
    });
    activeRows = buildShoppingRows(
      fakeItems,
      context.productsById,
      context.obsByProduct,
      context.matchByProduct || {},
      context.rate ?? null,
    );
  } else {
    // Fallback when context omitted: keep original non-scaled rows (safe only when qty unchanged).
    activeRows = chosenEntries.map((entry) => entry.row).filter(Boolean);
  }

  const estimate = swedishCheckoutEstimate(activeRows);
  const savings = savingTotals(activeRows);
  const rowsByProductId = Object.fromEntries(
    activeRows.map((row) => [row.item.product_id, row]),
  );

  return {
    selectedCount,
    pricedCount: estimate.coverage,
    missingCount: Math.max(0, selectedCount - estimate.coverage),
    estimateSek: estimate.estimateSek,
    goodsEstimateSek: estimate.goodsEstimateSek,
    depositEstimateSek: estimate.depositEstimateSek,
    estimateNok: estimate.estimate,
    fxMissing: estimate.fxMissing,
    hasUnknownDeposit: estimate.hasUnknownDeposit,
    savingNok: savings.saving,
    comparedCount: savings.count,
    rowsByProductId,
  };
}

export function buildPresetLists({
  products = [],
  obsByProduct = {},
  matchByProduct = {},
  rate = null,
}) {
  const seProducts = (products || []).filter(
    (p) => p && p.country === "SE" && !p.is_demo && !p.is_variant_group && !p.is_sample && p.id,
  );
  const byId = Object.fromEntries((products || []).map((p) => [p.id, p]));

  return PRESET_DEFINITIONS.map((def) => {
    const matching = seProducts
      .map((p) => ({
        product: p,
        cat: categoryIdFor(p),
        activeSe: hasActiveSePrice(obsByProduct[p.id] || []),
      }))
      .filter((entry) => def.categories.includes(entry.cat))
      .filter((entry) => (!def.requireActiveSePrice ? true : entry.activeSe))
      // For Småbarnsfamilien prioritize real baby items first; keep category spread for Storhandel.
      .sort((a, b) => {
        const aCatRank = def.categories.indexOf(a.cat);
        const bCatRank = def.categories.indexOf(b.cat);
        return (
          Number(b.activeSe) - Number(a.activeSe) ||
          (def.id === "smabarnsfamilien" ? aCatRank - bCatRank : 0) ||
          a.product.name.localeCompare(b.product.name, "nb")
        );
      });

    const chosen = [];
    const seenNames = new Set();
    const seenFormula = new Set();
    // Spread picks across categories when multiple categories exist in preset.
    if (def.categories.length > 1) {
      for (const cat of def.categories) {
        const pick = matching.find((entry) => {
          if (entry.cat !== cat) return false;
          const nKey = entry.product.name.toLowerCase().trim();
          if (seenNames.has(nKey)) return false;
          if (isInfantFormulaProduct(entry.product)) {
            const fKey = infantFormulaKey(entry.product);
            if (seenFormula.has(fKey)) return false;
            seenFormula.add(fKey);
          }
          return true;
        });
        if (pick) {
          seenNames.add(pick.product.name.toLowerCase().trim());
          chosen.push(pick.product);
        }
      }
    }
    for (const entry of matching) {
      if (chosen.length >= def.maxItems) break;
      const nKey = entry.product.name.toLowerCase().trim();
      if (seenNames.has(nKey)) continue;
      // Never group different infant formulas as interchangeable substitutes.
      if (isInfantFormulaProduct(entry.product)) {
        const fKey = infantFormulaKey(entry.product);
        if (seenFormula.has(fKey)) continue;
        seenFormula.add(fKey);
      }
      seenNames.add(nKey);
      chosen.push(entry.product);
    }

    const fakeItems = chosen.map((p, idx) => ({
      id: `preset:${def.id}:${p.id}:${idx}`,
      product_id: p.id,
      quantity: 1,
      checked: false,
    }));
    const rows = buildShoppingRows(fakeItems, byId, obsByProduct, matchByProduct, rate);
    const estimate = swedishCheckoutEstimate(rows);
    const savings = savingTotals(rows);
    const containsFormula = chosen.some(isInfantFormulaProduct);

    return {
      ...def,
      items: chosen.map((p, idx) => ({
        product: p,
        quantity: 1,
        isInfantFormula: isInfantFormulaProduct(p),
        row: rows[idx],
      })),
      containsFormula,
      itemCount: chosen.length,
      pricedCount: estimate.coverage,
      missingCount: Math.max(0, chosen.length - estimate.coverage),
      estimateSek: estimate.estimateSek,
      estimateNok: estimate.estimate,
      fxMissing: estimate.fxMissing,
      hasUnknownDeposit: estimate.hasUnknownDeposit,
      savingNok: savings.saving,
      comparedCount: savings.count,
    };
  });
}

// Preserves existing rows and personal prices; never creates duplicates.
// Repeated product IDs in the selection are collapsed, and selected quantities are ADDED to existing rows (capped at 99).
export function planPresetMerge(existingItems = [], selected = []) {
  const existingByProduct = new Map();
  for (const row of existingItems || []) {
    if (!row?.product_id || row.product_id === "custom:manual") continue;
    if (!existingByProduct.has(row.product_id)) {
      existingByProduct.set(row.product_id, row);
    }
  }

  // Collapse repeated product IDs within the incoming selection.
  const summedSelected = new Map();
  for (const entry of selected || []) {
    const productId = entry?.productId || entry?.product?.id;
    const qty = Math.max(1, Math.min(99, Math.floor(Number(entry?.quantity) || 1)));
    if (!productId || productId === "custom:manual") continue;
    summedSelected.set(productId, Math.min(99, (summedSelected.get(productId) || 0) + qty));
  }

  const toCreate = [];
  const toUpdate = [];
  const skippedIds = [];

  for (const [productId, addQty] of summedSelected.entries()) {
    const existing = existingByProduct.get(productId);
    if (existing) {
      const currentQty = Math.max(1, Math.min(99, Math.floor(Number(existing.quantity) || 1)));
      const nextQty = Math.min(99, currentQty + addQty);
      if (nextQty !== currentQty) {
        toUpdate.push({
          id: existing.id,
          product_id: productId,
          addedQuantity: nextQty - currentQty,
          nextQuantity: nextQty,
          patch: {
            quantity: nextQty,
            ...(existing.checked === true ? { checked: false } : {}),
          },
        });
      } else {
        skippedIds.push(productId);
      }
      continue;
    }
    toCreate.push({ product_id: productId, quantity: addQty, checked: false });
  }

  return { toCreate, toUpdate, skippedIds };
}
