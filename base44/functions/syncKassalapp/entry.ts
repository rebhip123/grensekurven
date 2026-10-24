import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { syncKassalappQuery, getKassalKey } from "../../shared/kassalapp.ts";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    const query = (typeof body.query === "string" && body.query.trim()) ? body.query.trim() : null;
    if (!query) return Response.json({ error: "Mangler søkeord" }, { status: 400 });
    if (!getKassalKey()) {
      await base44.entities.SyncLogs.create({
        source: "kassalapp",
        query,
        status: "not_configured",
        products_fetched: 0,
        products_created: 0,
        products_updated: 0,
        observations_created: 0,
        matches_created: 0,
        errors: "Ingen Kassalapp API-nøkkel konfigurert – ingen priser hentet",
      });
      return Response.json({
        status: "not_configured",
        message: "Ingen Kassalapp API-nøkkel er konfigurert. Ingen norske priser ble hentet.",
      });
    }
    const result = await syncKassalappQuery(base44, query);
    await base44.entities.SyncLogs.create({
      source: "kassalapp",
      query,
      status: result.errors && result.errors.length ? (result.products_created + result.products_updated > 0 ? "partial" : "error") : "ok",
      products_fetched: result.products_fetched || 0,
      products_created: result.products_created || 0,
      products_updated: result.products_updated || 0,
      observations_created: result.observations_created || 0,
      matches_created: result.matches_created || 0,
      errors: (result.errors || []).join(" | ").slice(0, 4000) || null,
    });
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}