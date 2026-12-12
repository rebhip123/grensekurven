import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, Trash2 } from "lucide-react";
import { fmtDate, formatKr } from "@/lib/pricing";
import { isUserReportedFuel } from "../../base44/shared/pricePolicy.js";

const FUELS = [
  { key: "bensin95", label: "Bensin 95" },
  { key: "diesel", label: "Diesel" },
];
const COUNTRIES = [
  { key: "NO", label: "Norge 🇳🇴", currency: "NOK" },
  { key: "SE", label: "Sverige 🇸🇪", currency: "SEK" },
];
const FUEL_LABELS = Object.fromEntries(FUELS.map((f) => [f.key, f.label]));
const COUNTRY_LABELS = Object.fromEntries(COUNTRIES.map((c) => [c.key, c.label]));

export default function FuelPriceAdmin() {
  const [rows, setRows] = useState([]);
  const [country, setCountry] = useState("SE");
  const [fuel, setFuel] = useState("bensin95");
  const [price, setPrice] = useState("");
  const [area, setArea] = useState("");
  const [isAverage, setIsAverage] = useState(true);
  const [source, setSource] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const load = async () => {
    const r = (await base44.entities.FuelPrices.list({ sort: "-created_date", limit: 100 })).items || [];
    setRows(r);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const save = async () => {
    const p = Number(String(price).trim().replace(",", "."));
    if (!/^\d+(?:[,.]\d{1,2})?$/.test(String(price).trim()) || !Number.isFinite(p) || p < 5 || p > 60) {
      setMessage("Oppgi en gyldig pris.");
      return;
    }
    const parsedDate = new Date(date);
    const sourceValue = source.trim() || "Administrasjon";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0,10) !== date || parsedDate.getTime()>Date.now() || isUserReportedFuel({source:sourceValue}) || (!isAverage && !area.trim())) {
      setMessage("Kontroller prisdato, kilde og område.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const data = {
        country,
        fuel,
        price: p,
        currency: COUNTRIES.find((c) => c.key === country).currency,
        station_or_area: area.trim() || null,
        is_average: isAverage,
        source: sourceValue,
        price_date: date,
      };
      // Append-only manual registration; never change an existing observation.
      const result = await base44.entities.FuelPrices.filter(
        { country, fuel, price_date: date, is_average: isAverage }, { limit: 100 }
      );
      const existing = Array.isArray(result) ? result : result?.items;
      if (!Array.isArray(existing) || existing.length >= 100) throw new Error("Kunne ikke kontrollere duplikater.");
      const matches = existing.filter(r => isAverage ||
        String(r.station_or_area || "").trim().toLowerCase() === String(data.station_or_area || "").trim().toLowerCase());
      if (matches.length) {
        setMessage(matches.length===1 && matches[0].source===data.source && Number(matches[0].price)===data.price ?
          "Prisen er allerede registrert." : "En pris finnes for samme periode/stasjon. Kontroller avviket uten å overskrive.");
        return;
      }
      await base44.entities.FuelPrices.create(data);
      setPrice("");
      setArea("");
      setSource("");
      setMessage("Drivstoffpris lagret.");
      await load();
    } catch (e) {
      setMessage("Lagring feilet: " + (e?.message || "ukjent feil"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    if (isUserReportedFuel(row)) { setMessage("Bruk rapportbehandlingen for å avvise en brukerrapport."); return; }
    if (!window.confirm("Slette denne ene prisobservasjonen?")) return;
    try { await base44.entities.FuelPrices.delete(row.id); await load(); }
    catch { setMessage("Kunne ikke slette prisobservasjonen."); }
  };

  return (
    <div>
      <h2 className="mt-6 text-sm font-bold text-slate-900">Drivstoffpriser</h2>
      <p className="mt-1 text-[11px] text-slate-500">
        Nye prisobservasjoner legges til uten å overskrive historikken.
      </p>

      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Land</label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
            >
              {COUNTRIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Drivstoff</label>
            <select
              value={fuel}
              onChange={(e) => setFuel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
            >
              {FUELS.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Pris ({COUNTRIES.find((c) => c.key === country).currency}/l)
            </label>
            <input
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="F.eks. 20,44"
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#165D39]"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Prisdato</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
            />
          </div>
          <div className="col-span-2">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Stasjon eller område
            </label>
            <input
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="F.eks. Strömstad, ICA Emtet"
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#165D39]"
            />
          </div>
          <div className="col-span-2">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Kilde</label>
            <input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="F.eks. administrasjon eller offentlig prisoversikt"
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#165D39]"
            />
          </div>
          <label className="col-span-2 flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={isAverage}
              onChange={(e) => setIsAverage(e.target.checked)}
              className="h-4 w-4 accent-[#165D39]"
            />
            Dette er et landsgjennomsnitt (ikke lokal pumpepris)
          </label>
        </div>
        <button
          onClick={save}
          disabled={busy}
          className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#165D39] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : null}
          Lagre pris
        </button>
        {message && <p className="mt-2 text-[11px] text-slate-600">{message}</p>}
      </div>

      <div className="mt-3 space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-3 rounded-xl border border-[#E5E0D5] bg-white px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900">
                {COUNTRY_LABELS[r.country] || r.country} · {FUEL_LABELS[r.fuel] || r.fuel}
              </p>
              <p className="truncate text-[10px] text-slate-400">
                {r.is_average ? "Landsgjennomsnitt" : r.station_or_area || "–"} · {r.source || "–"} · prisdato{" "}
                {fmtDate(r.price_date)}
              </p>
            </div>
            <p className="text-sm font-bold text-slate-900">{formatKr(r.price)}</p>
            <button
              disabled={isUserReportedFuel(r)}
              onClick={() => remove(r)}
              className="text-slate-300 transition-colors hover:text-red-500"
              aria-label="Slett"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {rows.length === 0 && (
          <p className="rounded-xl bg-white px-4 py-3 text-xs text-slate-500">Ingen drivstoffpriser registrert.</p>
        )}
      </div>
    </div>
  );
}