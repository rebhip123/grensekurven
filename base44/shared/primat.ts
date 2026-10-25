import {
  unitFamily,
  computeUnitPrice,
  nameSimilarity,
  resolvePrimatPackage,
} from "./matching.ts";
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

const TYPE_KEYS = ["regular", "offer", "member", "multiprice"];

function parseNumber(v) {
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/\s/g, "").replace(",", "."));
    return isFinite(n) ? n : null;
  }
  return null;
}

function priceOf(ps, typeKey) {
  const v = ps?.[typeKey];
  if (typeKey === "multiprice") return parseNumber(v?.price ?? v);
  return parseNumber(v);
}

async function chunkedFilter(base44, entity, field, values, size = 50) {
  const chunks = [];
  for (let i = 0; i < values.length; i += size) {
    let cursor;
    for (let pageNumber = 0; pageNumber < 20; pageNumber += 1) {
      const page = await base44.entities[entity].filter(
        {
          [field]: { $in: values.slice(i, i + size) },
          ...(entity === "PriceObservations" ? { is_current: true } : {}),
        },
        { limit: 250, cursor },
      );
      chunks.push(...(page.items || []));
      cursor = page.next_cursor;
      if (!cursor) break;
    }
    if (cursor)
      throw new Error(
        "Prisoppslaget overskred sidegrensen; ingen ufullstendig deduplisering utføres",
      );
  }
  return chunks;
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

  const results = await Promise.allSettled(
    queries.map((q) =>
      fetch(`${PRIMAT_DEMO_URL}?q=${encodeURIComponent(q)}`, {
        signal: AbortSignal.timeout(15000),
      }).then(async (r) => {
        if (!r.ok) throw new Error("Primat svarte " + r.status);
        return r.json();
      }),
    ),
  );
  const allItems = [];
  for (let i = 0; i < queries.length; i += 1) {
    const result = results[i];
    if (result.status === "rejected") {
      log.errors.push(
        `"${queries[i]}": ` + (result.reason?.message || String(result.reason)),
      );
      continue;
    }
    const items = result.value?.data || [];
    allItems.push(...items);
  }
  log.products_fetched = allItems.length;

  // Dedup: én produktidentitet per GTIN, ellers per butikkvare
  const byKey = new Map();
  const allEntries = [];
  for (const item of allItems) {
    const gtin = item.gtin ? String(item.gtin) : null;
    const dedupKey = gtin
      ? `primat:gtin:${gtin}`
      : `primat:${(item.chain || "x").toLowerCase()}:${item.store_id}:${item.product_id}`;
    allEntries.push({ item, gtin, dedupKey });
    if (!byKey.has(dedupKey)) byKey.set(dedupKey, { item, gtin, dedupKey });
  }
  const keys = [...byKey.keys()];
  const existingProducts = keys.length
    ? await chunkedFilter(base44, "Products", "dedup_key", keys)
    : [];
  const existingByKey = new Map(existingProducts.map((p) => [p.dedup_key, p]));

  const toCreateProducts = [];
  for (const [, entry] of byKey) {
    if (existingByKey.has(entry.dedupKey)) continue;
    const item = entry.item;
    const pkg = resolvePrimatPackage(
      item.name,
      parseNumber(item.amount),
      item.unit,
      item.package,
    );
    toCreateProducts.push({
      name: item.name,
      brand: item.brand || null,
      category: item.category || null,
      barcode: entry.gtin,
      quantity: pkg.quantity,
      unit: pkg.unit,
      package_label: pkg.package_label,
      pack_count: pkg.pack_count,
      package_uncertain: pkg.package_uncertain,
      country: "SE",
      source: "primat",
      source_product_id: String(item.product_id || ""),
      dedup_key: entry.dedupKey,
      is_demo: false,
    });
  }
  if (toCreateProducts.length) {
    const created = await base44.entities.Products.bulkCreate(toCreateProducts);
    const createdArr = Array.isArray(created) ? created : created?.items || [];
    for (const p of createdArr) existingByKey.set(p.dedup_key, p);
    log.products_created = createdArr.length;
  }

  // Oppdater eksisterende produkter når feltene har endret seg
  const productUpdates = [];
  for (const [, entry] of byKey) {
    const p = existingByKey.get(entry.dedupKey);
    if (!p || toCreateProducts.some((c) => c.dedup_key === entry.dedupKey))
      continue;
    const item = entry.item;
    const pkg = resolvePrimatPackage(
      item.name,
      parseNumber(item.amount),
      item.unit,
      item.package,
    );
    const patch = {};
    if (item.name && item.name !== p.name) patch.name = item.name;
    if (item.brand && item.brand !== p.brand) patch.brand = item.brand;
    if (item.category && item.category !== p.category)
      patch.category = item.category;
    if ((pkg.package_label || null) !== (p.package_label || null))
      patch.package_label = pkg.package_label;
    if ((pkg.quantity ?? null) !== (p.quantity ?? null))
      patch.quantity = pkg.quantity;
    if ((pkg.unit || null) !== (p.unit || null)) patch.unit = pkg.unit;
    if ((pkg.pack_count ?? null) !== (p.pack_count ?? null))
      patch.pack_count = pkg.pack_count;
    if ((pkg.package_uncertain ?? false) !== (p.package_uncertain ?? false))
      patch.package_uncertain = pkg.package_uncertain;
    if (Object.keys(patch).length) productUpdates.push({ id: p.id, ...patch });
  }
  if (productUpdates.length) {
    await base44.entities.Products.bulkUpdate(productUpdates);
    log.products_updated = productUpdates.length;
  }

  // Butikker
  const stores = await chunkedFilter(base44, "Stores", "source", ["primat"]);
  const storeMap = new Map(
    stores.map((s) => [`${s.chain}:${s.external_store_id}`, s]),
  );
  const missingStores = new Map();
  for (const entry of allEntries) {
    const chain = (entry.item.chain || "ukjent").toLowerCase();
    const externalId = String(entry.item.store_id || "");
    const storeKey = `${chain}:${externalId}`;
    if (!storeMap.has(storeKey) && !missingStores.has(storeKey)) {
      missingStores.set(storeKey, {
        name: CHAIN_NAMES[chain] || chain,
        country: "SE",
        chain,
        external_store_id: externalId,
        source: "primat",
        is_demo: false,
      });
    }
  }
  if (missingStores.size) {
    const createdStores = await base44.entities.Stores.bulkCreate([
      ...missingStores.values(),
    ]);
    const storeArr = Array.isArray(createdStores)
      ? createdStores
      : createdStores?.items || [];
    for (const s of storeArr)
      storeMap.set(`${s.chain}:${s.external_store_id}`, s);
  }

  // Prisobservasjoner
  const desired = new Map(); // nøkkel -> observasjonsdata
  for (const entry of allEntries) {
    const item = entry.item;
    const product = existingByKey.get(entry.dedupKey);
    if (!product) continue;
    const store = storeMap.get(
      `${(item.chain || "ukjent").toLowerCase()}:${item.store_id}`,
    );
    if (!store) continue;
    const ps = item.prices || {};
    const comparison = ps.comparison || {};
    // Primat-semantikk (v3-dokumentasjon): changed_at = når prisen sist ENDRET
    // seg (prisens dato – uendret siden den betyr bekreftet uendret, ikke
    // umålt). confirmed_at = når butikken sist ble kontrollert. Ferskhet i
    // appen vurderes kun etter confirmed_at (src/lib/pricing.js → obsAgeDays);
    // changed_at brukes bare som prisens dato, aldri som ferskhetsbevis.
    const confirmedAt = item.confirmed_at || item.changed_at || null;
    for (const typeKey of TYPE_KEYS) {
      const price = priceOf(ps, typeKey);
      if (price == null || price <= 0) continue;
      // Enhetsprisen beregnes alltid av produktets totale innhold, aldri av
      // per-enhet-beløpet fra én enkelt butikkvare (byen deler GTIN på tvers
      // av kjeder med ulik tolkning av amount). Ved usikkert totalinnhold
      // settes ingen enhetspris.
      const unitPrice = product.package_uncertain
        ? null
        : (computeUnitPrice(
              price,
              product.quantity,
              product.unit || item.unit,
            ) ??
          (typeKey === "regular" ? parseNumber(comparison.price) : null));
      const unitPriceUnit = product.package_uncertain
        ? null
        : comparison.unit ||
          { kg: "kg", g: "kg", l: "l", ml: "l", st: "stk", stk: "stk" }[
            (product.unit || item.unit || "").toLowerCase()
          ] ||
          null;
      const obsKey = `${product.id}|${store.id}|${typeKey}`;
      if (!desired.has(obsKey)) {
        desired.set(obsKey, {
          product_id: product.id,
          store_id: store.id,
          source: "primat",
          price_type: typeKey,
          is_current: true,
          is_demo: false,
          price,
          price_basis: "package",
          fetched_at: new Date().toISOString(),
          location_verified: false,
          channel: "store",
          membership_required: typeKey === "member",
          currency: "SEK",
          unit_price: unitPrice,
          unit_price_unit: unitPriceUnit,
          price_date: confirmedAt,
          confirmed_at: item.confirmed_at || null,
          changed_at: item.changed_at || null,
          store_name: store.name,
          store_chain: store.chain,
          store_country: "SE",
          min_packages:
            typeKey === "multiprice"
              ? parseNumber(
                  ps.multiprice?.quantity ??
                    ps.multiprice?.count ??
                    ps.multiprice?.amount,
                )
              : null,
          raw: JSON.stringify(item),
        });
      }
    }
  }
  const productIds = [
    ...new Set([...desired.values()].map((o) => o.product_id)),
  ];
  const existingObs = productIds.length
    ? await chunkedFilter(
        base44,
        "PriceObservations",
        "product_id",
        productIds,
        100,
      )
    : [];
  const obsMap = new Map(
    existingObs
      .filter((o) => o.is_current)
      .map((o) => [`${o.product_id}|${o.store_id}|${o.price_type}`, o]),
  );
  const obsToCreate = [];
  const obsToUpdate = [];
  const fetchedStores = new Set(
    allEntries
      .map((entry) => {
        const product = existingByKey.get(entry.dedupKey);
        const store = storeMap.get(
          `${(entry.item.chain || "ukjent").toLowerCase()}:${entry.item.store_id}`,
        );
        return product && store ? `${product.id}|${store.id}` : null;
      })
      .filter(Boolean),
  );
  for (const existing of existingObs) {
    const key = `${existing.product_id}|${existing.store_id}|${existing.price_type}`;
    if (
      existing.source === "primat" &&
      existing.is_current &&
      fetchedStores.has(`${existing.product_id}|${existing.store_id}`) &&
      !desired.has(key)
    ) {
      obsToUpdate.push({ id: existing.id, is_current: false });
    }
  }
  for (const [obsKey, fields] of desired) {
    const existing = obsMap.get(obsKey);
    if (!existing) {
      obsToCreate.push(fields);
    } else if (
      existing.price !== fields.price ||
      existing.confirmed_at !== fields.confirmed_at ||
      existing.raw !== fields.raw ||
      existing.price_basis !== fields.price_basis ||
      existing.unit_price !== fields.unit_price ||
      existing.fetched_at !== fields.fetched_at
    ) {
      obsToUpdate.push({ id: existing.id, ...fields });
    }
  }
  if (obsToCreate.length) {
    await base44.entities.PriceObservations.bulkCreate(obsToCreate);
    log.observations_created = obsToCreate.length;
  }
  if (obsToUpdate.length)
    await base44.entities.PriceObservations.bulkUpdate(obsToUpdate);

  // Koblinger (GTIN og navnelikhet mot norske produkter)
  const noProducts = await chunkedFilter(base44, "Products", "country", ["NO"]);
  const allMatches = await chunkedFilter(base44, "ProductMatches", "status", [
    "approved",
    "pending",
    "rejected",
  ]);
  const matchKeySet = new Set(
    allMatches.map((m) => `${m.no_product_id}|${m.se_product_id}`),
  );
  const matchesToCreate = [];
  for (const [, entry] of byKey) {
    const product = existingByKey.get(entry.dedupKey);
    if (!product) continue;
    let matchedAny = false;
    if (entry.gtin) {
      for (const noProduct of noProducts) {
        if (noProduct.barcode !== entry.gtin) continue;
        const key = `${noProduct.id}|${product.id}`;
        if (matchKeySet.has(key)) continue;
        const compat =
          !!unitFamily(product.unit) &&
          unitFamily(product.unit) === unitFamily(noProduct.unit) &&
          Number(product.quantity) > 0 &&
          Number(noProduct.quantity) > 0;
        matchesToCreate.push({
          no_product_id: noProduct.id,
          se_product_id: product.id,
          status: "pending",
          match_method: "gtin",
          confidence: 1,
          notes: compat
            ? "Lik GTIN/EAN – kontroller størrelse og variant før godkjenning"
            : "Lik GTIN/EAN, men ulik størrelse/enhet – kontrolleres",
        });
        matchKeySet.add(key);
        matchedAny = true;
      }
    }
    if (matchedAny) continue;
    let best = null;
    for (const noProduct of noProducts) {
      const sim = nameSimilarity(product.name, noProduct.name);
      if (sim >= 0.55 && (!best || sim > best.sim))
        best = { product: noProduct, sim };
    }
    if (best) {
      const key = `${best.product.id}|${product.id}`;
      if (!matchKeySet.has(key)) {
        matchesToCreate.push({
          no_product_id: best.product.id,
          se_product_id: product.id,
          status: "pending",
          match_method: "fuzzy",
          confidence: Math.round(best.sim * 100) / 100,
          notes: "Foreslått av navnelikhet – må godkjennes",
        });
        matchKeySet.add(key);
      }
    }
  }
  if (matchesToCreate.length) {
    await base44.entities.ProductMatches.bulkCreate(matchesToCreate);
    log.matches_created = matchesToCreate.length;
  }

  log.status =
    log.errors.length === 0
      ? "ok"
      : log.products_created + log.products_updated > 0
        ? "partial"
        : "error";
  await base44.entities.SyncLogs.create({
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
  return { summary: log };
}