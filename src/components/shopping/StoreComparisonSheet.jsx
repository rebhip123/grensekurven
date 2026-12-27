import { X } from "lucide-react";
import StoreComparisonPanel from "@/components/shopping/StoreComparisonPanel";

export default function StoreComparisonSheet({
  open,
  onClose,
  rows = [],
  obsByProduct = {},
  productsById = {},
  matchByProduct = {},
  rate = null,
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="store-compare-title"
      data-testid="store-comparison-sheet"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-[#F9F7F2] shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D5] bg-white px-4 py-3 sm:rounded-t-2xl">
          <h2 id="store-compare-title" className="text-base font-bold text-slate-900">
            Sammenlign butikker
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk butikksammenligning"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <StoreComparisonPanel
            rows={rows}
            obsByProduct={obsByProduct}
            productsById={productsById}
            matchByProduct={matchByProduct}
            rate={rate}
          />
        </div>
      </div>
    </div>
  );
}
