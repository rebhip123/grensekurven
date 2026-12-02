import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { sourceBlockedMessage } from "../../shared/freeSourcePolicy.js";
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
    return Response.json({ error: sourceBlockedMessage, status: "disabled_policy" }, { status: 403 });
  } catch { return Response.json({ error: "Kunne ikke kontrollere tilgang." }, { status: 500 }); }
}
