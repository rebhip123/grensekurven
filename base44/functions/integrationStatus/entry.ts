import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { secrets } from "base44:runtime";
import { getKassalKey } from "../../shared/kassalapp.ts";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
    let primatKey = false;
    try {
      const k = secrets.get("PRIMAT_API_KEY");
      primatKey = !!(k && k.trim());
    } catch {
      primatKey = false;
    }
    return Response.json({
      primat_demo: true,
      primat_key: primatKey,
      kassalapp: !!getKassalKey(),
    });
  } catch {
    return Response.json({ error: "Kunne ikke kontrollere integrasjonsstatus." }, { status: 500 });
  }
}