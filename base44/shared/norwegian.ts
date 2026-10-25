import { computeUnitPrice, unitFamily, nameSimilarity } from "./matching.ts";
import { fetchAndStoreRate } from "./exchange.ts";

// Norsk prisinnhenting fra MENYs offentlige nettsider (sitemap + produktsider
// med JSON-LD), uten innlogging eller omgåelse av sperrer. Tilgang til en
// nettside avklarer ikke vilkårene for gjenbruk. Prisene merkes som nettpriser.

const MENY_SITEMAP_BASE = "https://meny.no/sitemap/product-category/";
const MENY_SITEMAP_COUNT = 21;
const MENY_UA = "Mozilla/5.0 (compatible; Grensekurven/1.0; Base44)";

const UNIT_FACTOR = { kg: 1, g: 0.001, l: 1, ml: 0.001, stk: 1, st: 1 };

function parseNumber(v) {
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/\s/g, "").replace(",", "."));
    return isFinite(n) ? n : null;
  }
  return null;
}

function normSlug(s) {
  return (s || "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/å/g, "a");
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
        "Ufullstendig prisoppslag; importen avbrytes før nye observasjoner skrives",
      );
  }
  return chunks;
}

// Hent alle produkt-URLs fra MENYs sitemap og filtrer på søkeord i slug
async function fetchMenyUrls(keywords) {
  const pages = [];
  for (let i = 1; i <= MENY_SITEMAP_COUNT; i++) pages.push(i);
  const results = await Promise.allSettled(
    pages.map((i) =>
      fetch(MENY_SITEMAP_BASE + i + ".xml", {
        headers: { "User-Agent": MENY_UA },
        signal: AbortSignal.timeout(15000),
      }).then((r) => (r.ok ? r.text() : "")),
    ),
  );
  const urls = new Set();
  for (const res of results) {
    if (res.status !== "fulfilled" || !res.value) continue;
    for (const m of res.value.matchAll(
      /<loc>(https:\/\/meny\.no\/varer\/[^<]*?-\d{8,14})<\/loc>/g,
    )) {
      urls.add(m[1]);
    }
  }
  const all = [...urls];
  if (!keywords || !keywords.length) return all;
  const kw = keywords.map(normSlug);
  return all.filter((u) => {
    const slug = normSlug(u);
    return kw.some((k) => slug.includes(k));
  });
}

// Tolk pakningsstørrelse fra navn/tittel, f.eks. "Norvegia 26% ... 500g"
function parsePackage(name, title) {
  const hay = `${name || ""} ${title || ""}`;
  const m = hay.match(/(\d+[.,]?\d*)\s*(kg|g|ml|l|stk)\b(?![a-z])/i);
  if (!m) return null;
  const qty = parseNumber(m[1]);
  const unitRaw = m[2].toLowerCase();
  const unit = unitRaw === "st" ? "stk" : unitRaw;
  if (qty == null || qty <= 0) return null;
  return {
    quantity: unitRaw === "kg" || unitRaw === "l" ? qty : qty,
    unit,
    package_label: `${String(m[1]).replace(".", ",")} ${unitRaw}`,
  };
}

