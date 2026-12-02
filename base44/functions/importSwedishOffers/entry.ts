import { sourceAllowed, sourceBlockedMessage } from "../../shared/freeSourcePolicy.js";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { load } from "npm:cheerio@1.2.0";
import { syncSwedishOffers } from "../../shared/swedishOffers.js";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin")
      return Response.json({ error: "Forbidden" }, { status: 403 });
    if (!sourceAllowed("store_offers")) return Response.json({ error: sourceBlockedMessage, status: "disabled_policy" }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    const sourceIds = Array.isArray(body.source_ids)
      ? body.source_ids.filter((id) => typeof id === "string").slice(0, 3)
      : null;
    return Response.json(await syncSwedishOffers(base44, { load, sourceIds }));
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
