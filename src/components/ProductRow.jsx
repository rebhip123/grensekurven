import { ChevronRight } from "lucide-react";
import CategoryIcon from "@/components/CategoryIcon";
import { Image } from "@/components/ui/image";

export default function ProductRow({ vm, onClick }) {
  const product = vm.product;
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-3 text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#165D39]"
    >
      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F1F4EB]">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt=""
            className="h-12 w-12"
            fittingType="fit"
          />
        ) : (
          <CategoryIcon
            category={product.category || "other"}
            size={20}
            className="text-[#165D39]"
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-slate-900">
          {product.name}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-slate-500">
          {vm.subtitle}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-slate-500">
          {[vm.flag, vm.storeText].filter(Boolean).join(" ")}
          {vm.dateText ? ` · ${vm.dateText}` : ""}
        </p>
        {vm.unitText && (
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            {vm.unitText}
          </p>
        )}
        {vm.pairText && (
          <p className="mt-0.5 truncate text-[11px] font-semibold text-[#45614C]">
            {vm.pairLabel || "Referanse"}: {vm.pairText}
          </p>
        )}
        {vm.unitPairText && (
          <p className="mt-0.5 text-[11px] text-slate-500">
            Enhetspris: {vm.unitPairText}
          </p>
        )}
        {vm.savingText && (
          <p
            className={`mt-0.5 text-[11px] font-bold ${
              vm.status === "ok" ? "text-[#165D39]" : "text-amber-800"
            }`}
          >
            {vm.savingText}
          </p>
        )}
        {vm.conditions?.length > 0 && (
          <p className="mt-0.5 text-[11px] font-medium text-amber-800">
            {vm.conditions.join(" · ")}
          </p>
        )}
        {vm.offerText && (
          <p className="mt-0.5 text-[11px] leading-snug text-amber-800">
            {vm.offerText}
          </p>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-bold tracking-tight text-slate-900">
          {vm.priceText}
        </p>
        {vm.priceSub && (
          <p className="text-[11px] text-slate-500">{vm.priceSub}</p>
        )}

        {vm.demo && (
          <p className="text-[10px] font-semibold text-amber-700">
            Eksempeldata
          </p>
        )}
      </div>
      <ChevronRight size={16} className="shrink-0 text-slate-300" />
    </button>
  );
}