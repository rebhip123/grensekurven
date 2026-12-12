import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { fuelSelection, fuelSelectionFromSearch, fuelSelectionPath } from "@/lib/fuelSelection";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Fuel as FuelIcon, Plus } from "lucide-react";
import { formatKr, rateStatusLine } from "@/lib/pricing";
import { nationalPrice, averageUsable, nationalEstimate, priceInNok, localPrices, orderLocal, observedLabel, sourceInfo, fuelPeriodLabel } from "@/lib/fuelView";
import { rateGuard } from "../../base44/shared/pricePolicy.js";
import FuelReportForm from "@/components/FuelReportForm";
import { LOCAL_FUEL_REPORTS_ENABLED } from "../../base44/shared/fuelReportFeature.js";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

const TYPES = [{ key: "bensin95", label: "Bensin 95" }, { key: "diesel", label: "Diesel" }];
const money = v => Number(v).toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortMoney = v => Math.round(v).toLocaleString("nb-NO") + " kr";
const COUNTRIES = { NO: "🇳🇴 Norge", SE: "🇸🇪 Sverige" };

function NationalCard({ country, row, rate, now }) {
  const source = sourceInfo(row);
  const nok = priceInNok(row, rate, now);
  const stale = row && !averageUsable(row, now);
  return (
    <div className="min-w-0 rounded-xl border border-[#E5E0D5] bg-white p-3">
      <p className="text-xs font-bold text-slate-700">{COUNTRIES[country]}</p>
      {row ? <>
        <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">{money(nok ?? row.price)} <span className="text-[10px] font-medium">{nok == null ? row.currency : "NOK"}/l</span></p>
        {country === "SE" && nok != null && <p className="text-[11px] text-slate-500">{money(row.price)} SEK/l</p>}
        <p className="mt-1 break-words text-[11px] text-slate-600">{source.label} · {source.period}</p>
        <p className="text-[11px] text-slate-500">{fuelPeriodLabel(row)}</p>
        {stale && <p className="text-[11px] text-amber-800">For gammel / mangler kilde</p>}
      </> : <p className="mt-2 text-xs text-slate-500">Ingen pris ennå</p>}
    </div>
  );
}

