import { Store } from "lucide-react";

export default function StorePicker({ stores, prefs, onChange }) {
  return (
    <div className="rounded-2xl border border-[#E5E0D5] bg-white p-4">
      <div className="flex items-center gap-2">
        <Store size={14} className="text-[#165D39]" />
        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Butikkvalg</p>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        Valgene gjelder hele appen. Uten valg vises laveste dokumenterte pris per land.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Norge 🇳🇴</label>
          <select
            value={prefs.no || ""}
            onChange={(e) => onChange("NO", e.target.value || null)}
            className="mt-1 w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
          >
            <option value="">Laveste pris</option>
            {stores.no.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Sverige 🇸🇪</label>
          <select
            value={prefs.se || ""}
            onChange={(e) => onChange("SE", e.target.value || null)}
            className="mt-1 w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
          >
            <option value="">Laveste pris</option>
            {stores.se.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}