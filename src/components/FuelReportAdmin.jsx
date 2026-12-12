import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, ImageIcon, Check, X, Pencil } from "lucide-react";
import { formatKr } from "@/lib/pricing";
import { Image } from "@/components/ui/image";

const FUEL_LABELS = { bensin95: "Bensin 95", diesel: "Diesel" };
const COUNTRY_LABELS = { NO: "Norge 🇳🇴", SE: "Sverige 🇸🇪" };
const STATUS_LABELS = { pending: "Venter på godkjenning", approved: "Godkjent", rejected: "Avvist" };
const STATUS_BADGE = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-[#E7F2EC] text-[#165D39]",
  rejected: "bg-slate-100 text-slate-500",
};

function fmtDateTime(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "–";
  return dt.toLocaleString("nb-NO", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function toLocalInput(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

export default function FuelReportAdmin() {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [edit, setEdit] = useState({});
  const [photoUrls, setPhotoUrls] = useState({});

  const load = async () => {
    const r = (await base44.entities.FuelReports.list({ sort: "-created_date", limit: 100 })).items || [];
    setRows(r);
  };

  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);

  const run = async (key, fn) => {
    setBusy(key);
    setMessage(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setMessage("Feilet: " + (e?.response?.data?.error || e?.message || "ukjent feil"));
    } finally {
      setBusy(null);
    }
  };

  const moderate = (r, action) =>
    run(`${action}-${r.id}`, () =>
      base44.functions.invoke("moderateFuelReport", { id: r.id, action })
    );

  const saveEdit = (r) =>
    run(`edit-${r.id}`, async () => {
      const fields = {};
      if (edit.price != null && edit.price !== "" && Number(String(edit.price).replace(",", ".")) !== Number(r.price)) {
        const raw = String(edit.price).trim();
        if (!/^\d+(?:[,.]\d{1,2})?$/.test(raw)) throw new Error("Ugyldig literpris.");
        fields.price = Number(raw.replace(",", "."));
      }
      if (edit.station_or_area != null && edit.station_or_area.trim() !== "") fields.station_or_area = edit.station_or_area.trim();
      if (edit.observed_at && edit.observed_at !== toLocalInput(r.observed_at)) fields.observed_at = new Date(edit.observed_at).toISOString();
      await base44.functions.invoke("moderateFuelReport", { id: r.id, action: "update", fields });
      setEditingId(null);
      setEdit({});
    });

  const showPhoto = async (r) => {
    try {
      const res = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: r.photo_uri });
      setPhotoUrls((prev) => ({ ...prev, [r.id]: res.signed_url }));
    } catch (e) {
      setMessage("Kunne ikke åpne bildet.");
    }
  };

  if (rows == null) {
    return <p className="mt-6 text-[11px] text-slate-400">Laster rapporter…</p>;
  }

  const pending = rows.filter((r) => r.status === "pending");
  const handled = rows.filter((r) => r.status !== "pending");

  const ReportCard = ({ r }) => (
    <div className="rounded-2xl border border-[#E5E0D5] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-900">
          {COUNTRY_LABELS[r.country] || r.country} · {FUEL_LABELS[r.fuel] || r.fuel}
        </p>
        <span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + (STATUS_BADGE[r.status] || "")}>
          {STATUS_LABELS[r.status] || r.status}
        </span>
      </div>
      <p className="mt-1.5 text-lg font-bold text-slate-900">
        {formatKr(r.price)} <span className="text-xs font-semibold text-slate-400">{r.currency}/l</span>
      </p>
      <p className="mt-1 text-[10px] text-slate-400">
        {r.station_or_area || "–"} · observert {fmtDateTime(r.observed_at)} · innsendt {fmtDateTime(r.created_date)}
      </p>

      {editingId === r.id ? (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Pris</label>
            <input
              inputMode="decimal"
              value={edit.price ?? ""}
              onChange={(e) => setEdit((p) => ({ ...p, price: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] px-3 py-2 text-xs font-semibold outline-none focus:border-[#165D39]"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Observert</label>
            <input
              type="datetime-local"
              value={edit.observed_at ?? ""}
              onChange={(e) => setEdit((p) => ({ ...p, observed_at: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] px-3 py-2 text-xs font-semibold outline-none focus:border-[#165D39]"
            />
          </div>
          <div className="col-span-2">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Stasjon/område</label>
            <input
              value={edit.station_or_area ?? ""}
              onChange={(e) => setEdit((p) => ({ ...p, station_or_area: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E5E0D5] px-3 py-2 text-xs font-semibold outline-none focus:border-[#165D39]"
            />
          </div>
          <div className="col-span-2 flex gap-2">
            <button
              onClick={() => saveEdit(r)}
              disabled={busy !== null}
              className="rounded-full bg-[#165D39] px-4 py-2 text-[11px] font-bold text-white disabled:opacity-50"
            >
              {busy === `edit-${r.id}` ? "…" : "Lagre endringer"}
            </button>
            <button
              onClick={() => { setEditingId(null); setEdit({}); }}
              className="rounded-full bg-slate-100 px-4 py-2 text-[11px] font-bold text-slate-600"
            >
              Avbryt
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => moderate(r, "approve")}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#165D39] px-3.5 py-2 text-[11px] font-bold text-white disabled:opacity-50"
          >
            {busy === `approve-${r.id}` ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
            Godkjenn
          </button>
          <button
            onClick={() => { setEditingId(r.id); setEdit({ price: String(r.price), station_or_area: r.station_or_area || "", observed_at: toLocalInput(r.observed_at) }); }}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-[11px] font-bold text-slate-600 disabled:opacity-50"
          >
            <Pencil size={12} />
            Rediger
          </button>
          <button
            onClick={() => moderate(r, "reject")}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-2 text-[11px] font-bold text-red-600 disabled:opacity-50"
          >
            {busy === `reject-${r.id}` ? <Loader2 size={12} className="animate-spin" /> : <X size={12} />}
            Avvis
          </button>
          {r.photo_uri && (
            <button
              onClick={() => showPhoto(r)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F1EEE6] px-3.5 py-2 text-[11px] font-bold text-slate-600"
            >
              <ImageIcon size={12} />
              {photoUrls[r.id] ? "Skjul bilde" : "Se bilde"}
            </button>
          )}
        </div>
      )}

      {photoUrls[r.id] && (
        <div className="mt-3">
          <Image src={photoUrls[r.id]} alt="Dokumentasjonsbilde" fittingType="fit" className="max-h-56 w-full rounded-xl" />
        </div>
      )}
    </div>
  );

  return (
    <div>
      <h2 className="mt-6 text-sm font-bold text-slate-900">Innsendte drivstoffpriser</h2>
      <p className="mt-1 text-[11px] text-slate-500">
        Brukerrapporter blir først synlige på drivstoffsiden når du godkjenner dem.
      </p>

      {message && (
        <div className="mt-3 rounded-xl bg-[#F1EEE6] px-4 py-3 text-xs text-slate-700">{message}</div>
      )}

      <div className="mt-3 space-y-2.5">
        {pending.length === 0 && (
          <p className="rounded-xl bg-white px-4 py-3 text-xs text-slate-500">Ingen rapporter venter på godkjenning.</p>
        )}
        {pending.map((r) => <ReportCard key={r.id} r={r} />)}
      </div>

      {handled.length > 0 && (
        <>
          <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-slate-400">Behandlet</h3>
          <div className="mt-2 space-y-2.5">
            {handled.map((r) => <ReportCard key={r.id} r={r} />)}
          </div>
        </>
      )}
    </div>
  );
}