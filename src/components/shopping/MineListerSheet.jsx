import { ChevronRight, Heart, ListChecks, RotateCcw, X } from "lucide-react";

// Kompakt panel for Ferdige lister, Mine faste og Handle på nytt.
// «Handle på nytt» vises kun når minst én vare er krysset av som handlet.
export default function MineListerSheet({
  open,
  onClose,
  checkedCount = 0,
  onOpenPresets,
  onOpenFavorites,
  onShopAgain,
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mine-lister-title"
      data-testid="mine-lister-sheet"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D5] px-4 py-3">
          <h2 id="mine-lister-title" className="text-base font-bold text-slate-900">
            Mine lister
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk Mine lister"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2 p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            data-testid="open-presets-btn"
            onClick={() => {
              onClose();
              onOpenPresets();
            }}
            className="flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-[#E5E0D5] bg-white px-3 text-left hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF1E6] text-[#165D39]">
              <ListChecks size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-slate-900">Ferdige lister</span>
              <span className="block text-xs text-slate-600">Velg fra forhåndslagde lister med ekte varer</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="open-favorites-btn"
            onClick={() => {
              onClose();
              onOpenFavorites();
            }}
            className="flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-[#E5E0D5] bg-white px-3 text-left hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF1E6] text-[#165D39]">
              <Heart size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-slate-900">Mine faste</span>
              <span className="block text-xs text-slate-600">Dine lagrede favorittvarer med oppdatert pris</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
          </button>

          {checkedCount > 0 && (
            <button
              type="button"
              data-testid="shop-again-btn"
              onClick={() => {
                onClose();
                onShopAgain();
              }}
              className="flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-[#165D39] bg-[#EBF1E6] px-3 text-left hover:bg-[#dfe9d7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#165D39] text-white">
                <RotateCcw size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-[#17482E]">Handle på nytt</span>
                <span className="block text-xs text-[#45614C]">
                  Nullstill avkryssing på {checkedCount} {checkedCount === 1 ? "vare" : "varer"} (beholder varer og priser)
                </span>
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
