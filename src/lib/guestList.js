import { CUSTOM_PRODUCT_ID, normalizeCustomName } from "./customShoppingItem.js";
// Local-only guest shopping: never forward private entity operations.
export const GUEST_KEY = "grensekurven-guest-list-v1";
export const GUEST_USER = "local-guest";
export const GUEST_LIST = "local-guest-list";
const list = {id:GUEST_LIST,created_by_id:GUEST_USER,name:"Min handleliste",destination_country:"SE"};
const fields = ["id","list_id","product_id","quantity","checked","desired_quantity","desired_unit","personal_no_price","personal_no_price_recorded_at","personal_se_price","personal_se_price_recorded_at","personal_se_price_includes_pant","custom_name"];
function clean(row){
 if(!row || typeof row.id!=="string" || !row.id || row.list_id!==GUEST_LIST || typeof row.product_id!=="string" || !row.product_id || row.product_id.length>128 || !Number.isInteger(row.quantity) || row.quantity<1 || row.quantity>99)throw Error("Ugyldig lokal vare");
 const result=Object.fromEntries(fields.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));
 if(row.product_id===CUSTOM_PRODUCT_ID){
  result.custom_name=normalizeCustomName(result.custom_name);
  if(!result.custom_name)throw Error("Ugyldig varenavn");
  if(result.desired_quantity!=null||result.desired_unit!=null||result.personal_no_price!=null||result.personal_se_price!=null||result.personal_se_price_includes_pant!=null)throw Error("Egne varer har ikke prisgrunnlag");
 }else if(result.custom_name!=null)throw Error("Ugyldig egen vare");
 if(result.checked!==undefined && typeof result.checked!=="boolean")throw Error("Ugyldig avkryssing");
 for(const k of ["desired_quantity","personal_no_price","personal_se_price"])if(result[k]!=null&&(!Number.isFinite(result[k])||result[k]<=0))throw Error("Ugyldig mengde eller pris");
 if(result.desired_unit!=null&&!["kg","g","l","ml","stk"].includes(result.desired_unit))throw Error("Ugyldig enhet");
 if(result.personal_no_price!=null&&result.personal_no_price>=100000)throw Error("Ugyldig egenpris");
 if(result.personal_se_price!=null&&result.personal_se_price>=100000)throw Error("Ugyldig egenpris");
 if(result.personal_no_price_recorded_at!=null&&typeof result.personal_no_price_recorded_at!=="string")throw Error("Ugyldig dato");
 if(result.personal_se_price_recorded_at!=null&&typeof result.personal_se_price_recorded_at!=="string")throw Error("Ugyldig dato");
 if(result.personal_se_price_includes_pant!=null&&typeof result.personal_se_price_includes_pant!=="boolean")throw Error("Ugyldig pantvalg");
 return result;
}
export function guestEntities(publicEntities, storage, makeId=()=>crypto.randomUUID()){
 const local=()=>storage??globalThis.localStorage;
 const read=()=>{
  const raw=local().getItem(GUEST_KEY);
  if(raw===null)return [];
  const rows=JSON.parse(raw);
  if(!Array.isArray(rows)||rows.length>200)throw Error("Ugyldig lokal handleliste");
  const cleanRows=rows.map(clean);
  if(new Set(cleanRows.map(r=>r.id)).size!==cleanRows.length)throw Error("Duplisert lokal rad");
  return cleanRows;
 };
 const save=rows=>{if(rows.length>200)throw Error("Handlelisten er full");local().setItem(GUEST_KEY,JSON.stringify(rows.map(clean)));};
 const filter=(rows,query={},options={})=>{
  const matching=rows.filter(row=>Object.entries(query).every(([k,v])=>row[k]===v));
  const start=Number(options.cursor||0),limit=options.limit||100;
  return {items:matching.slice(start,start+limit),has_more:start+limit<matching.length,next_cursor:start+limit<matching.length?String(start+limit):null};
 };
 return {
  Products:publicEntities.Products,PriceObservations:publicEntities.PriceObservations,ProductMatches:publicEntities.ProductMatches,ExchangeRates:publicEntities.ExchangeRates,
  ShoppingLists:{async filter(query,options){return filter([{...list}],query,options)},async create(){return {...list}}},
  ShoppingListItems:{
   async filter(query,options){return filter(read(),query,options)},
   async create(input){const rows=read();const row=clean({...input,id:makeId(),list_id:GUEST_LIST});if(rows.some(r=>r.id===row.id))throw Error("Duplisert lokal rad");save([...rows,row]);return row;},
   async update(id,patch){const rows=read();const old=rows.find(r=>r.id===id);if(!old)throw Error("Varen finnes ikke");const row=clean({...old,...patch,id:old.id,list_id:old.list_id,product_id:old.product_id});save(rows.map(r=>r.id===id?row:r));return row;},
   async delete(id){save(read().filter(r=>r.id!==id));}
  }
 };
}
