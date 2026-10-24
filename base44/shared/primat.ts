import { unitFamily, computeUnitPrice, nameSimilarity, ensureMatch } from "./matching.ts";
import { fetchAndStoreRate } from "./exchange.ts";

const PRIMAT_DEMO_URL = "https://primat.nu/api/v3/demo/products";

const CHAIN_NAMES = {
  coop: "Coop",
  ica: "ICA",
  willys: "Willys",
  hemkop: "Hemköp",
  citygross: "City Gross",
  mathem: "Mathem",
};

function priceDateLabel(item) {
  return item?.confirmed_at || item?.changed_at || null;
}

async function upsertStore(base44, item) {
  const chain = (item.chain || "ukjent").toLowerCase();
  const externalId = String(item.store_id || "");
  const existing = await base44.entities.Stores.filter(
    { source: "primat", chain, external_store_id: externalId },
    { limit: 1 }
  );
  if (existing.items && existing.items[0]) return existing.items[0];
  return await base44.entities.Stores.create({
    name: CHAIN_NAMES[chain] || chain,
    country: "SE",
    chain,
    external_store_id: externalId,
    source: "primat",
    is_demo: false,
  });
}

async function upsertProduct(base44, item) {
  const gtin = item.gtin ? String(item.gtin) : null;
  const dedupKey = gtin
    ? `primat:gtin:${gtin}`
    : `primat:${(item.chain || "x").toLowerCase()}:${item.store_id}:${item.product_id}`;
  const existing = await base44.entities.Products.filter({ dedup_key: dedupKey }, { limit: 1 });
  const fields = {
    name: item.name,
    brand: item.brand || null,
    category: item.category || null,
    barcode: gtin,
    quantity: item.amount != null ? Number(item.amount) : null,
    unit: item.unit || null,
    package_label: item.package || null,
    country: "SE",
    source: "primat",
    source_product_id: String(item.product_id || ""),
  };
  if (existing.items && existing.items[0]) {
    await base44.entities.Products.update(existing.items[0].id, fields);
    return { product: existing.items[0], created: false };
  }
  const product = await base44.entities.Products.create({ ...fields, dedup_key: dedupKey, is_demo: false });
  return { product, created: true };
}

async function recordPrice(base44, product, store, item, typeKey, price, counters) {
  if (price == null || price <= 0) return;
  const ps = item.prices || {};
  const comparison = ps.comparison || {};
  const unitPrice = comparison.price != null ? comparison.price : computeUnitPrice(price, item.amount, item.unit);
  const unitPriceUnit = comparison.unit || (item.unit === "l" || item.unit === "ml" ? "l" : item.unit === "stk" ? "stk" : "kg");
  const raw = JSON.stringify(item).slice(0, 2000);
  const existing = await base44.entities.PriceObservations.filter(
    { product_id: product.id, store_id: store.id, price_type: typeKey, is_current: true },
    { limit: 1 }
  );
  const fields = {
    price: Number(price),
    currency: "SEK",
    unit_price: unitPrice,
    unit_price_unit: unitPriceUnit,
    price_date: priceDateLabel(item),
    confirmed_at: item.confirmed_at || null,
    changed_at: item.changed_at || null,
    raw,
    store_name: store.name,
    store_chain: store.chain,
    store_country: "SE",
  };
  if (existing.items && existing.items[0]) {
    await base44.entities.PriceObservations.update(existing.items[0].id, fields);
  } else {
    await base44.entities.PriceObservations.create({
      product_id: product.id,
      store_id: store.id,
      source: "primat",
      price_type: typeKey,
      is_current: true,
      is_demo: false,
      ...fields,
    });
    counters.observations_created += 1;
  }
}

