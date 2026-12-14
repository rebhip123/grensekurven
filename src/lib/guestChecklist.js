// Names only; no price, account list, or personal reference data is cached.
const KEY="grensekurven-guest-product-names-v1";
const validId=id=>typeof id==="string"&&id.length>0&&id.length<=128&&id!=="custom:manual";
const validName=name=>typeof name==="string"&&name.trim().length>0&&name.length<=240;
export function readGuestNames(storage=globalThis.localStorage){
  try {
    const rows=JSON.parse(storage.getItem(KEY)||"[]");
    if(!Array.isArray(rows))return {};
    return Object.fromEntries(rows.slice(0,200).filter(x=>Array.isArray(x)&&validId(x[0])&&validName(x[1])));
  }catch{return {};}
}
export function rememberGuestNames(items, products, storage=globalThis.localStorage){
  try {
    const old=readGuestNames(storage);
    const ids=[...new Set(items.map(i=>i.product_id).filter(validId))].slice(0,200);
    const pairs=ids.map(id=>[id,products[id]?.name??(Object.hasOwn(old,id)?old[id]:null)]).filter(x=>validName(x[1]));
    storage.setItem(KEY,JSON.stringify(pairs));
  }catch{/* The checklist must work even if its optional name cache fails. */}
}
export function guestChecklistRows(items,names){
  return items.map(item=>({item,custom:item.product_id==="custom:manual",offline:true,name:item.product_id==="custom:manual"?item.custom_name:(Object.hasOwn(names,item.product_id)?names[item.product_id]:"Lagret vare – navn ikke tilgjengelig"),cmp:{status:"missing"},noCost:null,seCost:null,noReferenceCost:null,seReferenceCost:null}));
}
