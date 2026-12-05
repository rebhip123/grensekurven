import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { writeShoppingItem } from "../../shared/shoppingItemWrite.js";

export default async function(req){
  if(req.method!=="POST")return Response.json({error:"Method not allowed"},{status:405,headers:{Allow:"POST"}});
  try{
    const base44=createClientFromRequest(req);
    const user=await base44.auth.me().catch(e=>e?.status===401?null:Promise.reject(e));
    if(!user?.id)return Response.json({error:"Du må være innlogget."},{status:401});
    const result=await writeShoppingItem({user,body:await req.json().catch(()=>null),entities:base44.asServiceRole.entities});
    return Response.json(result.body,{status:result.status});
  }catch(error){
    if(error?.status===404||error?.response?.status===404)return Response.json({error:"Listen eller varen finnes ikke."},{status:404});
    return Response.json({error:"Kunne ikke lagre handlelistevaren."},{status:500});
  }
}
