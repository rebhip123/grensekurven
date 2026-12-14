import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { fetchAndStoreRate } from "../../shared/exchange.ts";
import { runRateOnlySync } from "../../shared/rateOnlySync.js";

// Preserve the existing workflow function identity, but never run the
// broad price import automatically. The dedicated import endpoints remain.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(e => e?.status === 401 ? null : Promise.reject(e));
    const result = await runRateOnlySync({user, updateRate: () => fetchAndStoreRate(base44)});
    return Response.json(result.body, {status: result.httpStatus});
  } catch (error) {
    return Response.json({status:"error", errors_text:String(error?.message || error).slice(0,500)}, {status:500});
  }
}
