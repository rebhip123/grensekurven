import {useRef,useState} from "react";
import {Link} from "react-router-dom";
import {base44} from "@/api/base44Client";
import {loadPriceMonitor,latestSourceLog} from "@/lib/priceMonitor";
const LOG_LABEL={ok:"OK",partial:"Delvis",error:"Feil",not_configured:"Ikke konfigurert",unknown:"Uavklart"};
export default function PriceMonitorAdmin({logs=[]}){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const lock=useRef(false);
 async function read(){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError(false);setData(null);
  try{setData(await loadPriceMonitor(base44.entities));}
  catch{setError(true);}
  finally{lock.current=false;setBusy(false);}
 }
 return <section aria-label="Prisovervåking" className="mt-6 rounded-2xl border border-[#E5E0D5] bg-white p-3">
  <h2 className="text-sm font-bold">Prisovervåking · Sverige</h2>
  <p className="mt-1 text-xs text-slate-600">Lesekontroll av eksisterende godkjente varepar. Ingen priser endres eller hentes fra butikker.</p>
  <button type="button" disabled={busy} onClick={read} className="mt-2 min-h-[44px] rounded-lg border px-3 text-sm font-semibold text-[#165D39] disabled:opacity-50">{busy?"Kontrollerer …":"Kontroller prisdekning"}</button>
  {error&&<p role="alert" className="mt-2 text-sm text-red-700">Kunne ikke fullføre kontrollen. Ingen delresultater vises. Prøv igjen.</p>}
  {data&&<>
   <p className="mt-2 text-xs text-slate-600">Kontroll av {data.approvedPairs} varepar · {new Date(data.asOf).toLocaleString("nb-NO",{timeZone:"Europe/Oslo"})}</p>
   <div className="mt-2 grid grid-cols-2 gap-2">
    {[[data.both,"Nyere standardpris i begge land"],[data.noOnly,"Nyere norsk, mangler svensk"],[data.atRisk,"Svensk grunnlag faller bort innen 3 døgn"],[data.seOnly+data.neither,"Mangler nyere norsk standardpris"]].map(([n,label])=><div key={label} className="min-w-0 rounded-lg bg-[#F9F7F2] p-2"><p className="text-lg font-bold">{n}</p><p className="text-xs">{label}</p></div>)}
   </div>
   <p className="mt-2 text-xs text-slate-600">Konservativ dekning: gyldige, nyere standardpakkepriser uten vilkår eller pant. Ikke antall bekreftede besparelser. Forutsetter ingen ny pris i neste 3 døgn. {data.excludedApproved>0&&`Utelatt ${data.excludedApproved} koblinger med ugyldig varegrunnlag.`}</p>
   <details className="mt-2"><summary className="min-h-[44px] cursor-pointer py-3 text-sm font-semibold">Svenske kilder · prisalder</summary>
    <p className="text-xs text-slate-600">Kun prisposter for godkjente varepar. Kontrolltid er ikke bevis på vellykket synk; se synkroniseringsloggen.</p>
    {data.sources.map(s=>{const log=latestSourceLog(logs,s.source);return <div key={s.source} className="mt-2 border-t pt-2 text-xs break-words"><p className="font-bold">{s.source} · {s.total} poster</p><p>{s.fresh} nyere · {s.guided} veiledende · {s.missing} ikke gjeldende/udokumenterte</p><p>{s.checkedToday} kontrollert i dag · {s.expired} utløpt · {s.expiresSoon} utløper innen 3 døgn</p><p>{log?`Siste viste logg: ${LOG_LABEL[log.status]} · ${new Date(log.date).toLocaleString("nb-NO",{timeZone:"Europe/Oslo"})}${log.old?" · eldre enn 2 døgn":""}`:"Ingen logg i siste 15 poster"}</p></div>;})}
   </details>
   <details className="mt-2"><summary className="min-h-[44px] cursor-pointer py-3 text-sm font-semibold">Prioritert svensk kontrollkø ({data.queueTotal})</summary>
    <p className="text-xs text-slate-600">{data.queueCounts.missing} uten nyere svensk prispost · {data.queueCounts.soon} snart utdatert standardpris · {data.queueCounts.review} nyere prispost med annet grunnlag. Viser inntil 50 varer, ingen automatisk import. Tidligere produktlenker er kun for manuell kontroll; gjenbruksrett er ikke bekreftet.</p>
    {data.queue.map(p=><div key={p.id} className="mt-2 border-t pt-2 text-xs"><Link className="font-semibold text-[#165D39] underline break-words" to={`/produkt/${p.id}`}>{[p.brand,p.name,p.packageLabel].filter(Boolean).join(" · ")}</Link><p>{p.reason==="missing"?"Mangler nyere svensk prispost":p.reason==="soon"?"Trenger ny kontroll innen 3 døgn":"Nyere prispost – kontroller vilkår eller prisgrunnlag"} · {p.pairs} varepar</p>{p.reviewLink&&<a href={p.reviewLink.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center text-[#165D39] underline">{p.reviewLink.label}</a>}</div>)}
   </details>
  </>}
 </section>;
}
