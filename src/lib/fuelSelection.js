// One fuel selection per authenticated account and device, separate from groceries.
// Clear on logout or rejected session; migrate old tab-scoped selection on read.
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
  const key=PREFIX+userId;
  let current=null;
  try {const v=JSON.parse(localStorage.getItem(key));current=fuelSelection(v?.fuel,v?.liters)}catch{}
  if(current)return current;
  try {const v=JSON.parse(sessionStorage.getItem(key));const previous=fuelSelection(v?.fuel,v?.liters);
    if(previous)saveFuelSelection(userId,previous);
    return previous;
  }catch{return null}
}
export function saveFuelSelection(userId, selection) {
  if(!userId)return false;
  try{
    if(selection===null){localStorage.removeItem(PREFIX+userId);try{sessionStorage.removeItem(PREFIX+userId)}catch{}return true}
    const v=fuelSelection(selection?.fuel,selection?.liters);
    if(!v)return false;
    localStorage.setItem(PREFIX+userId,JSON.stringify(v));try{sessionStorage.removeItem(PREFIX+userId)}catch{}return true;
  }catch{return false}
}
export function clearFuelSelections(){
  for(const name of ["localStorage","sessionStorage"]){try{const storage=globalThis[name];const keys=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(PREFIX))keys.push(k)}
  keys.forEach(k=>storage.removeItem(k))}catch{}}
}
