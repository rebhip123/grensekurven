import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { sourceBlockedMessage } from "../../shared/freeSourcePolicy.js";
export default async function (req) {
  if (req.method !== "POST") return Response.json({ error:"Method not allowed" }, {status:405,headers:{Allow:"POST"}});
  try {
    const base44 = createClientFromRequest(req);
    const user=await base44.auth.me().catch(e=>e?.status===401?null:Promise.reject(e));
    if (!user) return Response.json({error:"Unauthorized"},{status:401});
    if (user.role!=="admin") return Response.json({error:"Forbidden"},{status:403});
    return Response.json({error:sourceBlockedMessage,status:"disabled_policy",can_import:false,can_compare:false},{status:403});
  } catch { return Response.json({error:"Kildekontrollen kunne ikke gjennomføres"},{status:500}); }
}