async function createMatchesForProduct(base44, product, noProducts, counters) {
  const gtin = product.barcode || null;
  let matchedAny = false;
  if (gtin) {
    const res = await base44.entities.Products.filter({ barcode: gtin, country: "NO" }, { limit: 10 });
    for (const noProduct of res.items || []) {
      const compat = unitFamily(product.unit) === unitFamily(noProduct.unit);
      const existing = await base44.entities.ProductMatches.filter(
        { no_product_id: noProduct.id, se_product_id: product.id },
        { limit: 1 }
      );
      if (existing.items && existing.items[0]) continue;
      await base44.entities.ProductMatches.create({
        no_product_id: noProduct.id,
        se_product_id: product.id,
        status: compat ? "approved" : "pending",
        match_method: "gtin",
        confidence: 1,
        notes: compat ? "Lik GTIN/EAN og kompatibel enhet" : "Lik GTIN/EAN, men ulik størrelse/enhet – kontrolleres",
      });
      counters.matches_created += 1;
      matchedAny = true;
    }
  }
  if (matchedAny || !noProducts.length) return;
  let best = null;
  for (const noProduct of noProducts) {
    const sim = nameSimilarity(product.name, noProduct.name);
    if (sim >= 0.55 && (!best || sim > best.sim)) best = { product: noProduct, sim };
  }
  if (best) {
    const created = await ensureMatch(base44, best.product.id, product.id, "fuzzy", Math.round(best.sim * 100) / 100, "Foreslått av navnelikhet – må godkjennes");
    if (created) counters.matches_created += 1;
  }
}

export async function syncPrimatQueries(base44, queries) {
  const log = {
    source: "primat",
    query: queries.join(", ").slice(0, 500),
    products_fetched: 0,
    products_created: 0,
    products_updated: 0,
    observations_created: 0,
    matches_created: 0,
    errors: [],
  };
  try {
    const rate = await fetchAndStoreRate(base44);
    log.rate = rate.rate;
    log.rate_date = rate.rate_date;
  } catch (e) {
    log.errors.push("Valutakurs: " + (e.message || String(e)));
  }
  const noProducts = (await base44.entities.Products.filter({ country: "NO" }, { limit: 500 })).items || [];
  const results = await Promise.allSettled(
    queries.map((q) =>
      fetch(`${PRIMAT_DEMO_URL}?q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(15000) }).then(async (r) => {
        if (!r.ok) throw new Error("Primat svarte " + r.status);
        return r.json();
      })
    )
  );
  for (let i = 0; i < queries.length; i += 1) {
    const result = results[i];
    const q = queries[i];
    if (result.status === "rejected") {
      log.errors.push(`"${q}": ` + (result.reason?.message || String(result.reason)));
      continue;
    }
    const items = result.value?.data || [];
    for (const item of items) {
      try {
        log.products_fetched += 1;
        const { product, created } = await upsertProduct(base44, item);
        if (created) log.products_created += 1;
        else log.products_updated += 1;
        const store = await upsertStore(base44, item);
        const ps = item.prices || {};
        await recordPrice(base44, product, store, item, "regular", ps.regular, log);
        await recordPrice(base44, product, store, item, "offer", ps.offer, log);
        await recordPrice(base44, product, store, item, "member", ps.member, log);
        await recordPrice(base44, product, store, item, "multiprice", ps.multiprice?.price, log);
        await createMatchesForProduct(base44, product, noProducts, log);
      } catch (e) {
        log.errors.push(`${item.name || item.product_id}: ` + (e.message || String(e)));
      }
    }
  }
  log.status = log.errors.length === 0 ? "ok" : log.products_created + log.products_updated > 0 ? "partial" : "error";
  const logRecord = await base44.entities.SyncLogs.create({
    source: "primat",
    query: log.query,
    status: log.status,
    products_fetched: log.products_fetched,
    products_created: log.products_created,
    products_updated: log.products_updated,
    observations_created: log.observations_created,
    matches_created: log.matches_created,
    errors: log.errors.join(" | ").slice(0, 4000) || null,
  });
  return { summary: log, log_id: logRecord.id };
}