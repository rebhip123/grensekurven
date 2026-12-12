import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { fetchSsb } from "../../shared/fuelImport.js";
import { fetchSweden } from "../../shared/fuelEuSource.ts";
import { syncNationalFuel } from "../../shared/fuelSync.js";
export default async function(req){
  try{
    const base44=createClientFromRequest(req);
    const user=await base44.auth.me();
    if(!user)return Response.json({error:"Unauthorized"},{status:401});
    if(user.role!=="admin")return Response.json({error:"Forbidden"},{status:403});
    const body=await req.json().catch(()=>({}));
    const apply=body?.mode==="apply";
    if(apply&&Deno.env.get("FUEL_SYNC_ENABLED")!=="true")return Response.json({error:"Fuel sync write gate disabled"},{status:403});
    if(body?.mode&& !["preview","apply"].includes(body.mode))return Response.json({error:"Invalid mode"},{status:400});
    const now=Date.now();
    const incoming=(await Promise.all([fetchSsb(fetch,now),fetchSweden(fetch,now)])).flat();
    const entity=base44.entities.FuelPrices;
    const read=row=>entity.filter({country:row.country,fuel:row.fuel,is_average:true},{sort:"-price_date",limit:200});
    const result=await syncNationalFuel({incoming,read,create:row=>entity.create(row),apply,now});
    return Response.json(result);
  }catch(error){return Response.json({status:"error",error:String(error?.message||error).slice(0,500)},{status:500})}
}
