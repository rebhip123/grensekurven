import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { syncPrimatQueries } from "../../shared/primat.ts";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    const queries = (Array.isArray(body.queries) ? body.queries : [])
      .filter((q) => typeof q === "string" && q.trim())
      .map((q) => q.trim())
      .slice(0, 5);
    if (!queries.length) return Response.json({ error: "Mangler søkeord" }, { status: 400 });
    const result = await syncPrimatQueries(base44, queries);
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}