import ReferenceCredit from "@/components/ReferenceCredit";
import { compactNokText } from "@/lib/compactPriceDisplay";
import { Trash2 } from "lucide-react";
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
  return (
    <article className={`rounded-xl border border-[#E5E0D5] p-2 ${checked ? "bg-[#F1F4EE]" : "bg-white"}`}>
      <div className="flex items-start gap-2">
        {onCheck && <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
          <input type="checkbox" aria-label={`Handlet ${view.name}`} checked={checked}
            onChange={e => onCheck(e.target.checked)}
            className="h-6 w-6 cursor-pointer accent-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]" />
        </label>}
        <ShoppingItemThumb product={view.product} />
        <div className="min-w-0 flex-1">
          <h3 className={`break-words text-sm font-bold leading-snug ${checked ? "text-slate-600 line-through" : "text-slate-900"}`}>{view.name}</h3>
          <p className="break-words text-xs leading-snug text-slate-600">
            {[view.brand, view.packageLabel].filter(Boolean).join(" · ")}
          </p>
          {view.selectedText && controls.mode !== "packages" && <p className="text-xs text-slate-600">Valgt mengde: {view.selectedText}</p>}
          {view.se.outlayText ? (
            <p className="mt-1 break-words text-sm font-bold text-[#165D39]">🇸🇪 {compactNokText(view.se.outlayText)} <span className="text-xs font-normal text-slate-600">· {view.product?.sold_by_weight || controls.mode !== "packages" ? view.se.outlayNote || "valgt mengde" : "hele pakker"}</span></p>
          ) : <p className="mt-1 text-xs font-semibold text-amber-800">Svensk pris mangler</p>}
          {view.se.outlayText && (view.se.priceTypeLine || view.se.conditions?.length > 0) && (
            <p data-testid="shopping-visible-price-terms" className="break-words text-xs leading-snug text-amber-800">
              {[view.se.priceTypeLine, ...(view.se.conditions || [])].filter(Boolean).join(" · ")}
            </p>
          )}
          {view.diff.tone === "confirmed" && view.diff.text && <p className="break-words text-xs font-medium text-[#165D39]">{view.diff.text}</p>}
          {view.diff.tone !== "confirmed" && <p className="break-words text-xs font-medium text-amber-800">{view.diff.tone === "guided" ? "Veiledende – ikke bekreftet" : view.diff.tone === "demo" ? "Eksempeldata" : "Ikke sammenlignet"}</p>}
        </div>
        <button type="button" onClick={onRemove} aria-label={`Fjern ${view.name}`}
          disabled={saving}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-slate-400 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50">
          <Trash2 size={18} />
        </button>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 border-t border-[#F1EEE6]">
        <ShoppingRowControls {...controls} compact />
        <details className="min-w-0 flex-1 basis-[80px] open:basis-full">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">{hasTerms ? "Pris / vilkår" : "Prisdetaljer"}</summary>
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
