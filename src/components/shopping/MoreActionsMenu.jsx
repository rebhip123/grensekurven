import { useState } from "react";
import { Check, Copy, EyeOff, MoreVertical, Plus, Printer, Store, Trash2, WifiOff } from "lucide-react";

// Samler sekundære handlinger og visningsvalg kompakt i én meny.
export default function MoreActionsMenu({
  hasItems,
  guest,
  hideChecked = false,
  groupByStore = false,
  onToggleHideChecked,
  onToggleGroupByStore,
  onCopy,
  onPrint,
  onToggleCustom,
  onClearAll,
  onOpenChange,
}) {
  const [open, setOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const setMenuOpen = (next) => {
    setOpen(next);
    onOpenChange?.(next || confirmClear);
  };
  const setClearOpen = (next) => {
    setConfirmClear(next);
    onOpenChange?.(open || next);
  };

  const runClear = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      await onClearAll();
      setClearOpen(false);
      setMenuOpen(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        data-testid="more-actions-btn"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Flere handlinger"
        onClick={() => setMenuOpen(!open)}
        className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-xl border border-[#E5E0D5] bg-white px-2.5 text-sm font-semibold text-slate-800 hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
      >
        <MoreVertical size={18} aria-hidden="true" />
        <span>Mer</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
          <div
            role="menu"
            data-testid="more-actions-menu"
            className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-[#E5E0D5] bg-white p-1.5 shadow-lg"
          >
            {onToggleHideChecked && (
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={hideChecked}
                data-testid="menu-hide-checked-btn"
                disabled={!hasItems}
                onClick={() => {
                  onToggleHideChecked();
                  setMenuOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-sm font-medium text-slate-800 hover:bg-[#F9F7F2] disabled:opacity-40"
              >
                <span className="flex items-center gap-2.5">
                  <EyeOff size={16} aria-hidden="true" />
                  Skjul handlede varer
                </span>
                {hideChecked && <Check size={16} className="shrink-0 text-[#165D39]" aria-hidden="true" />}
              </button>
            )}
            {onToggleGroupByStore && (
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={groupByStore}
                data-testid="menu-group-store-btn"
                disabled={!hasItems}
                onClick={() => {
                  onToggleGroupByStore();
                  setMenuOpen(false);
                }}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-sm font-medium text-slate-800 hover:bg-[#F9F7F2] disabled:opacity-40"
              >
                <span className="flex items-center gap-2.5">
                  <Store size={16} aria-hidden="true" />
                  Grupper etter butikk
                </span>
                {groupByStore && <Check size={16} className="shrink-0 text-[#165D39]" aria-hidden="true" />}
              </button>
            )}
            <div className="my-1 border-t border-[#F1EEE6]" />
            <button
              type="button"
              role="menuitem"
              data-testid="menu-add-custom-btn"
              onClick={() => {
                setMenuOpen(false);
                onToggleCustom();
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-slate-800 hover:bg-[#F9F7F2]"
            >
              <Plus size={16} aria-hidden="true" />
              Legg til egen vare
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!hasItems}
              onClick={() => {
                setMenuOpen(false);
                onCopy();
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-slate-800 hover:bg-[#F9F7F2] disabled:opacity-40"
            >
              <Copy size={16} aria-hidden="true" />
              Kopier handleliste
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!hasItems}
              onClick={() => {
                setMenuOpen(false);
                onPrint();
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-slate-800 hover:bg-[#F9F7F2] disabled:opacity-40"
            >
              <Printer size={16} aria-hidden="true" />
              Skriv ut
            </button>
            {guest && (
              <a
                href="/offline/index.html"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-slate-800 hover:bg-[#F9F7F2]"
              >
                <WifiOff size={16} aria-hidden="true" />
                Klargjør uten nett
              </a>
            )}
            <div className="my-1 border-t border-[#F1EEE6]" />
            <button
              type="button"
              role="menuitem"
              data-testid="menu-clear-list-btn"
              disabled={!hasItems}
              onClick={() => {
                setOpen(false);
                setConfirmClear(true);
                onOpenChange?.(true);
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 size={16} aria-hidden="true" />
              Tøm handleliste
            </button>
          </div>
        </>
      )}

      {confirmClear && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-clear-title"
          data-testid="confirm-clear-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl">
            <h2 id="confirm-clear-title" className="text-base font-bold text-slate-900">
              Tømme handlelisten?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Alle varer og egne priser på denne listen blir fjernet. Dette kan ikke angres samlet.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={clearing}
                onClick={() => setClearOpen(false)}
                className="min-h-[44px] rounded-xl border border-[#E5E0D5] px-4 text-sm font-semibold text-slate-700"
              >
                Avbryt
              </button>
              <button
                type="button"
                data-testid="confirm-clear-yes"
                disabled={clearing}
                onClick={runClear}
                className="min-h-[44px] rounded-xl bg-red-700 px-4 text-sm font-bold text-white disabled:opacity-60"
              >
                {clearing ? "Tømmer …" : "Ja, tøm listen"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
