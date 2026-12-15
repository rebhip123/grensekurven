import { loadAll } from "./comparisonPagination.js";
import { offerPlace } from "./offersView.js";
import { campaignStatus } from "./pricing.js";

// Read only. Do not let a failed currency lookup hide documented SEK offers.
// Keep local store choices, including stores with no current usable offer.
export async function loadHomeOffers(entities, now = new Date()) {
  const [observations, rate] = await Promise.all([
    loadAll(entities.PriceObservations, {
      is_current: true,
      store_country: "SE",
      price_type: { $in: ["offer", "member", "multiprice"] },
    }, { limit: 200 }),
    Promise.resolve().then(() => entities.ExchangeRates.filter(
      { currency: "SEK" }, { sort: "-rate_date", limit: 1 },
    )).then(page => page?.items?.[0] || null).catch(() => null),
  ]);
  const local = observations.filter(offerPlace);
  // A scheduled offer may become active while the page is open. Keep its
  // product too, but skip expired/invalid campaigns and non-local prices.
  const ids = [...new Set(local.filter(row =>
    ["active", "upcoming"].includes(campaignStatus(row, now))
  ).map(row => row.product_id).filter(Boolean))];
  const products = [];
  for (let i = 0; i < ids.length; i += 100) {
    products.push(...await loadAll(entities.Products,
      { id: { $in: ids.slice(i, i + 100) } }, { limit: 100 }));
  }
  return {
    observations: local,
    productsById: Object.fromEntries(products.map(product => [product.id, product])),
    rate,
  };
}
