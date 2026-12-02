import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { syncPrimatQueries } from "../../shared/primat.ts";
import { syncKassalappQuery, getKassalKey } from "../../shared/kassalapp.ts";
import { fetchAndStoreRate } from "../../shared/exchange.ts";
import { syncMenyPrices } from "../../shared/norwegian.ts";
import { syncSwedishOffers } from "../../shared/swedishOffers.js";
import { load } from "npm:cheerio@1.2.0";

import { pickDailySwedishQueries, MENY_PRIORITY_HINTS } from "../../shared/borderPricePlan.js";

// Optional Kassalapp remains unchanged; no new service or request budget.
const NO_QUERIES = ["melk", "brød", "egg", "cola", "kaffe"];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin")
      return Response.json({ error: "Forbidden" }, { status: 403 });

    const result = {
      status: "ok",
      errors: [],
      primat: null,
      kassalapp: null,
      meny: null,
      store_offers: null,
      rate: null,
    };

    try {
      const rate = await fetchAndStoreRate(base44);
      result.rate = `${rate.rate} (${rate.rate_date})`;
    } catch (e) {
      result.errors.push("Valutakurs: " + (e.message || String(e)));
    }

    try {
      const primat = await syncPrimatQueries(base44, pickDailySwedishQueries());
      result.primat = primat.summary;
      for (const e of primat.summary?.errors || [])
        result.errors.push("Primat: " + e);
      if (primat.summary?.status === "error") result.status = "partial";
    } catch (e) {
      result.errors.push("Primat: " + (e.message || String(e)));
      result.status = "partial";
    }

    try {
      const offers = await syncSwedishOffers(base44, { load });
      result.store_offers = offers.summary;
      for (const error of offers.summary.errors) result.errors.push(error);
    } catch (error) {
      result.errors.push(
        "Svenske butikktilbud: " + (error.message || String(error)),
      );
    }

    try {
      const norwegian = await syncMenyPrices(base44, {
        keywords: [...MENY_PRIORITY_HINTS],
        maxProducts: 30,
      });
      result.meny = norwegian.summary || norwegian;
      for (const error of result.meny.errors || [])
        result.errors.push("MENY: " + error);
    } catch (error) {
      result.errors.push("MENY: " + (error.message || String(error)));
    }

    if (!getKassalKey()) {
      result.kassalapp = { status: "not_configured" };
      await base44.entities.SyncLogs.create({
        source: "kassalapp",
        query: NO_QUERIES.join(", "),
        status: "not_configured",
        products_fetched: 0,
        products_created: 0,
        products_updated: 0,
        observations_created: 0,
        matches_created: 0,
        errors:
          "Valgfri Kassalapp-kilde er ikke konfigurert. Norske priser hentes separat fra MENY.",
      });
    } else {
      const kLog = {
        products_fetched: 0,
        products_created: 0,
        products_updated: 0,
        observations_created: 0,
        matches_created: 0,
        errors: [],
      };
      for (const q of NO_QUERIES.slice(0, 5)) {
        try {
          const r = await syncKassalappQuery(base44, q);
          if (r.status === "not_configured") break;
          kLog.products_fetched += r.products_fetched || 0;
          kLog.products_created += r.products_created || 0;
          kLog.products_updated += r.products_updated || 0;
          kLog.observations_created += r.observations_created || 0;
          kLog.matches_created += r.matches_created || 0;
          for (const e of r.errors || []) kLog.errors.push(`${q}: ${e}`);
        } catch (e) {
          kLog.errors.push(`${q}: ` + (e.message || String(e)));
        }
      }
      const kStatus =
        kLog.errors.length === 0
          ? "ok"
          : kLog.products_created + kLog.products_updated > 0
            ? "partial"
            : "error";
      result.kassalapp = { status: kStatus, ...kLog };
      for (const e of kLog.errors) result.errors.push("Kassalapp: " + e);
      if (kStatus === "error" && result.status === "ok")
        result.status = "partial";
      await base44.entities.SyncLogs.create({
        source: "kassalapp",
        query: NO_QUERIES.join(", ").slice(0, 500),
        status: kStatus,
        products_fetched: kLog.products_fetched,
        products_created: kLog.products_created,
        products_updated: kLog.products_updated,
        observations_created: kLog.observations_created,
        matches_created: kLog.matches_created,
        errors: kLog.errors.join(" | ").slice(0, 4000) || null,
      });
    }

    // Selve varselet sendes av notifySyncError, som arbeidsflyten kaller etter
    // denne funksjonen. Her sendes ingen e-post, og mottakeren slås ikke opp –
    // det finnes bare én varslingsvei.

    if (result.errors.length && result.status === "ok")
      result.status = "partial";
    result.errors_text = result.errors.join(" | ").slice(0, 2000) || null;
    return Response.json(result);
  } catch (error) {
    // Et kastet synk skal fortsatt gi arbeidsflyten et resultat den kan varsle
    // om. Svaret er derfor 200 med status «error»: et 5xx-svar ville avsluttet
    // kjøringen før varselsteget, og feilen ville aldri blitt meldt.
    // Merk: denne grenen skriver ingen egen SyncLogs-rad. Bare feil inne i de
    // enkelte delene logges; krasjer synken før det punktet, finnes feilteksten
    // bare i dette svaret og i varselet – ikke i SyncLogs.
    const message = (error?.message || String(error)).slice(0, 2000);
    return Response.json({
      status: "error",
      errors: [message],
      errors_text: message,
    });
  }
}