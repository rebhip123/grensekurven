import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { fuelSelectionFromSearch, fuelSelectionPath, readFuelSelection, saveFuelSelection } from "@/lib/fuelSelection";
import { Fuel } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { nationalPrice, nationalEstimate, sourceInfo, fuelPeriodLabel } from "@/lib/fuelView";
import { tripEstimate } from "@/lib/tripEstimate";
import { formatKr } from "@/lib/pricing";

function numberInput(raw, emptyZero=false) {
  const text=String(raw).trim();
  if (emptyZero && text==="") return 0;
  return /^\d+(?:[,.]\d{1,2})?$/.test(text) ? Number(text.replace(",",".")) : NaN;
}
const signed = n => (n<0 ? "−" : n>0 ? "+" : "") + formatKr(Math.abs(n));
const inputCls="min-w-0 w-full rounded-lg border border-[#E5E0D5] bg-white px-2 py-2 text-sm text-slate-900";

function TripControls({ groceries, totalRows, rate: listRate, selection }) {
  const {fuel,liters}=selection;
  const [fallbackRate,setFallbackRate]=useState(null);
  useEffect(()=>{if(listRate)return;let active=true; base44.entities.ExchangeRates.filter({currency:"SEK"},{sort:"-rate_date",limit:1}).then(r=>{if(active)setFallbackRate((Array.isArray(r)?r:r.items)?.[0]||null)}).catch(()=>{});return()=>{active=false}},[listRate]);
  const rate=listRate||fallbackRate;
  const [extra,setExtra]=useState("");
  const [data,setData]=useState(null);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    Promise.all(["NO","SE"].map(country=>base44.entities.FuelPrices.filter(
      {country,fuel,is_average:true},{sort:"-price_date",limit:10}
    ))).then(result=>{if(active)setData({fuel,attempt,rows:result.flatMap(r=>Array.isArray(r)?r:r.items||[])})})
      .catch(()=>{if(active)setData({fuel,attempt,error:true})});
    return ()=>{active=false};
  },[fuel,attempt]);
  const current=data?.fuel===fuel && data.attempt===attempt ? data : null;
  const now=Date.now();
  const no=nationalPrice(current?.rows,"NO",fuel,now);
  const se=nationalPrice(current?.rows,"SE",fuel,now);
  const hasGroceries=Boolean(groceries?.count);
  const amount=numberInput(liters);
  const fuelOnly=amount>=1 && amount<=200 ? nationalEstimate(no,se,rate,amount,now) : null;
  const estimate=tripEstimate({groceries,totalRows,no,se,rate,liters:amount,extraCost:numberInput(extra,true),now});
  return <div className="mt-3 space-y-3">
    <p className="text-sm font-semibold text-slate-900">{fuel==="diesel"?"Diesel":"Bensin 95"} · {liters.toLocaleString("nb-NO")} L</p>
    <Link to={fuelSelectionPath("/drivstoff",selection)} className="inline-block text-xs font-semibold text-[#165D39] underline">Endre på drivstoffsiden</Link>
    {hasGroceries && <><label className="block text-xs font-semibold text-slate-700">Ekstra reisekostnad i NOK (valgfritt)<input className={inputCls} inputMode="decimal" placeholder="0" value={extra} onChange={e=>setExtra(e.target.value)}/></label>
    <p className="text-[11px] text-slate-600">Ta bare med merkostnad for turen. Ikke tell drivstoffet du ville kjøpt uansett på nytt.</p></>}
    {!hasGroceries && <p className="text-xs text-slate-600">Ingen gyldig varesammenligning ennå. Her vises bare estimert forskjell for drivstoff.</p>}
    {!current?<p role="status" className="text-xs text-slate-500">Henter drivstoffpriser…</p>:current.error?<div className="text-xs text-amber-800">Kunne ikke hente priser. <button type="button" className="underline" onClick={()=>setAttempt(n=>n+1)}>Prøv igjen</button></div>:estimate?
      <div className="space-y-1.5 border-t border-[#E5E0D5] pt-2 text-xs text-slate-700">
        <div className="flex justify-between gap-2"><span>Matvarer · {estimate.count} av {estimate.totalRows}</span><b>{signed(estimate.grocerySaving)}</b></div>
        <div className="flex justify-between gap-2"><span>Drivstoff · landsgjennomsnitt</span><b>{signed(estimate.fuelSaving)}</b></div>
        <div className="flex justify-between gap-2"><span>Ekstra reisekostnad</span><b>{signed(-estimate.extraCost)}</b></div>
        <div className="border-t border-[#E5E0D5] pt-2">
          <p className="font-semibold">{estimate.partial?"Delvis estimat":"Estimert prisforskjell"} · {estimate.net>0?"lavere i Sverige":estimate.net<0?"høyere i Sverige":"samme kostnad"}</p>
          <p className={"text-2xl font-bold "+(estimate.net>0?"text-[#165D39]":"text-slate-900")}>{formatKr(Math.abs(estimate.net),0)}</p>
          <p className="text-[11px] text-slate-500">Ikke en bekreftet totalbesparelse. {estimate.partial?"Varer uten sammenligning er utelatt.":""}</p>
        </div>
        <p className="text-[11px] text-slate-500">{sourceInfo(no).label} · {fuelPeriodLabel(no)} / {sourceInfo(se).label} · {fuelPeriodLabel(se)}</p>
      </div>:fuelOnly?<div className="border-t border-[#E5E0D5] pt-2">
        <p className="text-xs text-slate-700">Kun drivstoff · {fuelOnly.difference>0?"billigere i Sverige":fuelOnly.difference<0?"dyrere i Sverige":"samme kostnad"}</p>
        <p className="text-2xl font-bold text-slate-900">{formatKr(Math.abs(fuelOnly.difference),0)}</p>
        <p className="text-xs text-slate-600">Estimert fra landsgjennomsnitt og tilgjengelig valutakurs. Reisekostnader og matvarer er ikke inkludert. {hasGroceries ? "Samlet estimat er ikke tilgjengelig med dette prisgrunnlaget eller disse inndataene." : ""}</p>
        <p className="text-[11px] text-slate-500">{sourceInfo(no).label} · {fuelPeriodLabel(no)} / {sourceInfo(se).label} · {fuelPeriodLabel(se)}</p>
      </div>:<p className="text-xs text-slate-600">Estimat krever offisielle priser i begge land, gyldig valutakurs, 1–200 liter og gyldig reisekostnad.</p>}
    <Link to="/drivstoff" className="inline-block py-1 text-xs font-semibold text-[#165D39] underline">Drivstoffpriser og kilder</Link>
  </div>;
}

