"use strict";
// This isolated page has no SDK, tokens, account data, or network price calls.
// Only the checked flag of an existing local guest row can change.
const KEY="grensekurven-guest-list-v1",NAMES="grensekurven-guest-product-names-v1";
const byId=id=>document.getElementById(id);
const validText=(s,max)=>typeof s==="string"&&s.trim().length>0&&s.length<=max;
function read(){
 const raw=localStorage.getItem(KEY);
 const rows=raw===null?[]:JSON.parse(raw);
 if(!Array.isArray(rows)||rows.length>200||rows.some(r=>!r||!validText(r.id,240)||r.list_id!=="local-guest-list"||!validText(r.product_id,128)||!Number.isInteger(r.quantity)||r.quantity<1||r.quantity>99||(r.checked!==undefined&&typeof r.checked!=="boolean")||(r.product_id==="custom:manual"&&!validText(r.custom_name,80)))||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("Invalid list");
 return rows;
}
function names(){
 try{
  const data=JSON.parse(localStorage.getItem(NAMES)||"[]");
  return new Map(Array.isArray(data)?data.slice(0,200).filter(x=>Array.isArray(x)&&validText(x[0],128)&&validText(x[1],240)):[]);
 }catch{return new Map();}
}
function showError(message){byId("error").hidden=false;byId("error").textContent=message;}
function change(id,checked){
 try{
  const rows=read();
  if(!rows.some(r=>r.id===id))throw Error("Row removed");
  localStorage.setItem(KEY,JSON.stringify(rows.map(r=>r.id===id?{...r,checked}:r)));
  render();
 }catch{render();showError("Endringen ble ikke lagret. Kontroller listen før du prøver igjen.");}
}
function render(){
 const section=byId("rows");section.replaceChildren();byId("error").hidden=true;
 try{
  const rows=read(), labels=names(), done=rows.filter(r=>r.checked===true).length;
  byId("progress").textContent=done+" av "+rows.length+" handlet";
  if(!rows.length){section.textContent="Gjestelisten er tom.";return;}
  for(const row of [...rows].sort((a,b)=>Number(a.checked===true)-Number(b.checked===true))){
   if(byId("hide").checked&&row.checked===true)continue;
   const name=row.product_id==="custom:manual"?row.custom_name:labels.get(row.product_id)||"Lagret vare – navn ikke tilgjengelig";
   const article=document.createElement("article");if(row.checked===true)article.className="done";
   const label=document.createElement("label");label.className="check";
   const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.checked=row.checked===true;checkbox.setAttribute("aria-label","Handlet "+name);checkbox.addEventListener("change",()=>change(row.id,checkbox.checked));label.append(checkbox);
   const details=document.createElement("div"),title=document.createElement("strong"),amount=document.createElement("small");
   title.textContent=name;
   amount.textContent=Number.isFinite(row.desired_quantity)&&row.desired_quantity>0&&["kg","g","l","ml","stk"].includes(row.desired_unit)?row.desired_quantity+" "+row.desired_unit:row.quantity+(row.product_id==="custom:manual"?" stk":" pakke(r)");
   details.append(title,amount);article.append(label,details);section.append(article);
  }
 }catch{byId("progress").textContent="";showError("Kunne ikke lese gjestelisten. Ingen varer er endret.");}
}
byId("hide").addEventListener("change",render);
window.addEventListener("storage",e=>{if(e.key===KEY||e.key===NAMES||e.key===null)render();});
render();
async function prepare(){
 try{
  if(!("serviceWorker" in navigator))throw Error("Unavailable");
  const registration=await navigator.serviceWorker.register("./sw.js",{scope:"./"});
  if(!registration.active){
   await new Promise((resolve,reject)=>{
    const worker=registration.installing||registration.waiting;
    if(!worker){reject(Error("No worker"));return;}
    const check=()=>{if(worker.state==="activated")resolve();else if(worker.state==="redundant")reject(Error("Install failed"));};
    worker.addEventListener("statechange",check);check();
   });
  }
  byId("ready").textContent="Klar til bruk uten nett. Bokmerk denne siden.";
 }catch{byId("ready").textContent="Kunne ikke klargjøre offline-siden. Prøv igjen med nett.";}
}
prepare();