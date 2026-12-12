import { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Camera } from "lucide-react";

const AREAS = { SE: ["Nordby","Strömstad","Skee","Töcksfors","Charlottenberg"], NO: ["Halden","Svinesund","Ørje"] };
const FUELS = [{ key:"bensin95", label:"Bensin 95" }, { key:"diesel",label:"Diesel" }];
function localNow() {
  const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset());
  return d.toISOString().slice(0,16);
}

export default function FuelReportForm({ onClose, initialFuel="bensin95", initialCountry="SE", observation=null }) {
  const [country,setCountry]=useState(observation?.country || initialCountry);
  const [fuel,setFuel]=useState(observation?.fuel || initialFuel);
  const [area,setArea]=useState("");
  const [station,setStation]=useState(observation?.station_or_area || "");
  const [price,setPrice]=useState(observation ? String(observation.price).replace(".",",") : "");
  const [customTime,setCustomTime]=useState(false);
  const [observedAt,setObservedAt]=useState(localNow);
  const [seen,setSeen]=useState(false);
  const [photo,setPhoto]=useState(null);
  const [busy,setBusy]=useState(false);
  const [warning,setWarning]=useState(null);
  const [error,setError]=useState(null);
  const [done,setDone]=useState(false);
  const lock=useRef(false);
  const upload=useRef(null);
  const currency=country==="SE"?"SEK":"NOK";
  const inputCls="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2.5 text-sm text-slate-900";
  const labelCls="block text-xs font-semibold text-slate-700";
  const reset=()=>{setSeen(false);setWarning(null);setError(null);};
  function changeCountry(c) { if(c===country)return;setCountry(c);setArea("");setStation("");setPrice("");reset(); }
  const send=async(force=false)=>{
    if(lock.current || done)return;
    const p=Number(price.trim().replace(",","."));
    const stationText=[station.trim(),area].filter(Boolean).join(", ");
    const time=customTime?new Date(observedAt):new Date();
    const now=Date.now();
    if(!/^\d+(?:[,.]\d{1,2})?$/.test(price.trim()) || !Number.isFinite(p) || p<10 || p>(fuel==="diesel"?45:40)){
      setError("Oppgi en gyldig literpris med maks to desimaler.");return;
    }
    if(!station.trim() || stationText.length>100){setError("Oppgi stasjon og område (maks 100 tegn).");return;}
    if(!Number.isFinite(time.getTime()) || time.getTime()>now || now-time.getTime()>7*86400000){setError("Velg et tidspunkt i løpet av de siste 7 dagene.");return;}
    if(!seen){setError("Bekreft at du selv har observert prisen.");return;}
    lock.current=true;setBusy(true);setError(null);
    try {
      let photoUri=null;
      if(photo){
        if(!upload.current || upload.current.file!==photo){
          const up=await base44.integrations.Core.UploadPrivateFile({file:photo});
          if(!up?.file_uri)throw new Error("Bildet kunne ikke lastes opp.");
          upload.current={file:photo,uri:up.file_uri};
        }
        photoUri=upload.current.uri;
      }
      const res=await base44.functions.invoke("submitFuelReport",{country,fuel,station_or_area:stationText,price:p,observed_at:time.toISOString(),photo_uri:photoUri,force:force===true});
      if(res.data?.status==="warning"){setWarning(res.data.message);return;}
      if(res.data?.status!=="ok")throw new Error(res.data?.error || "Innsendingen ble ikke bekreftet.");
      setWarning(null);setDone(true);
    } catch(e){setError(e?.response?.data?.error || e?.message || "Innsendingen feilet.");}
    finally{lock.current=false;setBusy(false);}
  };
  return <Dialog open onOpenChange={o=>{if(!o&&!busy)onClose();}}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-md">
      <DialogHeader><DialogTitle>{observation?"Oppdater pumpepris":"Rapporter lokal pris"}</DialogTitle></DialogHeader>
      {done?<div className="space-y-3"><p role="status" className="rounded-lg bg-[#E7F2EC] p-3 text-sm text-[#165D39]">Takk! Prisen venter på godkjenning.</p><button className="w-full rounded-full bg-[#165D39] py-3 text-sm font-bold text-white" onClick={onClose}>Ferdig</button></div>:
      <div className="space-y-3">
        <fieldset disabled={busy||!!warning} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className={labelCls}>Land<select className={inputCls} value={country} onChange={e=>changeCountry(e.target.value)}><option value="SE">🇸🇪 Sverige</option><option value="NO">🇳🇴 Norge</option></select></label>
            <label className={labelCls}>Drivstoff<select className={inputCls} value={fuel} onChange={e=>{setFuel(e.target.value);setPrice("");reset();}}>{FUELS.map(f=><option key={f.key} value={f.key}>{f.label}</option>)}</select></label>
          </div>
          {!observation && <label className={labelCls}>Område (valgfritt)<select className={inputCls} value={area} onChange={e=>{setArea(e.target.value);reset();}}><option value="">Velg område</option>{AREAS[country].map(a=><option key={a} value={a}>{a}</option>)}</select></label>}
          <label className={labelCls}>Stasjon{!area?" og område":""}<input className={inputCls} maxLength={100} value={station} onChange={e=>{setStation(e.target.value);reset();}} placeholder={area?"Stasjonsnavn":"Stasjonsnavn, sted"} /></label>
          <label className={labelCls}>Pris ({currency}/liter)<input className={inputCls+" text-lg font-bold"} inputMode="decimal" value={price} onChange={e=>{setPrice(e.target.value);reset();}} placeholder="0,00" /></label>
          <div className="flex items-center justify-between gap-2 text-xs"><span>Observert: {customTime?"velg tidspunkt":"nå"}</span><button type="button" className="font-semibold text-[#165D39] underline" onClick={()=>{setCustomTime(v=>!v);setObservedAt(localNow());reset();}}>{customTime?"Bruk nå":"Endre tid"}</button></div>
          {customTime&&<input aria-label="Observasjonstidspunkt" className={inputCls} type="datetime-local" value={observedAt} max={localNow()} onChange={e=>{setObservedAt(e.target.value);reset();}} />}
          <label className="flex items-center gap-2 rounded-lg border border-[#E5E0D5] px-3 py-2 text-xs text-slate-600"><Camera size={16}/><span className="min-w-0 truncate">{photo?photo.name:"Bilde (valgfritt, kun for administrator)"}</span><input type="file" accept="image/*" className="sr-only" onChange={e=>{const f=e.target.files?.[0];if(f&&f.size>5*1024*1024){setError("Bildet kan være maks 5 MB.");setPhoto(null);}else{setPhoto(f||null);setError(null);}}}/></label>
          <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" checked={seen} onChange={e=>{setSeen(e.target.checked);setError(null);}} className="mt-0.5 accent-[#165D39]"/>Jeg har selv sett denne ordinære pumpeprisen (uten medlemsrabatt).</label>
        </fieldset>
        {warning&&<div role="alert" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{warning}</div>}
        {error&&<p role="alert" className="text-xs text-red-700">{error}</p>}
        <button disabled={busy||!seen} onClick={()=>send(!!warning)} className="flex w-full items-center justify-center gap-2 rounded-full bg-[#165D39] py-3 text-sm font-bold text-white disabled:opacity-50">{busy&&<Loader2 size={15} className="animate-spin"/>}{warning?"Send likevel":"Send pris"}</button>
        {warning&&<button disabled={busy} className="w-full text-xs underline" onClick={()=>setWarning(null)}>Tilbake</button>}
      </div>}
    </DialogContent>
  </Dialog>;
}