export default function ShoppingTripEstimate({ groceries, totalRows, rate }) {
  const {user}=useAuth();
  const location=useLocation();
  const navigate=useNavigate();
  const [selection,setSelection]=useState(()=>fuelSelectionFromSearch(location.search)||readFuelSelection(user?.id));
  const [stored,setStored]=useState(true);
  useEffect(()=>{
    const incoming=fuelSelectionFromSearch(location.search);
    if(!incoming||!user?.id)return;
    setSelection(incoming);
    setStored(saveFuelSelection(user.id,incoming));
    const params=new URLSearchParams(location.search);params.delete("fuel");params.delete("liters");
    navigate({pathname:location.pathname,search:params.toString()? "?"+params.toString():""},{replace:true});
  },[location.pathname,location.search,user?.id,navigate]);
  const remove=()=>{setSelection(null);setStored(saveFuelSelection(user?.id,null))};
  return <section className="mt-3 rounded-xl border border-[#E5E0D5] bg-white p-3">
    {!selection ? <Link to="/drivstoff" className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#165D39] bg-[#E7F2EC] px-3 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <Fuel size={18} aria-hidden="true"/> + Legg til drivstoff
    </Link> : <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Fuel size={18} className="text-[#165D39]" aria-hidden="true"/>Drivstoff</h2>
        <button type="button" onClick={remove} className="min-h-[44px] px-2 text-xs font-semibold text-slate-600">Fjern</button>
      </div>
      <TripControls key={selection.fuel+":"+selection.liters} groceries={groceries} totalRows={totalRows} rate={rate} selection={selection}/>
      {!stored && <p role="status" className="text-xs text-slate-600">Kunne ikke lagre drivstoffvalget på denne enheten.</p>}
    </>}
  </section>;
}
