// One fuel selection per authenticated account and browser tab, separate from groceries.
const PREFIX="grensekurven-fuel:";
export function fuelSelection(fuel, liters) {
  if (!["bensin95","diesel"].includes(fuel)) return null;
  if (typeof liters!=="number" && typeof liters!=="string") return null;
  const raw=String(liters).trim().replace(",",".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const amount=Number(raw);
  return Number.isFinite(amount)&&amount>=1&&amount<=200 ? {fuel,liters:amount}:null;
}
export function fuelSelectionFromSearch(search) {
  const p=new URLSearchParams(search);
  if(p.getAll("fuel").length!==1||p.getAll("liters").length!==1)return null;
  return fuelSelection(p.get("fuel"),p.get("liters"));
}
export function fuelSelectionPath(path, selection) {
  const checked=fuelSelection(selection?.fuel,selection?.liters);
  if(!checked||!["/handleliste","/drivstoff"].includes(path))return null;
  return path+"?"+new URLSearchParams({fuel:checked.fuel,liters:String(checked.liters)});
}
export function readFuelSelection(userId) {
  if(!userId)return null;
  try {const v=JSON.parse(sessionStorage.getItem(PREFIX+userId));return fuelSelection(v?.fuel,v?.liters)}catch{return null}
}
export function saveFuelSelection(userId, selection) {
  if(!userId)return false;
  try{
    if(selection===null){sessionStorage.removeItem(PREFIX+userId);return true}
    const v=fuelSelection(selection?.fuel,selection?.liters);
    if(!v)return false;
    sessionStorage.setItem(PREFIX+userId,JSON.stringify(v));return true;
  }catch{return false}
}
export function clearFuelSelections(){
  try{const keys=[];for(let i=0;i<sessionStorage.length;i++){const k=sessionStorage.key(i);if(k?.startsWith(PREFIX))keys.push(k)}
  keys.forEach(k=>sessionStorage.removeItem(k))}catch{}
}
