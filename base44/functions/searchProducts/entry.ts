import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { readCatalog } from "../../shared/catalog.js";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // Offentlig katalogvisning: ingen innlogging kreves. Les-only,
    // RLS på Products/Stores/PriceObservations tillater åpne lesinger.
    const body = await req.json().catch(() => ({}));
    return Response.json(await readCatalog(base44, body));
  } catch {
    return Response.json({ error: "Kunne ikke hente produktkatalogen." }, { status: 500 });
  }
}