import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { fetchAndStoreRate } from "../../shared/exchange.ts";
import { syncMenyPrices } from "../../shared/norwegian.ts";
import { syncSwedishOffers } from "../../shared/swedishOffers.js";
import { load } from "npm:cheerio@1.2.0";

import { MENY_PRIORITY_HINTS } from "../../shared/borderPricePlan.js";

import { sourceAllowed, blockedSource } from "../../shared/freeSourcePolicy.js";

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

    result.primat = blockedSource();
    result.kassalapp = blockedSource();

    if (!sourceAllowed("store_offers")) result.store_offers = blockedSource();
    else try {
      const offers = await syncSwedishOffers(base44, { load });
      result.store_offers = offers.summary;
      for (const error of offers.summary.errors) result.errors.push(error);
    } catch (error) {
      result.errors.push(
        "Svenske butikktilbud: " + (error.message || String(error)),
      );
    }

    if (!sourceAllowed("meny")) result.meny = blockedSource();
    else try {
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