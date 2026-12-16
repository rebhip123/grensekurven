import { Minus, Plus } from "lucide-react";

const UNIT_OPTIONS = ["kg", "g", "l", "ml", "stk"];

const TAP =
  "flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2";
const FIELD =
  "min-h-[44px] rounded-xl border border-[#E5E0D5] px-3 text-sm font-bold text-slate-900 outline-none focus-visible:border-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-1";

// Mengdevalg: pakker med store trykkflater, eller en ønsket mengde i kg/g/l/ml/
// stk. «Lagrer …» vises til skrivingen er bekreftet, og et mislykket forsøk
// meldes i listen over.
export default function ShoppingRowControls({
  mode,
  quantity,
  amountValue,
  unit,
  saving,
  onMode,
  onQty,
  onAmountChange,
  onCommitAmount,
  onUnitChange,
  compact = false,
  packageCaption = "pk.",
  showModeSwitch = true,
}) {
  const tab = (value) =>
    mode === value
      ? "min-h-[44px] min-w-[44px] rounded-full bg-white px-3 text-sm font-bold text-slate-900 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
      : "min-h-[44px] min-w-[44px] rounded-full px-3 text-sm font-semibold text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]";
  return (
    <div className={compact ? "flex min-w-0 flex-wrap items-center gap-1" : "mt-3 border-t border-[#F1EEE6] pt-3"}>
      {compact ? null : <div className="inline-flex rounded-full bg-[#F1EEE6] p-0.5" role="group" aria-label="Mengdevalg">
        <button
          type="button"
          onClick={() => onMode("packages")}
          aria-pressed={mode === "packages"}
          className={tab("packages")}
        >
          Pakker
        </button>
        <button
          type="button"
          onClick={() => onMode("amount")}
          aria-pressed={mode === "amount"}
          className={tab("amount")}
        >
          Mengde
        </button>
      </div>}

      {mode === "packages" ? (
        <div className={compact ? "flex items-center rounded-full border border-[#E5E0D5]" : "mt-2 flex items-center gap-1 rounded-full border border-[#E5E0D5] px-2 py-1"}>
          <button type="button" onClick={() => onQty(-1)} disabled={quantity <= 1} className={TAP + " disabled:opacity-40"} aria-label="Færre pakker">
            <Minus size={16} />
          </button>
          <span className="min-w-8 text-center text-base font-bold tabular-nums text-slate-900">
            {quantity}{compact && <span className="block whitespace-nowrap px-0.5 text-[10px] font-medium leading-none text-slate-600">{packageCaption}</span>}
          </span>
          <button type="button" onClick={() => onQty(1)} disabled={quantity >= 99} className={TAP + " disabled:opacity-40"} aria-label="Flere pakker">
            <Plus size={16} />
          </button>
          {!compact && <span className="pr-2 text-sm font-medium text-slate-600">pakker</span>}
        </div>
      ) : (
        <div className={compact ? "flex flex-wrap items-center gap-1" : "mt-2 flex flex-wrap items-center gap-2"}>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={amountValue}
            onChange={(event) => onAmountChange(event.target.value)}
            onBlur={onCommitAmount}
            aria-label="Ønsket mengde"
            className={`w-24 ${FIELD}`}
          />
          <select
            value={unit}
            onChange={(event) => onUnitChange(event.target.value)}
            aria-label="Enhet"
            className={FIELD}
          >
            {UNIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      )}

      {compact && showModeSwitch && <button type="button" onClick={() => onMode(mode === "packages" ? "amount" : "packages")}
        className="min-h-[44px] rounded-lg px-1 text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">{mode === "packages" ? "Mengde" : "Pakker"}</button>}
      {saving && (
        <p className="mt-1 text-[13px] font-medium text-slate-500" role="status">
          Lagrer …
        </p>
      )}
    </div>
  );
}