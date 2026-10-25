import { ChevronRight, ShoppingBasket } from "lucide-react";

export default function ProductRow({ vm, onClick }) {
  return (
    <button
      onClick={onClick}
      className="group w-full rounded-2xl border border-[#E5E0D5] bg-white p-4 text-left transition-all hover:border-[#ACC9B8] hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#165D39]"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F1F4EB] text-lg">
          {vm.product.image_url ? (
            <img
              src={vm.product.image_url}
              alt=""
              loading="lazy"
              className="h-full w-full object-contain"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <ShoppingBasket
              size={22}
              strokeWidth={1.5}
              className="text-[#165D39]"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug text-slate-900">
            {vm.product.name}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{vm.subtitle}</p>
          {vm.demo && (
            <p className="mt-0.5 text-[10px] font-semibold text-amber-700">
              Eksempeldata
            </p>
          )}
        </div>
        <ChevronRight size={16} className="mt-1 shrink-0 text-slate-300" />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0 text-[10px] leading-relaxed text-slate-500">
          <p className="font-medium text-slate-700">
            {vm.flag} {vm.storeText}
          </p>
          <p>{vm.dateText}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-base font-bold tracking-tight text-slate-900">
            {vm.priceText}
          </p>
          {vm.priceSub && (
            <p className="text-[10px] text-slate-400">{vm.priceSub}</p>
          )}
          {vm.unitText && (
            <p className="text-[10px] text-slate-400">{vm.unitText}</p>
          )}
          {vm.status === "demo" && (
            <p className="mt-0.5 text-[10px] font-semibold text-amber-700">
              Eksempelberegning
            </p>
          )}
          {vm.saving && (
            <p className="mt-0.5 text-[10px] font-bold text-[#165D39]">
              Ca. spart {vm.saving.kr.toFixed(2).replace(".", ",")} kr (
              {vm.saving.pct} %){vm.guided ? " · veiledende" : ""}
            </p>
          )}
        </div>
      </div>
      {vm.saving && (
        <p className="mt-1 text-right text-[10px] text-slate-500">
          {vm.savingBasis}
        </p>
      )}
      {vm.conditions?.length > 0 && (
        <div className="mt-3 border-t border-[#F1EEE6] pt-2 text-[10px] leading-relaxed text-amber-800">
          {vm.conditions.join(" · ")}
        </div>
      )}
    </button>
  );
}