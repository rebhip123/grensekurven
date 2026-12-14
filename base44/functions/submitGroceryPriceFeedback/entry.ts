import {createClientFromRequest} from "npm:@base44/sdk@0.8.54";
import {submitGroceryPriceFeedback} from "../../shared/groceryPriceFeedback.js";
export default async function(req) {
  try {
    if(req.method!=="POST") return Response.json({error:"Ugyldig metode."},{status:405});
    const base44=createClientFromRequest(req);
    const user=await base44.auth.me().catch(e=>e?.status===401?null:Promise.reject(e));
    if(!user) return Response.json({error:"Logg inn for å melde fra."},{status:401});
    const raw=await req.text();
    if(raw.length>2048) return Response.json({error:"Ugyldig forespørsel."},{status:400});
    let body;
    try {body=JSON.parse(raw);} catch {return Response.json({error:"Ugyldig forespørsel."},{status:400});}
    const result=await submitGroceryPriceFeedback({user,body,
      reports:base44.asServiceRole.entities.GroceryPriceFeedback,
      observations:base44.asServiceRole.entities.PriceObservations});
    return Response.json(result.body,{status:result.httpStatus});
  } catch {
    return Response.json({error:"Kunne ikke registrere rapporten."},{status:500});
  }
}