async function fetchMenyProduct(url) {
  const r = await fetch(url, {
    headers: { "User-Agent": MENY_UA, Accept: "text/html" },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error("MENY svarte " + r.status);
  const html = await r.text();
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "";
  const ldRe =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = ldRe.exec(html))) {
    let parsed;
    try {
      parsed = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const prod = arr.find((x) => (x["@type"] || "").includes("Product"));
    if (!prod) continue;
    const offers = Array.isArray(prod.offers) ? prod.offers[0] : prod.offers;
    const price = offers ? parseNumber(offers.price) : null;
    const currency = offers?.priceCurrency || "NOK";
    const image = Array.isArray(prod.image)
      ? prod.image[0]
      : prod.image || null;
    const gtin =
      String(prod.gtin13 || prod.gtin || prod.sku || "").replace(/\D/g, "") ||
      null;
    const brand = prod.brand?.name || prod.brand || null;
    const category = prod.category || null;
    if (price == null || price <= 0) return null;
    const pkg = parsePackage(prod.name, title);
    return {
      url,
      name: prod.name,
      brand,
      category,
      gtin,
      price,
      currency,
      image,
      title,
      ...pkg,
    };
  }
  return null;
}

export async function syncMenyPrices(
  base44,
  { keywords = [], maxProducts = 30 } = {},
) {
  const log = {
    source: "meny",
    query: keywords.join(", ").slice(0, 500) || "sitemap",
    products_fetched: 0,
    products_created: 0,
    products_updated: 0,
    observations_created: 0,
    observations_updated: 0,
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

  // 1: kandidat-URLs fra sitemap
  let candidateUrls = [];
  try {
    candidateUrls = await fetchMenyUrls(keywords);
  } catch (e) {
    log.errors.push("Sitemap: " + (e.message || String(e)));
  }
  if (candidateUrls.length > maxProducts)
    candidateUrls = candidateUrls.slice(0, maxProducts);
  log.candidate_urls = candidateUrls.length;
  if (!candidateUrls.length) {
    log.status = "error";
    log.errors.push("Ingen produkt-URLs funnet i sitemap for søkeordene");
    await base44.entities.SyncLogs.create({
      source: "meny",
      query: log.query,
      status: "error",
      errors: "Ingen produkt-URLs funnet i sitemap for søkeordene",
    });
    return { summary: log };
  }

  // 2: hent produktsider i små batcher (rimelig mot kilden)
  const fetched = [];
  const BATCH = 6;
  for (let i = 0; i < candidateUrls.length; i += BATCH) {
    const batch = candidateUrls.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map((u) => fetchMenyProduct(u)),
    );
    for (let j = 0; j < results.length; j++) {
      const res = results[j];
      if (res.status === "fulfilled" && res.value) fetched.push(res.value);
      else if (res.status === "rejected")
        log.errors.push(
          `${batch[j]}: ` +
            (res.reason?.message || String(res.reason)).slice(0, 120),
        );
    }
  }
  log.products_fetched = fetched.length;
  if (candidateUrls.length && !fetched.length)
    log.errors.push("Ingen gyldige priser lest fra produktsidene");

  // Dedup: samme vare per GTIN, ellers per URL
  const byKey = new Map();
  for (const item of fetched) {
    const key = item.gtin
      ? `meny:gtin:${item.gtin}`
      : `meny:url:${item.url.split("/").pop()}`;
    if (!byKey.has(key)) byKey.set(key, { item, key });
  }

  // 3: butikkoppføring for MENYs nettbutikk
  let store = (
    await base44.entities.Stores.filter(
      { source: "meny", chain: "meny" },
      { limit: 5 },
    )
  ).items?.find((s) => !s.is_demo);
  if (!store) {
    store = await base44.entities.Stores.create({
      name: "MENY (nettbutikk)",
      country: "NO",
      chain: "meny",
      external_store_id: "meny-online",
      channel: "online",
      source: "meny",
      is_demo: false,
    });
  }

  // 4: produkter
  const keys = [...byKey.keys()];
  const existingProducts = keys.length
    ? await chunkedFilter(base44, "Products", "dedup_key", keys)
    : [];
  const existingByKey = new Map(existingProducts.map((p) => [p.dedup_key, p]));
  const toCreate = [];
  for (const [, entry] of byKey) {
    if (existingByKey.has(entry.key)) continue;
    const item = entry.item;
    toCreate.push({
      name: item.name,
      brand: item.brand || null,
      category: item.category || null,
      barcode: item.gtin,
      quantity: item.quantity ?? null,
      unit: item.unit || null,
      package_label: item.package_label || null,
      country: "NO",
      source: "meny",
      source_product_id: item.gtin || null,
      source_url: item.url,
      dedup_key: entry.key,
      image_url: item.image || null,
      is_demo: false,
    });
  }
  if (toCreate.length) {
    const created = await base44.entities.Products.bulkCreate(toCreate);
    const createdArr = Array.isArray(created) ? created : created?.items || [];
    for (const p of createdArr) existingByKey.set(p.dedup_key, p);
    log.products_created = createdArr.length;
  }

  // 5: prisobservasjoner (én gjeldende pris per produkt; ny innhenting = ny
  // kontroll i dag – prisdatoen gjenspeiler faktisk hentetstidspunkt)
  const fetchedAt = new Date().toISOString();
  const productIds = [
    ...new Set(
      [...byKey.values()]
        .map((e) => existingByKey.get(e.key))
        .filter(Boolean)
        .map((p) => p.id),
    ),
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
  const currentObs = new Map(
    existingObs
      .filter((o) => o.is_current && o.store_id === store.id)
      .map((o) => [o.product_id, o]),
  );
  const obsToCreate = [];
  const obsToUpdate = [];
  const obsToArchive = [];
  for (const [, entry] of byKey) {
    const product = existingByKey.get(entry.key);
    if (!product) continue;
    const item = entry.item;
    const unitPrice = computeUnitPrice(item.price, item.quantity, item.unit);
    const unitPriceUnit = item.unit
      ? { kg: "kg", g: "kg", l: "l", ml: "l", stk: "stk", st: "stk" }[
          item.unit.toLowerCase()
        ] || null
      : null;
    const existing = currentObs.get(product.id);
    if (!existing) {
      obsToCreate.push({
        product_id: product.id,
        store_id: store.id,
        store_name: store.name,
        store_chain: "meny",
        store_country: "NO",
        source: "meny",
        source_url: item.url,
        channel: "online",
        fetched_at: fetchedAt,
        price_basis: "package",
        price_type: "regular",
        price: item.price,
        currency: item.currency,
        unit_price: unitPrice,
        unit_price_unit: unitPriceUnit,
        price_date: fetchedAt,
        confirmed_at: fetchedAt,
        is_current: true,
        is_demo: false,
        raw: JSON.stringify({ url: item.url, title: item.title }).slice(
          0,
          4000,
        ),
      });
    } else if (Number(existing.price) !== item.price) {
      obsToArchive.push(existing.id);
      obsToCreate.push({
        product_id: product.id,
        store_id: store.id,
        store_name: store.name,
        store_chain: "meny",
        store_country: "NO",
        source: "meny",
        source_url: item.url,
        channel: "online",
        fetched_at: fetchedAt,
        price_basis: "package",
        price_type: "regular",
        price: item.price,
        currency: item.currency,
        unit_price: unitPrice,
        unit_price_unit: unitPriceUnit,
        price_date: fetchedAt,
        confirmed_at: fetchedAt,
        is_current: true,
        is_demo: false,
        raw: JSON.stringify({ url: item.url, title: item.title }).slice(
          0,
          4000,
        ),
      });
    } else if (existing.confirmed_at !== fetchedAt) {
      // Samme pris hentet igjen: dette er en ny kontroll, ikke en eldre rapport
      obsToUpdate.push({
        id: existing.id,
        confirmed_at: fetchedAt,
        fetched_at: fetchedAt,
        source_url: item.url,
        channel: "online",
        price_basis: "package",
        price_date: fetchedAt,
      });
    }
  }
  if (obsToArchive.length) {
    await base44.entities.PriceObservations.updateMany(
      { id: { $in: obsToArchive } },
      { $set: { is_current: false } },
    );
  }
  if (obsToCreate.length) {
    await base44.entities.PriceObservations.bulkCreate(obsToCreate);
    log.observations_created = obsToCreate.length;
  }
  if (obsToUpdate.length) {
    await base44.entities.PriceObservations.bulkUpdate(obsToUpdate);
    log.observations_updated = obsToUpdate.length;
  }

  // 6: koblinger – lik GTIN/EAN mot svenske produkter godkjennes, navnelikhet
  // foreslås som pending
  const seProducts =
    (await base44.entities.Products.filter({ country: "SE" }, { limit: 500 }))
      .items || [];
  const noProductsNew = productIds.length
    ? (
        await base44.entities.Products.filter(
          { id: { $in: productIds } },
          { limit: 100 },
        )
      ).items || []
    : [];
  const allMatches =
    (await base44.entities.ProductMatches.list({ limit: 1000 })).items || [];
  const matchKeySet = new Set(
    allMatches.map((m) => `${m.no_product_id}|${m.se_product_id}`),
  );
  const matchesToCreate = [];
  for (const noP of noProductsNew) {
    let matchedAny = false;
    if (noP.barcode) {
      for (const seP of seProducts) {
        if (seP.barcode !== noP.barcode) continue;
        const key = `${noP.id}|${seP.id}`;
        if (matchKeySet.has(key)) continue;
        const compat =
          !!unitFamily(seP.unit) &&
          unitFamily(seP.unit) === unitFamily(noP.unit) &&
          Number(seP.quantity) > 0 &&
          Number(noP.quantity) > 0;
        matchesToCreate.push({
          no_product_id: noP.id,
          se_product_id: seP.id,
          status: compat ? "approved" : "pending",
          match_method: "gtin",
          confidence: 1,
          notes: compat
            ? "Lik GTIN/EAN og kompatibel enhet"
            : "Lik GTIN/EAN, ulik størrelse – kontrolleres",
        });
        matchKeySet.add(key);
        matchedAny = true;
      }
    }
    if (matchedAny) continue;
    let best = null;
    for (const seP of seProducts) {
      const sim = nameSimilarity(noP.name, seP.name);
      if (sim >= 0.6 && (!best || sim > best.sim)) best = { product: seP, sim };
    }
    if (best) {
      const key = `${noP.id}|${best.product.id}`;
      if (!matchKeySet.has(key)) {
        matchesToCreate.push({
          no_product_id: noP.id,
          se_product_id: best.product.id,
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
      : log.products_created + log.observations_created > 0
        ? "partial"
        : "error";
  await base44.entities.SyncLogs.create({
    source: "meny",
    query: log.query,
    status: log.status,
    products_fetched: log.products_fetched,
    products_created: log.products_created,
    observations_created: log.observations_created,
    matches_created: log.matches_created,
    errors: log.errors.join(" | ").slice(0, 4000) || null,
  });
  return { summary: log };
}