export default function Fuel() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initial = fuelSelectionFromSearch(location.search);
  const [rows, setRows] = useState(null);
  const [rate, setRate] = useState(null);
  const [error, setError] = useState(false);
  const [liters, setLiters] = useState(()=>String(initial?.liters ?? 40));
  const [fuelSel, setFuelSel] = useState(()=>initial?.fuel ?? "bensin95");
  const [country, setCountry] = useState("all");
  const [search, setSearch] = useState("");
  const [reportDraft, setReportDraft] = useState(null);
  useTabActiveTick();

  useEffect(() => {
    let active = true;
    // Query separate categories so many local reports cannot hide national averages.
    Promise.all([
      ...["NO","SE"].flatMap(c => TYPES.map(t => base44.entities.FuelPrices.filter(
        { is_average: true, country: c, fuel: t.key }, { sort: "-price_date", limit: 10 }))),
      ...(LOCAL_FUEL_REPORTS_ENABLED ? ["NO","SE"].flatMap(c => TYPES.map(t => base44.entities.FuelPrices.filter(
        { is_average: false, country: c, fuel: t.key }, { sort: "-price_date", limit: 100 }))) : []),
    ]).then(result => { if (active) setRows(result.flatMap(r => r.items || [])); })
      .catch(() => { if (active) { setError(true); setRows([]); } });
    base44.entities.ExchangeRates.filter({ currency: "SEK" }, { sort: "-rate_date", limit: 1 })
      .then(r => { if (active) setRate(r.items?.[0] || null); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const now = Date.now();
  const no = nationalPrice(rows, "NO", fuelSel, now);
  const se = nationalPrice(rows, "SE", fuelSel, now);
  const selected = fuelSelection(fuelSel,liters);
  const estimate = selected ? nationalEstimate(no, se, rate, selected.liters, now) : null;
  const local = orderLocal(localPrices(rows, fuelSel, country, now)
    .filter(r => r.station_or_area.toLowerCase().includes(search.trim().toLowerCase())), rate, now);
  const validRate = rateGuard(rate, new Date(now)).key === "valid";
  const report = (observation = null) => isAuthenticated ? setReportDraft({ observation }) : navigate("/login");

  return (
    <div className="space-y-3 px-4 pb-6 pt-4">
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#165D39]"><FuelIcon size={21} className="text-white" /></div>
        <h1 className="text-xl font-bold text-slate-900">Drivstoff</h1>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1EEE6] p-1" aria-label="Drivstofftype">
        {TYPES.map(t => <button key={t.key} aria-pressed={fuelSel === t.key} onClick={() => setFuelSel(t.key)} className={"rounded-lg px-2 py-2 text-sm font-bold " + (fuelSel === t.key ? "bg-[#165D39] text-white" : "text-slate-600")}>{t.label}</button>)}
      </div>
      {rows === null ? <p className="text-xs text-slate-500" role="status">Laster priser…</p> : error ? <p role="alert" className="text-xs text-amber-800">Kunne ikke hente priser. Prøv å åpne siden på nytt.</p> : <>
        <section aria-label="Landsgjennomsnitt">
          <p className="mb-1 text-[11px] font-semibold text-slate-600">Landsgjennomsnitt · ikke lokale pumpepriser</p>
          <div className="grid grid-cols-2 gap-2">
            <NationalCard country="NO" row={no} rate={rate} now={now} />
            <NationalCard country="SE" row={se} rate={rate} now={now} />
          </div>
        </section>
        <section className="rounded-xl border border-[#E5E0D5] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="fuel-liters" className="text-sm font-bold text-slate-900">Antall liter</label>
            <div className="flex items-center gap-1"><input id="fuel-liters" type="number" inputMode="decimal" min="1" max="200" step="any" value={liters} onChange={e => setLiters(e.target.value)} className="w-20 rounded-lg border border-[#E5E0D5] px-2 py-2 text-sm font-bold" /><span className="text-xs">L</span></div>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[30,40,50,60].map(n => <button key={n} aria-pressed={Number(liters) === n} onClick={() => setLiters(String(n))} className={"rounded-lg border border-[#E5E0D5] py-2 text-xs font-semibold " + (Number(liters) === n ? "bg-[#E7F2EC] text-[#165D39]" : "text-slate-700")}>{n} L</button>)}
          </div>
          {estimate ? <div className="mt-3 border-t border-[#E5E0D5] pt-2">
            <p className="text-xs text-slate-600">Estimert forskjell · {estimate.difference > 0 ? "billigere i Sverige" : estimate.difference < 0 ? "dyrere i Sverige" : "samme pris"}</p>
            <p className={"text-2xl font-bold " + (estimate.difference > 0 ? "text-[#165D39]" : "text-slate-900")}>{shortMoney(Math.abs(estimate.difference))} <span className="text-xs">({Math.abs(estimate.percent).toFixed(0)} %)</span></p>
            <div className="mt-1 flex justify-between text-xs text-slate-600"><span>Norge</span><b>{formatKr(estimate.noCost)}</b></div>
            <div className="flex justify-between text-xs text-slate-600"><span>Sverige</span><b>{formatKr(estimate.seCost)}</b></div>
            {!validRate && <p className="mt-1 text-[11px] text-amber-800">Veiledende valutakurs</p>}
          </div> : <p className="mt-2 text-xs text-slate-600">Estimert besparelse krever gyldige priser, valutakurs og 1–200 liter.</p>}
          <button type="button" disabled={!selected} onClick={()=>navigate(fuelSelectionPath("/handleliste",selected))} className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#165D39] px-3 py-2 text-sm font-bold text-white disabled:opacity-50"><Plus size={16}/> Legg {selected ? selected.liters.toLocaleString("nb-NO") + " L" : "drivstoff"} i handlelisten</button>
        </section>
        <details className="rounded-xl border border-[#E5E0D5] bg-white p-3 text-xs text-slate-600">
          <summary className="cursor-pointer font-semibold text-slate-800">Priskilder og prisdatoer</summary>
          <div className="mt-2 space-y-2">
            {[no,se].filter(Boolean).map(r => { const s = sourceInfo(r); return <p key={r.country}>{COUNTRIES[r.country]}: {s.url ? <a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.label}</a> : s.label} · {s.period} · {fuelPeriodLabel(r)}</p>; })}
            <p>{rateStatusLine(rate)}</p>
            <p>Offisielle datakilder: <a className="underline" href="https://www.ssb.no/statbank/table/09654/" target="_blank" rel="noreferrer">SSB 09654</a> (CC BY 4.0) · <a className="underline" href="https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en" target="_blank" rel="noreferrer">EU Weekly Oil Bulletin</a> · <a className="underline" href="https://www.norges-bank.no/tema/statistikk/apne-data/" target="_blank" rel="noreferrer">Norges Bank</a>.</p>
            {se?.source === "eu_weekly_oil_bulletin" && <p>EU-kommisjonens avgiftsinkluderte EUR-priser er omregnet til SEK/l med <a className="underline" href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html" target="_blank" rel="noreferrer">ECBs referansekurs</a> på observasjonsdatoen. Dette er et omregnet landsgjennomsnitt, ikke en direkte svensk pumpepris.</p>}
            {se?.source === "eu_bulletin_via_fuel_prices_eu" && <p>EU Weekly Oil Bulletin, EU-kommisjonen; bearbeidet av <a className="underline" href="https://www.fuel-prices.eu/Sweden/sv" target="_blank" rel="noreferrer">fuel-prices.eu</a>, <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. EUR/l er omregnet til SEK/l med historisk valutakurs i kilden.</p>}
            <p>Statistikkperioder kan være ulike. Grensekurven beregner estimatet i NOK, ikke en bekreftet pumpepris.</p>
          </div>
        </details>
        {LOCAL_FUEL_REPORTS_ENABLED && <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">Lokale pumpepriser</h2>
          <div className="flex gap-2">
            <select aria-label="Land" value={country} onChange={e => setCountry(e.target.value)} className="min-w-0 rounded-lg border border-[#E5E0D5] bg-white px-2 py-2 text-xs"><option value="all">Alle land</option><option value="NO">Norge</option><option value="SE">Sverige</option></select>
            <input aria-label="Søk etter stasjon eller område" value={search} onChange={e => setSearch(e.target.value)} placeholder="F.eks. Nordby" className="min-w-0 flex-1 rounded-lg border border-[#E5E0D5] bg-white px-2 py-2 text-xs" />
          </div>
          <p className="text-[11px] text-slate-500">{validRate ? "Ferske rapporter sortert etter literpris i NOK." : "Sortert etter tidspunkt. Ingen sikker valutakurs for rangering."}</p>
          {local.length ? <div className="divide-y divide-[#E5E0D5] rounded-xl border border-[#E5E0D5] bg-white px-3">
            {local.map(r => {
              const nok = priceInNok(r, rate, now);
              return <div key={r.id || r.country + r.station_or_area} className="py-2.5"><div className="flex items-center justify-between gap-2">
                <div className="min-w-0"><p className="break-words text-xs font-bold text-slate-900">{r.country === "NO" ? "🇳🇴" : "🇸🇪"} {r.station_or_area}</p><p className={"text-[11px] " + (r.recent ? "text-slate-500" : "text-amber-800")}>Brukerrapportert · {observedLabel(r, now)}{r.recent ? "" : " · kan være utdatert"}</p></div>
                <div className="shrink-0 text-right"><p className="text-sm font-bold">{money(r.price)} {r.currency}/l</p>{r.country === "SE" && nok != null && <p className="text-[11px] text-slate-500">ca. {money(nok)} NOK/l</p>}</div>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <time dateTime={r.price_date} className="text-[10px] text-slate-500">{new Date(r.price_date).toLocaleString("nb-NO",{timeZone:"Europe/Oslo",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</time>
                <button type="button" onClick={()=>report(r)} className="rounded-md px-2 py-2 text-xs font-semibold text-[#165D39]">Bekreft / endre</button>
              </div></div>;
            })}
          </div> : <p className="rounded-xl border border-dashed border-[#E5E0D5] p-3 text-xs text-slate-600">Ingen rapporterte priser siste 7 dager.</p>}
        </section>}
      </>}
      {LOCAL_FUEL_REPORTS_ENABLED && <button onClick={()=>report()} className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#165D39] px-3 py-3 text-xs font-bold text-white"><Plus size={15} />{isAuthenticated ? "Rapporter lokal pris" : "Logg inn for å rapportere pris"}</button>}
      {LOCAL_FUEL_REPORTS_ENABLED && isAuthenticated && reportDraft && <FuelReportForm initialFuel={fuelSel} initialCountry={country === "NO" ? "NO" : "SE"} observation={reportDraft.observation} onClose={() => setReportDraft(null)} />}
    </div>
  );
}
