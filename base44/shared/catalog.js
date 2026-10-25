import { campaignStatus } from "./pricePolicy.js";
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
function usable(obs, now) {
  if (
    obs.is_demo ||
    !(Number(obs.price) > 0) ||
    campaignStatus(obs, now) !== "active"
  )
    return false;
  const confirmed = obs.confirmed_at ? Date.parse(obs.confirmed_at) : NaN;
  return (
    !Number.isFinite(confirmed) ||
    new Date(now).getTime() - confirmed <= 30 * 86400000
  );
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
  const stores = [
    ...new Map(
      current.map((obs) => [
        obs.store_id,
        {
          id: obs.store_id,
          name: obs.store_name || "Ukjent butikk",
          location_verified: !!obs.location_verified,
        },
      ]),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name, "nb"));
  const observations = storeId
    ? current.filter((obs) => obs.store_id === storeId)
    : current;
  const pricedIds = new Set(observations.map((obs) => obs.product_id));
  const offerIds = new Set(
    observations
      .filter((obs) => obs.source === "store_offers")
      .map((obs) => obs.product_id),
  );
  const products = productPage.items.filter(
    (product) =>
      !product.is_demo &&
      pricedIds.has(product.id) &&
      (!category || categoryFor(product) === category) &&
      productMatchesQuery(product, q),
  );
  products.sort(
    (a, b) =>
      Number(offerIds.has(b.id)) - Number(offerIds.has(a.id)) ||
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
