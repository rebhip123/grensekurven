import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { ChevronDown, Fuel as FuelIcon, Plus } from "lucide-react";
import { formatKr, fmtDate, rateStatusLine, FUEL_USER_REPORT_SOURCE } from "@/lib/pricing";
import { FUEL_TYPES, fuelPairView } from "@/lib/fuelView";
import { loadRecentFuelPrices } from "@/lib/fuelPriceFeed";
import FuelReportForm from "@/components/FuelReportForm";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

const amount = value => formatKr(value).replace(/ kr$/, "");
const countryName = country => country === "SE" ? "Sverige" : "Norge";
const fmtDateTime = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "–" : date.toLocaleString("nb-NO", {
    timeZone:"Europe/Stockholm", day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit",
  });
};

function PriceSide({ side, guard }) {
  const { country, row, price, currency, fresh, scope, reported, nok } = side;
  const swedish = country === "SE";
  return <div data-testid={"fuel-side-"+country} className="min-w-0 break-words">
    <p className="text-xs font-bold text-slate-700">{swedish ? "🇸🇪 Sverige" : "🇳🇴 Norge"}</p>
    {row ? <>
      <p data-testid="fuel-liter-price" className={"mt-0.5 flex flex-wrap items-baseline gap-x-1 leading-tight tabular-nums "+(swedish && fresh.key !== "missing" ? "text-[#165D39]" : "text-slate-900")}>
        <span className="text-xl min-[375px]:text-2xl font-bold tracking-tight">{price==null?"–":amount(price)}</span>
        {currency&&<span className="text-xs font-semibold">{currency}/l</span>}
      </p>
      {swedish&&<p className="text-xs font-medium text-slate-600">{nok==null?"Ingen NOK-verdi":"≈ "+amount(nok)+" NOK/l"}</p>}
      {swedish&&nok!=null&&guard.key==="guided"&&<p className="text-xs font-semibold text-amber-800">Veiledende valutakurs</p>}
      <p className="mt-1 text-xs leading-tight text-slate-700">{scope}</p>
      {reported&&<p className="text-xs font-medium text-slate-600">Brukerrapportert</p>}
      <p data-testid="fuel-price-status" className={"mt-0.5 text-xs font-semibold leading-tight "+(fresh.key==="fresh"?"text-[#165D39]":"text-amber-800")}>{fresh.label}</p>
      <p className="text-xs leading-tight text-slate-600">{fmtDate(row.price_date)}</p>
    </> : <p className="mt-2 text-sm font-medium text-slate-600">Pris mangler</p>}
  </div>;
}

function PriceDetails({ side }) {
  const { row, country, reported, fresh } = side;
  if (!row) return null;
  return <div className="min-w-0 break-words">
    <p className="font-semibold text-slate-800">{countryName(country)}</p>
    {row.station_or_area&&<p>{row.station_or_area}</p>}
    <p>Kilde: {reported ? FUEL_USER_REPORT_SOURCE : row.source || "Ikke oppgitt"}</p>
    <p>{reported ? "Observert "+fmtDateTime(row.price_date) : "Prisdato "+fmtDate(row.price_date)}</p>
    {fresh.description&&<p>{fresh.description}</p>}
  </div>;
}

function FuelCard({ type, pair }) {
  const { se, no, guard, differenceText, scopeNote, guidedNote, missingNote, mixedScope }=pair;
  return <section aria-label={type.label} data-testid="fuel-card" className="rounded-xl border border-[#E5E0D5] bg-white px-3 pt-2.5">
    <h2 className="text-base font-bold text-slate-900">{type.label}</h2>
    <div data-testid="fuel-pair" className="mt-2 grid grid-cols-2 gap-2 divide-x divide-[#E5E0D5]">
      <PriceSide side={se} guard={guard}/>
      <div className="min-w-0 pl-2"><PriceSide side={no} guard={guard}/></div>
    </div>
    {differenceText ? <div className={"mt-2 rounded-lg px-2 py-1.5 "+(guidedNote||mixedScope?"bg-amber-50":"bg-[#EBF1E6]")}>
      <p data-testid="fuel-difference" className={"text-sm font-bold leading-tight "+(guidedNote||mixedScope?"text-amber-900":"text-[#165D39]")}>{differenceText} per liter</p>
      {guidedNote&&<p className="mt-0.5 text-xs font-semibold text-amber-800">{guidedNote}</p>}
    </div> : <p data-testid="fuel-missing" className="mt-2 text-xs font-medium text-amber-800">{missingNote}</p>}
    {scopeNote&&<p className="mt-1 text-xs leading-tight text-slate-600">{scopeNote}</p>}
    <details className="group mt-1 border-t border-[#E5E0D5]">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-1 text-xs font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Priskilder og dato <ChevronDown size={16} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180"/></summary>
      <div className="space-y-2 pb-3 text-xs text-slate-600">
        <PriceDetails side={se}/><PriceDetails side={no}/>
        <p>{rateStatusLine(guard)}</p>
      </div>
    </details>
  </section>;
}

