import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { readCatalog } from "../../shared/catalog.js";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // Offentlig katalogvisning: ingen innlogging kreves. Les-only,
    // RLS på Products/Stores/PriceObservations tillater åpne lesinger.
    const body = await req.json().catch(() => ({}));
    const result = await readCatalog(base44, body);
    // Include the revision from shared catalogue logic so the client can detect stale deployments.
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}