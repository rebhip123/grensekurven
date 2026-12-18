import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, Trash2 } from "lucide-react";
import { fmtDate, formatKr } from "@/lib/pricing";
import FuelSyncPreview from "@/components/admin/FuelSyncPreview";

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
    const p = parseFloat(String(price).replace(",", "."));
    if (!isFinite(p) || p <= 0) {
      setMessage("Oppgi en gyldig pris.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      // Behandler bare administratorregistrerte rader – godkjente brukerrapporter
      // er egne rader og skal ikke overskrives.
      const existing = (
        await base44.entities.FuelPrices.filter(
          { country, fuel, source: { $ne: "Brukerrapportert – godkjent for visning" } },
          { limit: 1 }
        )
      ).items || [];
      const data = {
        country,
        fuel,
        price: p,
        currency: COUNTRIES.find((c) => c.key === country).currency,
        station_or_area: area.trim() || null,
        is_average: isAverage,
        source: source.trim() || "Administrasjon",
        price_date: date,
      };
      if (existing.length) await base44.entities.FuelPrices.update(existing[0].id, data);
      else await base44.entities.FuelPrices.create(data);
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
    await base44.entities.FuelPrices.delete(row.id);
    await load();
  };

  return (
    <div>
      <h2 className="mt-6 text-sm font-bold text-slate-900">Drivstoffpriser</h2>
      <p className="mt-1 text-[11px] text-slate-500">
        Én pris per land og drivstofftype. Bruk «Landsgjennomsnitt» når prisen ikke gjelder en bestemt stasjon.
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