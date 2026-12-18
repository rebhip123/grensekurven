import { syncNationalFuel } from "./fuelSync.js";

// Only the admin may request a source/database comparison. This endpoint is
// intentionally incapable of applying prices, even if an old secret is set.
export async function handleFuelPreview(req, {createClientFromRequest, fetchSsb, fetchSweden, clock = Date.now}) {
  let stage = "auth";
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(error => {
      if (error?.status === 401 || error?.response?.status === 401) return null;
      throw error;
    });
    if (!user) return Response.json({error:"Unauthorized"}, {status:401});
    if (user.role !== "admin") return Response.json({error:"Forbidden"}, {status:403});
    stage = "request";
    let body;
    try { body = req.body === null ? {} : await req.json(); }
    catch { return Response.json({error:"Invalid JSON"}, {status:400}); }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return Response.json({error:"Invalid request"}, {status:400});
    if (body.mode === "apply")
      return Response.json({error:"Fuel sync is preview only; writes disabled"}, {status:403});
    if (body.mode !== undefined && body.mode !== "preview")
      return Response.json({error:"Invalid mode"}, {status:400});
    stage = "sources";
    const now = clock();
    const incoming = (await Promise.all([fetchSsb(fetch, now), fetchSweden(fetch, now)])).flat();
    stage = "database";
    const entity = base44.entities.FuelPrices;
    const read = row => entity.filter(
      {country:row.country, fuel:row.fuel, is_average:true},
      {sort:"-price_date", limit:200}
    );
    const result = await syncNationalFuel({incoming, read, apply:false, now});
    return Response.json(result);
  } catch (error) {
    console.error("[fuel-preview] failed at", stage);
    return Response.json({status:"error", stage, error:String(error?.message || error).slice(0,500)}, {status:500});
  }
}