export default function Fuel() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const [rate, setRate] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [liters, setLiters] = useState("40");
  const [fuelSel, setFuelSel] = useState("bensin95");
  const [showReportForm, setShowReportForm] = useState(false);
  // Re-evaluate elapsed time on focus, without new writes or imports.
  useTabActiveTick();

  useEffect(() => {
    let cancelled=false;
    setRows(null);setRate(null);setError(false);
    loadRecentFuelPrices(base44.entities.FuelPrices)
      .then(result=>{if(!cancelled)setRows(result);})
      .catch(()=>{if(!cancelled){setRows([]);setError(true);}});
    base44.entities.ExchangeRates.filter({ currency:"SEK" }, { sort:"-rate_date", limit:1 })
      .then(result=>{if(!cancelled)setRate(result.items?.[0]||null);})
      .catch(()=>{});
    return ()=>{cancelled=true;};
  }, [retry]);

  const now=Date.now();
  const calc=fuelPairView(rows,fuelSel,rate,parseFloat(String(liters).replace(",",".")),now);
  return <div className="px-2 pt-2 sm:px-4">
    <header className="flex items-center justify-between gap-2">
      <h1 className="flex min-w-0 items-center gap-2 text-xl font-bold tracking-tight text-slate-900"><FuelIcon size={23} className="shrink-0 text-[#165D39]" aria-hidden="true"/>Drivstoff</h1>
      <button type="button" onClick={()=>isAuthenticated?setShowReportForm(true):navigate("/login")}
        aria-label={isAuthenticated?"Rapporter drivstoffpris":"Logg inn for å rapportere pris"}
        className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-[#165D39] bg-white px-2 text-xs font-bold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">
        <Plus size={16} aria-hidden="true"/>Rapporter pris
      </button>
    </header>
    {isAuthenticated&&showReportForm&&<FuelReportForm onClose={()=>setShowReportForm(false)}/>}
    {rows==null ? <p role="status" className="mt-3 text-sm text-slate-600">Henter drivstoffpriser …</p>
      : error ? <div role="status" className="mt-2 rounded-xl border border-[#E5E0D5] bg-white p-3">
        <p className="text-sm text-slate-700">Kunne ikke hente drivstoffpriser.</p>
        <button type="button" onClick={()=>setRetry(value=>value+1)} className="mt-1 min-h-[44px] rounded-lg bg-[#EBF1E6] px-3 text-sm font-bold text-[#165D39]">Prøv igjen</button>
      </div>
      : <>
        <div className="mt-2 space-y-2">
          {FUEL_TYPES.map(type=><FuelCard key={type.key} type={type} pair={fuelPairView(rows,type.key,rate,1,now)}/>)}
        </div>
        <section aria-label="Drivstoffkalkulator" data-testid="fuel-calculator" className="mt-3 rounded-xl border border-[#E5E0D5] bg-white p-3">
          <h2 className="text-base font-bold text-slate-900">Hva koster en tank?</h2>
          <div role="group" aria-label="Velg drivstoff" className="mt-2 grid grid-cols-2 gap-1 rounded-xl border border-[#E5E0D5] p-0.5">
            {FUEL_TYPES.map(type=><button type="button" key={type.key} aria-pressed={type.key===fuelSel} onClick={()=>setFuelSel(type.key)}
              className={"min-h-[44px] rounded-lg text-sm font-semibold focus-visible:ring-2 focus-visible:ring-[#165D39] "+(fuelSel===type.key?"bg-[#165D39] text-white":"text-slate-700")}>{type.label}</button>)}
          </div>
          <label className="mt-2 flex min-h-[44px] items-center justify-between gap-2 text-sm font-semibold text-slate-700">
            Antall liter
            <input type="number" inputMode="decimal" min="1" value={liters} onChange={event=>setLiters(event.target.value)}
              className="w-24 min-w-0 min-h-[44px] rounded-lg border border-[#E5E0D5] px-2 text-right text-base font-bold tabular-nums text-slate-900 focus-visible:ring-2 focus-visible:ring-[#165D39]" aria-label="Antall liter"/>
          </label>
          {calc.differenceText ? <div className="mt-2 space-y-1">
            <div className="flex flex-wrap justify-between gap-x-2 text-sm text-slate-700"><span>🇸🇪 Sverige (NOK)</span><strong data-testid="fuel-tank-se" className="tabular-nums text-[#165D39]">{formatKr(calc.comparison.seCost)}</strong></div>
            <div className="flex flex-wrap justify-between gap-x-2 text-sm text-slate-700"><span>🇳🇴 Norge</span><strong data-testid="fuel-tank-no" className="tabular-nums text-slate-900">{formatKr(calc.comparison.noCost)}</strong></div>
            <div className={"rounded-lg px-2 py-2 text-sm font-bold "+(calc.guidedNote||calc.mixedScope?"bg-amber-50 text-amber-900":"bg-[#EBF1E6] text-[#165D39]")}>
              <p data-testid="fuel-tank-difference">{calc.differenceText}</p>
              {calc.guidedNote&&<p className="mt-1 text-xs font-semibold">{calc.guidedNote}</p>}
              {calc.scopeNote&&<p className="mt-1 text-xs font-medium">{calc.scopeNote}</p>}
            </div>
            <p className="text-xs text-slate-600">Beregnet prisforskjell, uten reiseutgifter.</p>
          </div> : <p data-testid="fuel-calculator-missing" className="mt-2 text-xs font-medium text-amber-800">{calc.missingNote}</p>}
        </section>
      </>}
  </div>;
}
