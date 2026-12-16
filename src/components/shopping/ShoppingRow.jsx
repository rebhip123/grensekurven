import ReferenceCredit from "@/components/ReferenceCredit";
import { compactNokText } from "@/lib/compactPriceDisplay";
import { ChevronDown, Trash2 } from "lucide-react";
import { referenceImageFor } from "@/lib/referenceImages";
import ShoppingItemThumb from "./ShoppingItemThumb";
import ShoppingRowSide from "./ShoppingRowSide";
import ShoppingRowDiff from "./ShoppingRowDiff";
import ShoppingRowControls from "./ShoppingRowControls";

// Default is a small shopping row. Keep exact calculations and controls
// available without a different save path or changing the stored list.
export default function ShoppingRow({ view, saving, onRemove, controls, ownPrice, checked = false, onCheck }) {
  const reference = referenceImageFor(view.product);
  const hasTerms = Boolean(view.memberNote || [view.no, view.se].some(s => s.conditions?.length || s.priceTypeLine || s.notice || s.extraNote || s.alternative));
  // Keep the card scannable in the shop. Only the price type and pant stay
  // visible; complete conditions remain one tap away in the details.
  const visibleConditions = (view.se.conditions || []).filter(term => /pant/i.test(term));
  const hiddenConditionCount = Math.max(0, (view.se.conditions || []).length - visibleConditions.length);
  const visibleTerms = [view.se.priceTypeLine, ...visibleConditions].filter(Boolean).join(" · ");
  return (
    <article data-testid="shopping-row" className={`relative rounded-xl border px-2 py-1.5 ${checked ? "border-[#D5DFC4] bg-[#F1F4EE]" : "border-[#E5E0D5] bg-white"}`}>
      <button type="button" onClick={onRemove} aria-label={`Fjern ${view.name}`}
        disabled={saving}
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50">
        <Trash2 size={18} aria-hidden="true" />
      </button>
      <div className="flex items-start gap-1.5 pr-9">
        {onCheck && <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
          <input type="checkbox" aria-label={`Handlet ${view.name}`} checked={checked}
            onChange={e => onCheck(e.target.checked)}
            className="h-6 w-6 cursor-pointer accent-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]" />
        </label>}
        <ShoppingItemThumb product={view.product} />
        <div className="min-w-0 flex-1">
          <h3 className={`break-words text-base font-bold leading-tight ${checked ? "text-slate-600 line-through" : "text-slate-900"}`}>{view.name}</h3>
          <p className="break-words text-xs leading-snug text-slate-600">
            {[view.brand, view.packageLabel].filter(Boolean).join(" · ")}
          </p>
          {view.selectedText && controls.mode !== "packages" && <p className="text-xs text-slate-600">Valgt mengde: {view.selectedText}</p>}
          {view.se.outlayText ? (
            <p className="mt-0.5 break-words text-sm font-bold leading-tight tabular-nums text-[#165D39]">🇸🇪 {compactNokText(view.se.outlayText)} <span className="text-xs font-normal text-slate-600">· {view.product?.sold_by_weight || controls.mode !== "packages" ? view.se.outlayNote || "valgt mengde" : "hele pakker"}</span></p>
          ) : <p className="mt-1 text-xs font-semibold text-amber-800">Svensk pris mangler</p>}
          {view.se.outlayText && visibleTerms && (
            <p data-testid="shopping-visible-price-terms" className="break-words text-xs leading-snug text-amber-800">
              {visibleTerms}{hiddenConditionCount > 0 ? " · Se vilkår" : ""}
            </p>
          )}
          {view.diff.tone === "confirmed" && view.diff.text && <p className="break-words text-xs font-medium text-[#165D39]">{view.diff.text}</p>}
          {view.diff.tone !== "confirmed" && <p className="break-words text-xs font-medium text-amber-800">{view.diff.tone === "guided" ? "Veiledende – ikke bekreftet" : view.diff.tone === "demo" ? "Eksempeldata" : "Ikke sammenlignet"}</p>}
        </div>
      </div>
      <div className="mt-1.5 flex min-w-0 items-center gap-1 border-t border-[#F1EEE6] pt-1">
        <ShoppingRowControls {...controls} compact showModeSwitch={false} />
        <details data-testid="shopping-row-details" className="min-w-0 flex-1 open:basis-full">
        <summary className="flex min-h-[44px] cursor-pointer items-center justify-end gap-1 text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">{hasTerms ? "Pris / vilkår" : "Prisdetaljer"}<ChevronDown size={14} className="shrink-0" aria-hidden="true" /></summary>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-[#F1EEE6] pb-1">
          <span className="text-xs font-semibold text-slate-600">Mengdevalg</span>
          <button type="button" onClick={() => controls.onMode(controls.mode === "packages" ? "amount" : "packages")}
            className="min-h-[44px] rounded-lg border border-[#E5E0D5] px-3 text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">{controls.mode === "packages" ? "Velg mengde" : "Velg pakker"}</button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ShoppingRowSide country="🇳🇴 Norge" side={view.no} />
          <ShoppingRowSide country="🇸🇪 Sverige" side={view.se} />
        </div>
        <ShoppingRowDiff diff={view.diff} />
        {view.memberNote && <p className="mt-2 break-words text-[13px] text-amber-800">{view.memberNote}</p>}
        {reference && <p className="mt-2 break-words text-xs text-slate-600">Referansebilde: {reference.label} · <ReferenceCredit reference={reference} /></p>}
        {ownPrice}
        </details>
      </div>
    </article>
  );
}
