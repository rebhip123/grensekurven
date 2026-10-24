import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, TriangleAlert, Camera } from "lucide-react";

const COUNTRIES = [
  { key: "NO", label: "Norge 🇳🇴", currency: "NOK" },
  { key: "SE", label: "Sverige 🇸🇪", currency: "SEK" },
];
const FUELS = [
  { key: "bensin95", label: "Bensin 95" },
  { key: "diesel", label: "Diesel" },
];
const LIMITS = { bensin95: "10–40", diesel: "10–45" };

function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function FuelReportForm({ onClose }) {
  const [country, setCountry] = useState("SE");
  const [fuel, setFuel] = useState("bensin95");
  const [station, setStation] = useState("");
  const [price, setPrice] = useState("");
  const [observedAt, setObservedAt] = useState(localNow);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState(null);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const send = async (force) => {
    const p = parseFloat(String(price).replace(",", "."));
    if (!isFinite(p) || p <= 0) {
      setError("Oppgi en gyldig pris per liter.");
      return;
    }
    if (!station.trim()) {
      setError("Oppgi stasjon eller område.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let photoUri = null;
      if (photo) {
        const up = await base44.integrations.Core.UploadPrivateFile({ file: photo });
        photoUri = up.file_uri;
      }
      const res = await base44.functions.invoke("submitFuelReport", {
        country,
        fuel,
        station_or_area: station.trim(),
        price: p,
        observed_at: new Date(observedAt).toISOString(),
        photo_uri: photoUri,
        force: !!force,
      });
      if (res.data?.status === "warning") {
        setWarning(res.data.message);
        return;
      }
      setWarning(null);
      setDone(true);
      setTimeout(onClose, 1800);
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Innsendingen feilet.");
    } finally {
      setBusy(false);
    }
  };

  const currency = COUNTRIES.find((c) => c.key === country)?.currency;
  const labelCls = "text-[10px] font-semibold uppercase tracking-wide text-slate-400";
  const inputCls =
    "mt-1 w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#165D39]";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-slate-900">Rapporter drivstoffpris</DialogTitle>
        </DialogHeader>

        {done ? (
          <p className="rounded-xl bg-[#E7F2EC] px-4 py-3 text-xs font-semibold text-[#165D39]">
            Takk! Rapporten er sendt og venter på godkjenning.
          </p>
        ) : warning ? (
          <div>
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3">
              <TriangleAlert size={14} className="mt-0.5 shrink-0 text-amber-600" />
              <p className="text-[11px] text-amber-800">{warning}</p>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => send(true)}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-full bg-[#165D39] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                {busy && <Loader2 size={14} className="animate-spin" />}
                Send likevel
              </button>
              <button
                onClick={() => setWarning(null)}
                className="rounded-full bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-600"
              >
                Tilbake
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Land</label>
                <select value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls}>
                  {COUNTRIES.map((c) => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Drivstoff</label>
                <select value={fuel} onChange={(e) => setFuel(e.target.value)} className={inputCls}>
                  {FUELS.map((f) => (
                    <option key={f.key} value={f.key}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Pris ({currency}/l)</label>
                <input
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="F.eks. 20,44"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Observert</label>
                <input
                  type="datetime-local"
                  value={observedAt}
                  max={localNow()}
                  onChange={(e) => setObservedAt(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="col-span-2">
                <label className={labelCls}>Stasjon eller område</label>
                <input
                  value={station}
                  onChange={(e) => setStation(e.target.value)}
                  placeholder="F.eks. Circle K Strömstad"
                  className={inputCls}
                />
              </div>
              <div className="col-span-2">
                <label className={labelCls}>Bilde (valgfritt)</label>
                <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#D8D2C4] bg-white px-3 py-3 text-xs text-slate-600">
                  <Camera size={15} className="shrink-0 text-slate-400" />
                  <span className="truncate">{photo ? photo.name : "Legg ved dokumentasjonsbilde"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                  />
                </label>
                <p className="mt-1 text-[10px] text-slate-400">
                  Bildet er kun synlig for administrator. Tillatt pris: {LIMITS[fuel]} {currency}/l.
                </p>
              </div>
            </div>

            {error && <p className="mt-3 text-[11px] text-red-600">{error}</p>}

            <button
              onClick={() => send(false)}
              disabled={busy}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#165D39] px-4 py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {busy && <Loader2 size={14} className="animate-spin" />}
              Send inn rapport
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}