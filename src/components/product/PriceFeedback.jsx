import {useState,useRef} from "react";
import {Link} from "react-router-dom";
import {base44} from "@/api/base44Client";
import {useAuth} from "@/lib/AuthContext";
import {FEEDBACK_REASONS} from "../../../base44/shared/groceryPriceFeedback.js";

export default function PriceFeedback({prices}) {
  const {isAuthenticated}=useAuth();
  const available=[...new Map(prices.filter(o=>o?.id && o.is_current===true && !o.is_demo && !o.is_sample && o.store_id && ["SEK","NOK"].includes(o.currency)).map(o=>[o.id,o])).values()];
  const [selected,setSelected]=useState("");
  const [reason,setReason]=useState("wrong_price");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const observation=available.find(o=>o.id===selected)||available[0];
  if(!available.length) return null;
  async function send(e) {
    e.preventDefault();
    if(lock.current||!observation||!isAuthenticated)return;
    lock.current=true;setBusy(true);setMessage("");
    try {
      const response=await base44.functions.invoke("submitGroceryPriceFeedback",{observation_id:observation.id,reason});
      if(!["ok","already_reported"].includes(response.data?.status))throw Error("Ubekreftet svar");
      setMessage(response.data.status==="already_reported"?"Du har allerede meldt fra om denne prisen.":"Takk! Rapporten blir kontrollert.");
    }catch {setMessage("Kunne ikke sende rapporten. Prøv igjen senere.");}
    finally {lock.current=false;setBusy(false);}
  }
  return <details className="mt-1">
    <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center rounded px-1 text-xs font-medium text-slate-600 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] [&::-webkit-details-marker]:hidden" aria-label="Feil pris? Åpne rapportskjema">Feil pris?</summary>
    {!isAuthenticated ? <p className="rounded-xl border border-[#E5E0D5] bg-white p-3 text-sm text-slate-600"><Link to="/login" className="font-semibold text-[#165D39] underline">Logg inn</Link> for å melde fra.</p> :
    <form onSubmit={send} className="space-y-2 rounded-xl border border-[#E5E0D5] bg-white p-3 text-sm">
      <label className="block">Prispost
        <select disabled={busy} value={observation?.id||""} onChange={e=>{setSelected(e.target.value);setMessage("");}} className="mt-1 block min-h-[44px] w-full rounded-lg border p-2">
          {available.map(o=><option key={o.id} value={o.id}>{o.store_name||"Butikk"} · {o.currency} {o.price} ({o.price_basis==="bundle"?"flerkjøp":o.price_basis==="unit"?"enhetspris":o.price_basis==="package"?"pakkepris":"ukjent prisgrunnlag"})</option>)}
        </select>
      </label>
      <label className="block">Hva er feil?
        <select disabled={busy} value={reason} onChange={e=>{setReason(e.target.value);setMessage("");}} className="mt-1 block min-h-[44px] w-full rounded-lg border p-2">
          {Object.entries(FEEDBACK_REASONS).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <button type="submit" disabled={busy} className="min-h-[44px] rounded-lg bg-[#165D39] px-4 font-semibold text-white disabled:opacity-50">{busy?"Sender …":"Send rapport"}</button>
      <p className="text-xs text-slate-600">Rapporten kontrolleres før en pris eventuelt endres.</p>
      {message&&<p role="status">{message}</p>}
    </form>}
  </details>;
}
