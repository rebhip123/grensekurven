import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { readCatalog } from "../../shared/catalog.js";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // Offentlig katalogvisning: ingen innlogging kreves. Les-only,
    // RLS på Products/Stores/PriceObservations tillater åpne lesinger.
    const body = await req.json().catch(() => ({}));
    const result = await readCatalog(base44, body);
    // The client can distinguish an older deployed search function from a genuinely empty result.
    return Response.json({ ...result, catalogue_revision: "baby-search-v2" });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}