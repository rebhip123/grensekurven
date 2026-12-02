import { sourceAllowed, sourceBlockedMessage } from "../../shared/freeSourcePolicy.js";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { syncMenyPrices } from "../../shared/norwegian.ts";
import { validateMenyUrls } from "../../shared/targetedMeny.ts";

// Norsk prisinnhenting fra MENY. Utvalget styres av målutvalget i
// shared/norwegian.ts (ost/meieri, kjøtt/bacon, basisvarer, baby/MME og
// drikke), med egen kvote per gruppe og rotasjon på eldste kontroll.
// keywords er valgfritt og begrenser kjøringen til bestemte varer.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
    if (!sourceAllowed("meny")) return Response.json({ error: sourceBlockedMessage, status: "disabled_policy" }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    let productUrls;
    try { productUrls = validateMenyUrls(body.product_urls); }
    catch (error) { return Response.json({ error: error.message }, { status: 400 }); }
    const keywords = Array.isArray(body.keywords)
      ? body.keywords
          .filter((k) => typeof k === "string" && k.trim())
          .map((k) => k.trim().toLowerCase())
          .slice(0, 30)
      : [];
    const maxProducts = Math.min(Math.max(Number(body.max_products) || 30, 1), 60);
    // Uten søkeord brukes det balanserte utvalget; med søkeord er kjøringen
    // målrettet og begrenses til de varene som er nevnt.
    const result = await syncMenyPrices(base44, {
      keywords,
      maxProducts,
      productUrls,
      balanced: keywords.length === 0,
    });
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}