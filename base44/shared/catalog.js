import { isUsablePrice } from "./pricePolicy.js";
import {
  CATEGORIES,
  categoryFor,
  productMatchesQuery,
} from "./catalogPolicy.js";

async function pages(entity, query, maxPages = 4, fields = null) {
  const items = [];
  let cursor;
  for (let i = 0; i < maxPages; i += 1) {
    const page = await entity.filter(query, {
      limit: 250,
      cursor,
      ...(fields ? { fields } : {}),
    });
    items.push(...(page.items || []));
    cursor = page.next_cursor;
    if (!cursor) break;
  }
  return { items, truncated: !!cursor };
}

const OBS_FIELDS = [
  "id",
  "product_id",
  "store_id",
  "store_name",
  "store_chain",
  "store_country",
  "source",
  "source_url",
  "price_type",
  "price",
  "price_basis",
  "currency",
  "unit_price",
  "unit_price_unit",
  "min_packages",
  "max_packages",
  "membership_required",
  "deposit_extra",
  "conditions",
  "confirmed_at",
  "changed_at",
  "fetched_at",
  "valid_from",
  "valid_until",
  "is_current",
  "is_demo",
  "channel",
  "location_verified",
];
// Samme regel som forsiden bruker: startdato, sluttdato, kontrolltidspunkt og
// eksempeldata vurderes identisk i hele appen.
const usable = (obs, now) => isUsablePrice(obs, now);

// Butikkvalgene i katalogen: ett valg per butikknavn, med oppslag fra
// hvilken som helst kildepost (store_id) i gruppen til navnet den tilhører.
export function storeOptions(current) {
  const byName = new Map();
  const nameByStoreId = new Map();
  for (const obs of current || []) {
    const name = obs.store_name || "Ukjent butikk";
    nameByStoreId.set(obs.store_id, name);
    if (!byName.has(name)) {
      byName.set(name, {
        id: obs.store_id,
        name,
        location_verified: !!obs.location_verified,
        // Land og kilde følger med, slik at filteret kan merke norsk nettpris
        // kontra svensk kjedepris uten å gjette.
        country: obs.store_country || null,
        channel: obs.channel || null,
        source: obs.source || null,
      });
    }
  }
  return {
    stores: [...byName.values()].sort((a, b) =>
      a.name.localeCompare(b.name, "nb"),
    ),
    nameByStoreId,
  };
}

export async function readCatalog(base44, input = {}, now = new Date()) {
  const q = typeof input.q === "string" ? input.q.trim().slice(0, 80) : "";
  const country = ["NO", "SE"].includes(input.country) ? input.country : "SE";
  const category = CATEGORIES.some((c) => c.id === input.category)
    ? input.category
    : null;
  const storeId =
    typeof input.store_id === "string" ? input.store_id.slice(0, 100) : null;
  const limit = Math.max(1, Math.min(40, Number(input.limit) || 24));
  const offset = Math.max(0, Math.min(1000, Number(input.offset) || 0));
  const [productPage, observationPage, ratePage] = await Promise.all([
    pages(base44.entities.Products, { country }),
    pages(
      base44.entities.PriceObservations,
      { store_country: country, is_current: true },
      8,
      OBS_FIELDS,
    ),
    base44.entities.ExchangeRates.filter(
      { currency: "SEK" },
      { sort: "-rate_date", limit: 1 },
    ),
  ]);
  const current = observationPage.items.filter((obs) => usable(obs, now));
  // Butikkfilter uten duplikatetiketter: Primat-grunnmaterialet har mange
  // kildeposter per kjede (flere Coop-/ICA-butikker med identisk etikett).
  // De grupperes på butikknavnet; kildepostene i Stores berøres ikke.
  const { stores, nameByStoreId } = storeOptions(current);
  const selectedName = storeId ? nameByStoreId.get(storeId) : null;
  const observations = storeId
    ? selectedName
      ? current.filter(
          (obs) => (obs.store_name || "Ukjent butikk") === selectedName,
        )
      : []
    : current;
  const pricedIds = new Set(observations.map((obs) => obs.product_id));
  const offerIds = new Set(
    observations
      .filter((obs) => obs.source === "store_offers")
      .map((obs) => obs.product_id),
  );
  // Keep the entire registered catalogue discoverable. A selected store still
  // requires a usable observation for that store. No expired price is returned.
  const includeUnpriced = !storeId;
  const products = productPage.items.filter(
    (product) =>
      !product.is_demo && !product.is_sample &&
      (includeUnpriced || pricedIds.has(product.id)) &&
      (!category || categoryFor(product) === category) &&
      productMatchesQuery(product, q),
  );
  products.sort(
    (a, b) =>
      Number(offerIds.has(b.id)) - Number(offerIds.has(a.id)) ||
      Number(pricedIds.has(b.id)) - Number(pricedIds.has(a.id)) ||
      a.name.localeCompare(b.name, "nb"),
  );
  const items = products.slice(offset, offset + limit);
  const ids = items.map((product) => product.id);
  const matches = ids.length
    ? (
        await pages(
          base44.entities.ProductMatches,
          {
            status: "approved",
            $or: [
              { no_product_id: { $in: ids } },
              { se_product_id: { $in: ids } },
            ],
          },
          2,
        )
      ).items
    : [];
  const relatedIds = [
    ...new Set(
      matches
        .map((match) =>
          country === "SE" ? match.no_product_id : match.se_product_id,
        )
        .filter(Boolean),
    ),
  ];
  const [relatedProducts, relatedObservations] = relatedIds.length
    ? await Promise.all([
        pages(base44.entities.Products, { id: { $in: relatedIds } }),
        pages(
          base44.entities.PriceObservations,
          { product_id: { $in: relatedIds }, is_current: true },
          4,
          OBS_FIELDS,
        ),
      ])
    : [{ items: [] }, { items: [] }];
  return {
    catalogue_revision: "catalogue-v3",
    priced_total: products.filter((p) => pricedIds.has(p.id)).length,
    items,
    observations: observations.filter((obs) => ids.includes(obs.product_id)),
    matches,
    related_products: relatedProducts.items,
    related_observations: relatedObservations.items.filter((obs) =>
      usable(obs, now),
    ),
    rate: ratePage.items?.[0] || null,
    stores,
    categories: CATEGORIES.map(({ id, name }) => ({ id, name })),
    total: products.length,
    has_more: offset + items.length < products.length,
    truncated: productPage.truncated || observationPage.truncated,
  };
}