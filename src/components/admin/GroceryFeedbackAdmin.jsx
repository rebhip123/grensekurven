import {useEffect,useState,useRef} from "react";
import {base44} from "@/api/base44Client";
import {FEEDBACK_REASONS} from "../../../base44/shared/groceryPriceFeedback.js";
export default function GroceryFeedbackAdmin(){
 const [rows,setRows]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const load=async()=>{
   try {
     const page=await base44.entities.GroceryPriceFeedback.filter({status:"pending"},{sort:"-created_date",limit:30});
     if(!Array.isArray(page?.items))throw Error("Ugyldig svar");
     setRows(page.items);setError("");
   }catch{setError("Kunne ikke hente rapporter.");}
 };
 useEffect(()=>{load();},[]);
 const review=async(id)=>{
   if(lock.current)return;
   lock.current=true;setBusy(true);setError("");
   try{await base44.entities.GroceryPriceFeedback.update(id,{status:"reviewed",reviewed_at:new Date().toISOString()});await load();}
   catch{setError("Kunne ikke bekrefte behandlingen.");}
   finally{lock.current=false;setBusy(false);}
 };
 return <section className="mt-6">
  <h2 className="text-sm font-bold text-slate-900">Meldinger om feil varepris</h2>
  <p className="mt-1 text-xs text-slate-600">Inntil 30 ventende rapporter. Behandling endrer ikke offentlige priser. Kontroller original prispost separat.</p>
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  <button type="button" onClick={load} disabled={busy} className="min-h-[44px] text-sm font-semibold text-[#165D39]">Oppdater rapportliste</button>
  {rows?.length===0&&<p className="text-sm text-slate-600">Ingen ventende rapporter.</p>}
  {rows?.map(r=><div key={r.id} className="mt-2 rounded-xl border bg-white p-3 text-sm">
   <p className="font-semibold">{FEEDBACK_REASONS[r.reason]||"Ukjent årsak"}</p>
   <p>{r.store_name||r.store_id} · {r.reported_price} {r.currency} · {r.price_basis}</p>
   <LinkToProduct id={r.product_id}/>
   <p className="break-all text-xs text-slate-600">Pris-ID: {r.observation_id}</p>
   <p className="text-xs text-slate-600">Kontrolltid ved rapport: {r.confirmed_at_snapshot||"ukjent"}</p>
   <button type="button" disabled={busy} onClick={()=>review(r.id)} className="mt-1 min-h-[44px] rounded-lg border px-3 font-semibold text-[#165D39]">Marker som behandlet</button>
  </div>)}
 </section>;
}
function LinkToProduct({id}){return <a href={"/produkt/"+encodeURIComponent(id)} className="text-sm font-semibold text-[#165D39] underline">Åpne varen</a>;}
