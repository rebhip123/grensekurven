// Service-role writes are permitted only after both ownership checks.
// No client-supplied owner, arbitrary patch, or reassignment.
const fail=(status,error)=>({status,body:{error}});
const ok=item=>({status:200,body:{item}});
const idOk=v=>typeof v==="string" && v.length>0 && v.length<=200;
const own=(row,user)=>row && row.created_by_id===user.id;
// Base44 stamps service-role creations with its own creator metadata.
// Explicit ownership is set by this server only; legacy rows use their original creator.
const ownItem=(row,user)=>row && (row.owner_user_id ?? row.created_by_id)===user.id;
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const editable=new Set(["quantity","desired_quantity","desired_unit","personal_no_price","personal_no_price_recorded_at"]);
function fields(input,creating,now){
  const out={};
  if(creating||has(input,"quantity")){
    if(!Number.isInteger(input.quantity)||input.quantity<1||input.quantity>99)return null;
    out.quantity=input.quantity;
  }
  if(has(input,"desired_quantity")){
    const v=input.desired_quantity;
    if(v!==null && (typeof v!=="number"||!Number.isFinite(v)||v<=0))return null;
    out.desired_quantity=v;
  }
  if(has(input,"desired_unit")){
    const v=input.desired_unit;
    if(v!==null && !["kg","g","l","liter","ml","cl","dl","hg","stk","st"].includes(v))return null;
    out.desired_unit=v;
  }
  if(has(input,"personal_no_price")){
    const v=input.personal_no_price;
    if(v!==null && (typeof v!=="number"||!Number.isFinite(v)||v<=0||v>=100000))return null;
    out.personal_no_price=v;
    out.personal_no_price_recorded_at=v===null?null:now().toISOString();
  }else if(has(input,"personal_no_price_recorded_at"))return null;
  return out;
}
export async function writeShoppingItem({user,body,entities,now=()=>new Date()}){
  if(!user?.id)return fail(401,"Du må være innlogget.");
  if(!body || !["create","update","delete"].includes(body.action))return fail(400,"Ugyldig handling.");
  const creating=body.action==="create";
  const input=body.fields;
  if(body.action!=="delete" && (!input||typeof input!=="object"||Array.isArray(input)))return fail(400,"Ugyldige felt.");
  let item=null;
  if(!creating){
    if(!idOk(body.id))return fail(400,"Ugyldig vare.");
    item=await entities.ShoppingListItems.get(body.id);
    if(!ownItem(item,user))return fail(404,"Varen finnes ikke.");
  }
  const listId=creating?input.list_id:item.list_id;
  if(!idOk(listId))return fail(400,"Ugyldig liste.");
  const list=await entities.ShoppingLists.get(listId);
  if(!own(list,user))return fail(404,"Listen finnes ikke.");
  if(body.action==="delete"){
    await entities.ShoppingListItems.delete(item.id);
    return ok(null);
  }
  for(const k of Object.keys(input)){
    if(editable.has(k))continue;
    if(k==="list_id" && (creating||input[k]===item.list_id))continue;
    if(k==="product_id" && (creating||input[k]===item.product_id))continue;
    return fail(400,"Feltet kan ikke endres.");
  }
  const patch=fields(input,creating,now);
  if(!patch)return fail(400,"Ugyldig mengde eller pris.");
  if(creating){
    if(!idOk(input.product_id))return fail(400,"Ugyldig produkt.");
    const product=await entities.Products.get(input.product_id);
    if(!product)return fail(404,"Produktet finnes ikke.");
    return ok(await entities.ShoppingListItems.create({...patch,list_id:list.id,product_id:product.id,owner_user_id:user.id}));
  }
  if(!Object.keys(patch).length)return fail(400,"Ingen endring.");
  return ok(await entities.ShoppingListItems.update(item.id,patch));
}
