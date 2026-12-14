import { isCustomShoppingItem } from "./customShoppingItem.js";
import {
  buildShoppingRows,
  savingTotals,
  swedishEstimate,
} from "./shopping.js";
import { loadAll } from "./comparisonPagination.js";
import { indexApprovedMatches } from "./productCounterparts.js";

// Both the home card and shopping list use the same complete read path.
export async function loadShoppingData(entities, listId, knownItems = null) {
  const [items, ratePage] = await Promise.all([
    knownItems ?? loadAll(entities.ShoppingListItems, { list_id: listId }, { limit: 100 }),
    entities.ExchangeRates.filter({ currency: "SEK" }, { sort: "-rate_date", limit: 1 }),
  ]);
  const ids = [...new Set(items.filter(i => !isCustomShoppingItem(i)).map(i => i.product_id).filter(Boolean))];
  const [prods, matches] = ids.length ? await Promise.all([
    loadAll(entities.Products, { id: { $in: ids } }, { limit: 100 }),
    loadAll(entities.ProductMatches, {
      $or: [{ no_product_id: { $in: ids } }, { se_product_id: { $in: ids } }],
      status: "approved",
    }, { limit: 100 }),
  ]) : [[], []];
  const allIds = prods.map(p => p.id);
  const relatedIds = [...new Set(matches.flatMap(m => [m.no_product_id, m.se_product_id])
    .filter(id => id && !allIds.includes(id)))];
  const [related, obs] = await Promise.all([
    relatedIds.length ? loadAll(entities.Products, { id: { $in: relatedIds } }, { limit: 100 }) : [],
    allIds.length || relatedIds.length ? loadAll(entities.PriceObservations,
      { product_id: { $in: [...allIds, ...relatedIds] }, is_current: true }, { limit: 200 }) : [],
  ]);
  const productsById = Object.fromEntries([...prods, ...related].map(p => [p.id, p]));
  const obsByProduct = {};
  for (const o of obs) (obsByProduct[o.product_id] ||= []).push(o);
  const matchByProduct = indexApprovedMatches(matches);
  return { items, productsById, obsByProduct, matchByProduct, rateRow: ratePage.items?.[0] || null };
}

// Oppsummeringen regnes alltid fra råvarene som er hentet, aldri fra et lagret
// beløp. Da kan aldersgrensene vurderes på nytt uten nye nettverkskall.
export function summarizeList(raw) {
  const rows = buildShoppingRows(
    raw.items,
    raw.productsById,
    raw.obsByProduct,
    raw.matchByProduct,
    raw.rateRow,
  );
  // Besparelse: samme summering som i handlelisten, det vil si bare par der
  // begge priser er nylig kontrollert, og alltid for brukerens valgte mengde.
  const totals = savingTotals(rows);
  // Prisoverslag og prisdekning regnes over de samme varene: bare dem som
  // faktisk inngår i det svenske beløpet.
  const swedish = swedishEstimate(rows);
  return {
    // Count er antallet varer i listen; compared er antallet som faktisk ligger
    // bak prisforskjellen. Svensk dekning følger prisoverslaget, ikke sammenligningen.
    count: swedish.total,
    priced: swedish.coverage,
    estimate: swedish.estimate,
    compared: totals.count,
    // Null og negative forskjeller sendes videre uendret: bare da kan visningen
    // si «samme pris» eller «lavere i Norge» i stedet for å skjule grunnlaget.
    saving: totals.saving,
    savingPct: totals.savingPct,
  };
}


// The same persisted list and price data back the home summary.
export async function loadListSummary(entities, userId) {
  const lists = (await entities.ShoppingLists.filter({ created_by_id: userId }, { limit: 20 })).items || [];
  const list = lists[0];
  if (!list) return { summary: { count: 0 }, raw: null };
  const raw = await loadShoppingData(entities, list.id);
  if (!raw.items.length) return { summary: { count: 0 }, raw: null };
  return { summary: summarizeList(raw), raw };
}
