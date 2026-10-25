import { ChevronRight } from "lucide-react";
import { formatKr, fmtDate } from "@/lib/pricing";

const plain = (value) => formatKr(value).replace(/ kr$/, "");

export default function TopSavingsRow({ row, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full rounded-2xl border border-[#E5E0D5] bg-white p-4 text-left transition-all hover:border-[#ACC9B8] hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">
            {row.name}
          </p>
          <p className="text-[11px] text-slate-500">
            {[row.brand, row.package].filter(Boolean).join(" · ")}
          </p>
        </div>
        {row.demo && (
          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
            Eksempel
          </span>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-[#F1F4EB] p-2.5">
          <p className="text-[10px] font-semibold text-slate-500">
            🇸🇪 {row.se_store || "Sverige"}
          </p>
          <p className="mt-0.5 text-sm font-bold text-slate-900">
            {plain(row.se_price)} {row.se_currency}
          </p>
          <p className="text-[10px] text-slate-500">
            ≈ {plain(row.se_nok)} NOK
            {row.se_unit_price != null && row.se_unit_price_unit
              ? ` · ${plain(row.se_unit_price)} ${row.se_currency}/${row.se_unit_price_unit}`
              : ""}
          </p>
        </div>
        <div className="rounded-xl bg-[#F1F4EB] p-2.5">
          <p className="text-[10px] font-semibold text-slate-500">
            🇳🇴 {row.no_store || "Norge"}
          </p>
          <p className="mt-0.5 text-sm font-bold text-slate-900">
            {plain(row.no_price)} {row.no_currency}
          </p>
          {row.no_unit_price != null && row.no_unit_price_unit && (
            <p className="text-[10px] text-slate-500">
              {plain(row.no_unit_price)} {row.no_currency}/{row.no_unit_price_unit}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-[#165D39]">
            Sparer {plain(row.saving_kr)} kr ({row.saving_pct} %)
          </p>
          <p className="text-[10px] text-slate-400">
            Ekskl. pant, reise og valutapåslag
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-0.5 text-[10px] text-slate-400">
          Kontrollert {fmtDate(row.confirmed_at)}
          <ChevronRight size={13} />
        </span>
      </div>
    </button>
  );
}