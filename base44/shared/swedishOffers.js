import {
  SWEDISH_OFFER_SOURCES,
  parseSwedishOffers,
} from "./swedishOfferParsing.js";
import { campaignStatus, perPackagePrice } from "./pricePolicy.js";
import { categoryFor } from "./catalogPolicy.js";

async function digest(value) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function syncSwedishOffers(
  base44,
  { load, fetcher = fetch, now = new Date(), sourceIds = null } = {},
) {
  const sources =
    sourceIds == null
      ? SWEDISH_OFFER_SOURCES
      : SWEDISH_OFFER_SOURCES.filter((s) => sourceIds.includes(s.id));
  if (!sources.length) throw new Error("Ingen kjente tilbudskilder valgt");
  const summary = {
    source: "store_offers",
    status: "ok",
    products_fetched: 0,
    products_created: 0,
    products_updated: 0,
    observations_created: 0,
    matches_created: 0,
    errors: [],
    sources: [],
  };
  for (const source of sources) {
    try {
      const response = await fetcher(source.url, {
        signal: AbortSignal.timeout(15000),
        headers: { Accept: "text/html" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = await response.text();
      if (html.length > 2_000_000) throw new Error("Tilbudssiden er for stor");
      const parsed = parseSwedishOffers(html, source, load, now);
      const active = parsed.offers.filter(
        (o) =>
          campaignStatus({ ...o, source: "store_offers" }, now) === "active",
      );
      // The existing product key is derived from source_id (store/name/description).
      // Repeated identical cards are harmless; different cards sharing that key
      // must not silently overwrite each other's price or purchase conditions.
      // Abort this source before the first database write on a conflict.
      const bySourceId = new Map();
      for (const offer of active) {
        const previous = bySourceId.get(offer.source_id);
        if (previous && JSON.stringify(previous) !== JSON.stringify(offer))
          throw new Error("Motstridende tilbud med samme varenøkkel – ingen tilbud fra denne kilden lagret");
        if (!previous) bySourceId.set(offer.source_id, offer);
      }
      const current = [...bySourceId.values()];
      // An expired-only page is not a successful renewal. Keep the existing
      // catalogue and observations intact, but make the source failure visible.
      if (!current.length) {
        const message = "Ingen gjeldende tilbud på siden – tidligere priser ikke fornyet";
        summary.sources.push({
          id: source.id,
          name: source.name,
          status: "error",
          offers: 0,
          expired: parsed.offers.filter(o => campaignStatus({...o, source:"store_offers"},now)==="expired").length,
          valid_until: parsed.valid_until,
          warnings: [...parsed.warnings, message],
        });
        summary.errors.push(source.name + ": " + message);
        for (const warning of parsed.warnings)
          summary.errors.push(source.name + ": " + warning);
        continue;
      }
      const storeResult = await base44.entities.Stores.upsert(
        [
          {
            name: source.name,
            country: "SE",
            chain: source.chain,
            external_store_id: source.id,
            channel: "store",
            source: "store_offers",
            location: source.location,
            location_verified: true,
            source_url: source.url,
            is_demo: false,
          },
        ],
        { key: ["source", "external_store_id"] },
      );
      const store = storeResult.records[0];
      if (!store?.id) throw new Error("Butikken kunne ikke lagres");
      const productRecords = [];
      const offerByKey = new Map();
      for (const offer of current) {
        const key = `store_offers:${await digest(offer.source_id)}`;
        offerByKey.set(key, offer);
        productRecords.push({
          name: offer.name,
          brand: offer.brand,
          category: categoryFor(offer),
          country: "SE",
          source: "store_offers",
          source_product_id: offer.source_id,
          source_url: source.url,
          dedup_key: key,
          quantity: offer.quantity,
          unit: offer.unit,
          package_label: offer.package_label,
          variant_description: offer.variant_description,
          is_variant_group: offer.is_variant_group,
          sold_by_weight: !!offer.sold_by_weight,
          is_demo: false,
        });
      }
      let products = { records: [], created: 0, updated: 0 };
      if (productRecords.length)
        products = await base44.entities.Products.upsert(productRecords, {
          key: "dedup_key",
        });
      const observations = products.records.map((product) => {
        const offer = offerByKey.get(product.dedup_key);
        const factor = { kg: 1, g: 0.001, l: 1, cl: 0.01, ml: 0.001 }[
          offer.unit
        ];
        const quantity = offer.quantity * factor;
        return {
          product_id: product.id,
          store_id: store.id,
          store_name: source.name,
          store_chain: source.chain,
          store_country: "SE",
          source: "store_offers",
          source_url: source.url,
          currency: "SEK",
          price: offer.price,
          price_type: offer.price_type,
          price_basis: offer.price_basis,
          min_packages: offer.min_packages,
          max_packages: offer.max_packages,
          membership_required: offer.membership_required,
          deposit_extra: offer.deposit_extra,
          conditions: offer.conditions,
          unit_price:
            quantity > 0
              ? Math.round((perPackagePrice(offer) / quantity) * 100) / 100
              : null,
          unit_price_unit: ["kg", "g"].includes(offer.unit)
            ? "kg"
            : ["l", "cl", "ml"].includes(offer.unit)
              ? "l"
              : null,
          valid_until: offer.valid_until,
          price_date: now.toISOString(),
          confirmed_at: now.toISOString(),
          fetched_at: now.toISOString(),
          is_current: true,
          is_demo: false,
          channel: "store",
          location_verified: true,
          dedup_key: `${product.dedup_key}:${offer.valid_until}:${offer.price_type}`,
          raw: JSON.stringify({
            name: offer.name,
            description: offer.variant_description,
            valid_until: offer.valid_until,
            url: source.url,
          }),
        };
      });
      let observationResult = { created: 0 };
      if (observations.length)
        observationResult = await base44.entities.PriceObservations.upsert(
          observations,
          { key: "dedup_key" },
        );
      // Do not retire offers just because they disappear from a partial page.
      // Their advertised expiry is independently enforced at every read.
      summary.products_fetched += current.length;
      summary.products_created += products.created;
      summary.products_updated += products.updated;
      summary.observations_created += observationResult.created;
      summary.sources.push({
        id: source.id,
        name: source.name,
        status: "ok",
        offers: current.length,
        expired: parsed.offers.length - active.length,
        duplicate_cards: active.length - current.length,
        valid_until: parsed.valid_until,
        warnings: parsed.warnings,
      });
      for (const warning of parsed.warnings)
        summary.errors.push(`${source.name}: ${warning}`);
    } catch (error) {
      summary.sources.push({
        id: source.id,
        name: source.name,
        status: "error",
        offers: 0,
      });
      summary.errors.push(`${source.name}: ${error.message || String(error)}`);
    }
  }
  summary.status = summary.errors.length
    ? summary.sources.some((s) => s.status === "ok")
      ? "partial"
      : "error"
    : "ok";
  await base44.entities.SyncLogs.create({
    source: summary.source,
    query: sources.map((s) => s.name).join(", "),
    status: summary.status,
    products_fetched: summary.products_fetched,
    products_created: summary.products_created,
    products_updated: summary.products_updated,
    observations_created: summary.observations_created,
    matches_created: 0,
    errors: summary.errors.join(" | ").slice(0, 4000) || null,
  });
  return { summary };
}
