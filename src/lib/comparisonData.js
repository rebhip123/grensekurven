import { base44 } from "@/api/base44Client";

// Henter alle sider av en spørring. Forsiden og oversikten skal se hele det
// godkjente utvalget, ikke bare første side.
export async function loadAll(entity, query, options, maxPages = 6) {
  const items = [];
  let cursor = null;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await entity.filter(
      query,
      cursor ? { ...options, cursor } : options,
    );
    items.push(...(result.items || []));
    if (!result.has_more || !result.next_cursor) break;
    cursor = result.next_cursor;
  }
  return items;
}

const EMPTY = { matches: [], products: {}, observations: [], rate: null };

// Grunnlaget for alle prissammenligninger: godkjente, ikke-demo koblinger med
// produktene sine, prisobservasjonene og valutakursen. Ingen innlogging kreves –
// bare koblinger, produkter, priser og kurs leses.
export async function loadComparisonData() {
  const [ratePage, matchList] = await Promise.all([
    base44.entities.ExchangeRates.filter(
      { currency: "SEK" },
      { sort: "-rate_date", limit: 1 },
    ),
    loadAll(base44.entities.ProductMatches, { status: "approved" }, { limit: 50 }),
  ]);
  const matches = (matchList || []).filter((m) => m.match_method !== "demo");
  const productIds = [
    ...new Set(matches.flatMap((m) => [m.no_product_id, m.se_product_id])),
  ].filter(Boolean);
  if (!productIds.length) return EMPTY;

  const [products, observations] = await Promise.all([
    loadAll(base44.entities.Products, { id: { $in: productIds } }, { limit: 100 }),
    loadAll(
      base44.entities.PriceObservations,
      { product_id: { $in: productIds } },
      { limit: 200 },
    ),
  ]);

  return {
    matches,
    products: Object.fromEntries((products || []).map((p) => [p.id, p])),
    observations: observations || [],
    rate: ratePage.items?.[0] || null,
  };
}