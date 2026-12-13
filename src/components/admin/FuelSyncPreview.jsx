import {useRef,useState} from "react";
import {base44} from "@/api/base44Client";
import {checkFuelPreview} from "@/lib/fuelPreviewResult";
const labels={create:"Ny pris",unchanged:"Uendret",skip_older:"Eldre – hoppet over",review_revision:"Prisavvik – må sjekkes",review_duplicate:"Duplikat – må sjekkes",review_source_conflict:"Kildeavvik – må sjekkes"};
export default function FuelSyncPreview(){
  const busyRef=useRef(false);
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState(null);
  const [error,setError]=useState("");
  const run=async()=>{
    if(busyRef.current)return;
    busyRef.current=true;setBusy(true);setError("");setResult(null);
    try{
      const response=await base44.functions.invoke("syncFuelPrices",{mode:"preview"});
      setResult(checkFuelPreview(response?.data));
    }catch(e){
      const status=e?.response?.status;
      const stage=e?.response?.data?.stage;
      const message=e?.response?.data?.error;
      setError([status?"HTTP "+status:null,stage?"Trinn: "+stage:null,typeof message==="string"?message:e?.message||"Ukjent feil"].filter(Boolean).join(" · ").slice(0,700));
    }finally{busyRef.current=false;setBusy(false)}
  };
  return <section className="mt-4 rounded-xl border border-[#E5E0D5] bg-white p-3">
    <h2 className="text-sm font-bold text-slate-900">Kontroll av drivstoffpriser</h2>
    <p className="mt-1 text-xs text-slate-600">Henter SSB og EU/ECB og sammenligner med databasen. Ingen priser lagres.</p>
    <button type="button" disabled={busy} onClick={run} className="mt-2 min-h-[44px] w-full rounded-xl bg-[#165D39] px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{busy?"Kontrollerer priser…":"Kontroller drivstoffpriser"}</button>
    {error&&<p role="alert" className="mt-2 break-words text-xs text-amber-800">{error}</p>}
    {result&&<div role="status" className="mt-3 space-y-2 text-xs text-slate-700">
      <p className="font-bold">{result.status==="ok"?"Kontroll fullført":"Avvik – må gjennomgås"}</p>
      <p>{result.plan.length} kontrollert · {result.plan.filter(p=>p.action==="unchanged").length} uendret · {result.plan.filter(p=>p.action==="create").length} nye kandidater</p>
      <p>0 lagret · ingen automatisk aktivering</p>
      {result.plan.map(({row,action})=><div key={row.country+row.fuel} className="flex justify-between gap-2 border-t border-[#E5E0D5] pt-2">
        <div className="min-w-0"><p className="font-semibold">{row.country==="NO"?"Norge":"Sverige"} · {row.fuel==="diesel"?"Diesel":"Bensin 95"}</p><p>{row.price_date} · {labels[action]}</p></div>
        <b className="shrink-0">{row.price.toLocaleString("nb-NO",{minimumFractionDigits:2,maximumFractionDigits:2})} {row.currency}/l</b>
      </div>)}
    </div>}
  </section>;
}
