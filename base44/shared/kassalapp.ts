import { secrets } from "base44:runtime";
import { computeUnitPrice, nameSimilarity, ensureMatch } from "./matching.ts";

const KASSALAPP_URL = "https://kassal.app/api/v1/products";

import { kassalUnitMap, kassalPrice, kassalStore, positiveNumber } from "./kassalappData.js";
export { kassalUnitMap } from "./kassalappData.js";

export function getKassalKey() {
  try {
    const key = secrets.get("KASSALAPP_API_KEY");
    return key && key.trim() ? key.trim() : null;
  } catch {
    return null;
  }
}

export async function syncKassalappQuery(base44, query) {
  const key = getKassalKey();
  if (!key) {
    return {
      status: "not_configured",
      message:
        "Ingen Kassalapp API-nøkkel er konfigurert. Ingen norske priser ble hentet. Legg inn nøkkelen under Hemmeligheter i dashbordet.",
      products_fetched: 0,
      products_created: 0,
      products_updated: 0,
      observations_created: 0,
      matches_created: 0,
      errors: [],
    };
  }
  const log = {
    products_fetched: 0,
    products_created: 0,
    products_updated: 0,
    observations_created: 0,
    matches_created: 0,
    errors: [],
  };
  const res = await fetch(
    `${KASSALAPP_URL}/?search=${encodeURIComponent(query)}&size=25`,
    {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!res.ok) throw new Error("Kassalapp svarte " + res.status);
  const json = await res.json();
  const items = Array.isArray(json?.data) ? json.data : [];
  const seProducts = (await base44.entities.Products.filter({ country: "SE" }, { limit: 500 })).items || [];
  for (const item of items.slice(0, 25)) {
    try {
      log.products_fetched += 1;
      const ean = item.ean ? String(item.ean) : null;
      const dedupKey = ean ? `kassalapp:ean:${ean}` : `kassalapp:item:${item.id}`;
      const existingProduct = (await base44.entities.Products.filter({ dedup_key: dedupKey }, { limit: 1 })).items?.[0];
      const storeEntry = kassalStore(item);
      const storeName = storeEntry?.name;
      const chain = storeName?.toLowerCase();
      const fields = {
        name: item.name,
        brand: item.brand || item.vendor || null,
        category: Array.isArray(item.category) ? item.category[item.category.length - 1]?.name || null : null,
        barcode: ean,
        country: "NO",
        source: "kassalapp",
        source_product_id: String(item.id || ""),
        // Do not import or overwrite product images until reuse rights are cleared.
      };
      let product;
      if (existingProduct) {
        await base44.entities.Products.update(existingProduct.id, fields);
        product = existingProduct;
        log.products_updated += 1;
      } else {
        product = await base44.entities.Products.create({ ...fields, dedup_key: dedupKey, is_demo: false });
        log.products_created += 1;
      }
      const parsed = kassalPrice(item);
      // A vendor is not a shop. Never create a price attributed to an unknown store.
      if (parsed.price != null && !storeEntry) {
        log.errors.push("Mangler entydig butikk for " + String(item.id || ""));
      }
      if (parsed.price != null && storeEntry) {
      const existingStore = (
        await base44.entities.Stores.filter({ source: "kassalapp", name: storeName, country: "NO" }, { limit: 1 })
      ).items?.[0];
      const store = existingStore
        ? existingStore
        : await base44.entities.Stores.create({
            name: storeName,
            country: "NO",
            chain,
            external_store_id: storeEntry?.code ? String(storeEntry.code) : null,
            source: "kassalapp",
            is_demo: false,
          });
      const price = parsed.price;
        // Kassalapp oppgir ingen kampanjeindikator per vare – prisen registreres som vanlig pris
        const typeKey = "regular";
        const raw = JSON.stringify(item).slice(0, 2000);
        const um = kassalUnitMap(item.weight_unit);
        const weight = positiveNumber(item.weight);
        const qtyInBase = weight != null && um.qtyUnit ? weight * um.qtyFactor : null;
        const unitPrice = um.unitPriceUnit ? (parsed.unitPrice ?? computeUnitPrice(price, qtyInBase, um.qtyUnit)) : null;
        const unitPriceUnit = um.unitPriceUnit;
        const existingObs = (
          await base44.entities.PriceObservations.filter(
            { product_id: product.id, store_id: store.id, price_type: typeKey, is_current: true },
            { limit: 1 }
          )
        ).items?.[0];
        const obsFields = {
          price: Number(price),
          currency: "NOK",
          unit_price: unitPrice,
          unit_price_unit: unitPriceUnit,
          // Kassalapp oppgir ikke noe dokumentert butikk-kontrolltidspunkt.
          // updated_at er når prisen sist endret seg (changed_at), aldri et
          // ferskhetsbevis – confirmed_at må derfor stå tom.
          price_date: parsed.date,
          confirmed_at: parsed.confirmedAt,
          changed_at: parsed.date,
          raw,
          store_name: store.name,
          store_chain: store.chain,
          store_country: "NO",
        };
        if (existingObs) {
          await base44.entities.PriceObservations.update(existingObs.id, obsFields);
        } else {
          await base44.entities.PriceObservations.create({
            product_id: product.id,
            store_id: store.id,
            source: "kassalapp",
            price_type: typeKey,
            is_current: true,
            is_demo: false,
            ...obsFields,
          });
          log.observations_created += 1;
        }
      }
      if (ean) {
        for (const seProduct of seProducts) {
          if (seProduct.barcode !== ean) continue;
          const existingMatch = (
            await base44.entities.ProductMatches.filter(
              { no_product_id: product.id, se_product_id: seProduct.id },
              { limit: 1 }
            )
          ).items?.[0];
          if (existingMatch) continue;
          await base44.entities.ProductMatches.create({
            no_product_id: product.id,
            se_product_id: seProduct.id,
            status: "pending",
            match_method: "gtin",
            confidence: 1,
            notes: "Lik GTIN/EAN – kontroller størrelse og variant",
          });
          log.matches_created += 1;
        }
      }
      let best = null;
      for (const seProduct of seProducts) {
        const sim = nameSimilarity(product.name, seProduct.name);
        if (sim >= 0.55 && (!best || sim > best.sim)) best = { product: seProduct, sim };
      }
      if (best) {
        const created = await ensureMatch(base44, product.id, best.product.id, "fuzzy", Math.round(best.sim * 100) / 100, "Foreslått av navnelikhet – må godkjennes");
        if (created) log.matches_created += 1;
      }
    } catch (e) {
      log.errors.push(`${item.name || item.id}: ` + (e.message || String(e)));
    }
  }
  return { status: "ok", ...log };
}