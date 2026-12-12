import {
  buildShoppingRows,
  savingTotals,
  swedishEstimate,
} from "./shopping.js";
import { indexApprovedMatches } from "./productCounterparts.js";
import { loadAll } from "./comparisonPagination.js";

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

// Leser brukerens liste og regner oppsummeringen på nytt fra råvarene. Kalles
// ved innlasting og etter at en vare er lagt til, slik at forsiden alltid viser
// lagrede rader – også når lagringen nettopp er bekreftet.
export async function loadListSummary(entities, userId) {
  const lists =
    (
      await entities.ShoppingLists.filter(
        { created_by_id: userId },
        { limit: 20 },
      )
    ).items || [];
  const list = lists[0];
  if (!list) return { summary: { count: 0 }, raw: null };
  const items =
    (
      await entities.ShoppingListItems.filter(
        { list_id: list.id },
        { limit: 200 },
      )
    ).items || [];
  if (!items.length) return { summary: { count: 0 }, raw: null };
  const ids = items.map((i) => i.product_id);
  const [prods, matches, ratePage] = await Promise.all([
    loadAll(entities.Products, { id: { $in: ids } }, { limit: 200 }),
    loadAll(entities.ProductMatches,
      {
        $or: [
          { no_product_id: { $in: ids } },
          { se_product_id: { $in: ids } },
        ],
        status: "approved",
      },
      { limit: 100 },
    ),
    entities.ExchangeRates.filter(
      { currency: "SEK" },
      { sort: "-rate_date", limit: 1 },
    ),
  ]);
  const allIds = prods.map((p) => p.id);
  const relatedIds = [
    ...new Set(
      matches.flatMap((m) => [m.no_product_id, m.se_product_id])
        .filter((id) => id && !allIds.includes(id)),
    ),
  ];
  const [related, obs] = await Promise.all([
    relatedIds.length
      ? loadAll(entities.Products, { id: { $in: relatedIds } }, { limit: 100 })
      : Promise.resolve([]),
    loadAll(entities.PriceObservations,
      { product_id: { $in: [...allIds, ...relatedIds] }, is_current: true },
      { limit: 400 },
    ),
  ]);
  const productsById = Object.fromEntries(
    [...prods, ...related].map((p) => [p.id, p]),
  );
  const obsByProduct = {};
  for (const o of obs) (obsByProduct[o.product_id] ||= []).push(o);
  const matchByProduct = indexApprovedMatches(matches);
  const raw = {
    items,
    productsById,
    obsByProduct,
    matchByProduct,
    rateRow: ratePage.items?.[0] || null,
  };
  return { summary: summarizeList(raw), raw };
}