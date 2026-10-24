import { ChevronRight } from "lucide-react";

export default function ProductRow({ vm, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-4 text-left transition-shadow hover:shadow-sm"
    >
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F1EEE6] text-lg">
        {vm.flag}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">{vm.product.name}</p>
        <p className="truncate text-xs text-slate-500">{vm.subtitle}</p>
        {vm.demo && <p className="mt-0.5 text-[10px] font-semibold text-amber-700">Eksempeldata</p>}
      </div>
      <div className="text-right">
        <p className="text-base font-bold text-slate-900">{vm.priceText}</p>
        {vm.priceSub && <p className="text-[10px] text-slate-400">{vm.priceSub}</p>}
        {vm.unitText && <p className="text-[10px] text-slate-400">{vm.unitText}</p>}
        {vm.status === "demo" && (
          <p className="mt-0.5 text-[10px] font-semibold text-amber-700">Eksempelberegning</p>
        )}
        {vm.status === "stale" && (
          <p className="mt-0.5 text-[10px] font-semibold text-slate-500">Ikke oppdatert</p>
        )}
        {vm.saving && (
          <p className="mt-0.5 text-[10px] font-bold text-[#165D39]">
            Spar {vm.saving.kr.toFixed(2).replace(".", ",")} kr ({vm.saving.pct} %)
          </p>
        )}
      </div>
      <ChevronRight size={16} className="shrink-0 text-slate-300" />
    </button>
  );
}