import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { sourceAllowed } from "../../shared/freeSourcePolicy.js";
export default async function(req) {
  try {
    const base44=createClientFromRequest(req);
    const user=await base44.auth.me();
    if (!user) return Response.json({error:"Unauthorized"},{status:401});
    if (user.role!=="admin") return Response.json({error:"Forbidden"},{status:403});
    return Response.json({primat_demo:false,primat_key:false,kassalapp:false,meny:sourceAllowed("meny"),store_offers:sourceAllowed("store_offers"),free_only:true});
  } catch { return Response.json({error:"Kunne ikke kontrollere integrasjonsstatus."},{status:500}); }
}
