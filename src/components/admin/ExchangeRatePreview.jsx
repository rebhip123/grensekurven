import { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { fmtDate } from "@/lib/pricing";
import { checkExchangePreview } from "@/lib/exchangePreviewResult";

const actions={create:"Ny kurs kan registreres",update:"Nyere kurs tilgjengelig",unchanged:"Lagret kurs er lik"};

export default function ExchangeRatePreview(){
  const busyRef=useRef(false);
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState(null);
  const [error,setError]=useState("");
  const check=async()=>{
    if(busyRef.current)return;
    busyRef.current=true;setBusy(true);setResult(null);setError("");
    try{
      const response=await base44.functions.invoke("previewExchangeRate",{mode:"preview"});
      setResult(checkExchangePreview(response?.data));
    }catch(e){
      setError(String(e?.response?.data?.error||e?.message||"Ukjent feil").slice(0,400));
    }finally{busyRef.current=false;setBusy(false);}
  };
  return <div className="mt-3 border-t border-[#E5E0D5] pt-3">
    <button type="button" onClick={check} disabled={busy} className="min-h-[44px] w-full rounded-xl border border-[#165D39] px-3 py-2 text-sm font-bold text-[#165D39] disabled:opacity-50">
      {busy?"Kontrollerer kurs…":"Kontroller kurs uten å lagre"}
    </button>
    {result&&<div role="status" className="mt-2 space-y-1 text-xs text-slate-700">
      <p className="font-semibold">{actions[result.action]}</p>
      <p>100 SEK = {result.rate.toLocaleString("nb-NO",{minimumFractionDigits:2,maximumFractionDigits:4})} NOK · {fmtDate(result.rate_date)}</p>
      <p>Ingen kurs lagret.</p>
    </div>}
    {error&&<p role="alert" className="mt-2 break-words text-xs text-amber-800">Kontroll stoppet: {error}. Ingen kurs lagret av kontrollen.</p>}
  </div>;
}
