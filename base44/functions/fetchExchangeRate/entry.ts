import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { fetchAndStoreRate } from "../../shared/exchange.ts";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    if(body?.mode!==undefined&&!["preview","apply"].includes(body.mode))return Response.json({error:"Ugyldig modus"},{status:400});
    const rate = await fetchAndStoreRate(base44,{preview:body?.mode==="preview"});
    return Response.json({ status: "ok", ...rate });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}