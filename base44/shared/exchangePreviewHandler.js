import { readNbRate, ratePlan } from "./exchangeSafety.js";

// The recovered safety checks are deliberately independent of the existing
// daily writer. No write adapter or apply mode is reachable from here.
export async function handleExchangePreview(req,{createClientFromRequest,readRate=readNbRate,clock=Date.now}){
  let stage="auth";
  try {
    const client=createClientFromRequest(req);
    const user=await client.auth.me().catch(error=>{
      if(error?.status===401||error?.response?.status===401)return null;
      throw error;
    });
    if(!user)return Response.json({error:"Unauthorized"},{status:401});
    if(user.role!=="admin")return Response.json({error:"Forbidden"},{status:403});
    stage="request";
    let body;
    try{body=req.body===null?{}:await req.json();}
    catch{return Response.json({error:"Invalid JSON"},{status:400});}
    if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid request"},{status:400});
    if(body.mode==="apply")return Response.json({error:"Exchange check is preview only; writes disabled"},{status:403});
    if(body.mode!==undefined&&body.mode!=="preview")return Response.json({error:"Invalid mode"},{status:400});
    stage="source";
    const incoming=await readRate(fetch,clock());
    stage="database";
    const rows=await client.entities.ExchangeRates.filter({currency:"SEK"},{sort:"-rate_date",limit:2});
    let plan;
    try{plan=ratePlan(incoming,rows);}
    catch(error){return Response.json({status:"review_required",mode:"preview",error:String(error?.message||error).slice(0,300)},{status:409});}
    return Response.json({status:"ok",mode:"preview",action:plan.action,currency:incoming.currency,rate:incoming.rate,rate_date:incoming.rate_date,source:incoming.source});
  }catch(error){
    console.error("[exchange-preview] failed at",stage);
    return Response.json({status:"error",mode:"preview",stage,error:stage==="auth"?"Authentication failed":String(error?.message||error).slice(0,300)},{status:500});
  }
}
