import { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";
import { fmtDate, formatKr } from "@/lib/pricing";
import FuelSyncPreview from "@/components/admin/FuelSyncPreview";
import { appendManualFuelPrice } from "@/lib/manualFuelPrices";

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
  const savingRef = useRef(false);
  const [message, setMessage] = useState(null);

  const load = async () => {
    const r = (await base44.entities.FuelPrices.list({ sort: "-created_date", limit: 100 })).items || [];
    setRows(r);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const result = await appendManualFuelPrice(base44.entities.FuelPrices, {
        country, fuel, price, area, isAverage, source, date,
      });
      if (result.status === "unchanged") {
        setMessage("Prisen er allerede registrert.");
        return;
      }
      if (result.status !== "created") {
        setMessage("En pris finnes for samme dato/stasjon. Kontroller avviket uten å overskrive.");
        return;
      }
      setPrice("");
      setArea("");
      setSource("");
      setMessage("Ny drivstoffpris lagret. Historikken er bevart.");
      try { await load(); }
      catch { setMessage("Prisen er lagret, men prislisten kunne ikke oppdateres. Ikke registrer den på nytt."); }
    } catch (e) {
      setMessage(e?.message || "Lagring feilet.");
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="mt-6 text-sm font-bold text-slate-900">Drivstoffpriser</h2>
      <p className="mt-1 text-[11px] text-slate-500">
        Nye priser legges til uten å overskrive historikken. Bruk «Landsgjennomsnitt» når prisen ikke gjelder en bestemt stasjon.
      </p>

      <FuelSyncPreview />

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
              placeholder="F.eks. SSB (manuell) eller pris ved stasjonen"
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
          Legg til pris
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
          </div>
        ))}
        {rows.length === 0 && (
          <p className="rounded-xl bg-white px-4 py-3 text-xs text-slate-500">Ingen drivstoffpriser registrert.</p>
        )}
      </div>
    </div>
  );
}