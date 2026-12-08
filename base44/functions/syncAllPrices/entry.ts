import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { fetchAndStoreRate } from "../../shared/exchange.ts";
import { syncMenyPrices } from "../../shared/norwegian.ts";
import { syncSwedishOffers } from "../../shared/swedishOffers.js";
import { load } from "npm:cheerio@1.2.0";

// Standard søkelister for den daglige prisoppdateringen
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
      primat: { status: "not_configured", reason: "Deaktivert – ingen betalte priskilder" },
      kassalapp: { status: "not_configured", reason: "Deaktivert i daglig synk – ingen betalte priskilder" },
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
        keywords: NO_QUERIES,
        maxProducts: 30,
        approvedOnly: true,
      });
      result.meny = norwegian.summary || norwegian;
      for (const error of result.meny.errors || [])
        result.errors.push("MENY: " + error);
    } catch (error) {
      result.errors.push("MENY: " + (error.message || String(error)));
    }

    // Deliberately disabled regardless of previously configured API credentials.
    // Keep historical observations and optional manual adapters untouched.
    result.kassalapp = { status: "not_configured", reason: "Deaktivert i daglig synk – ingen betalte priskilder" };

    // SyncLogs and workflow history are the admin diagnostics; no email step.
    if (result.errors.length && result.status === "ok")
      result.status = "partial";
    result.errors_text = result.errors.join(" | ").slice(0, 2000) || null;
    return Response.json(result);
  } catch (error) {
    // Preserve the structured failure result for workflow history and admin diagnostics.
    const message = (error?.message || String(error)).slice(0, 2000);
    return Response.json({
      status: "error",
      errors: [message],
      errors_text: message,
    });
  }
}