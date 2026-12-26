import ReferenceCredit from "@/components/ReferenceCredit";
import { compactShoppingTerms } from "@/lib/shoppingRowView";
import { compactNokText } from "@/lib/compactPriceDisplay";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { referenceImageFor } from "@/lib/referenceImages";
import ShoppingItemThumb from "./ShoppingItemThumb";
import ShoppingRowSide from "./ShoppingRowSide";
import ShoppingRowDiff from "./ShoppingRowDiff";
import ShoppingRowControls from "./ShoppingRowControls";

// Presentation only: use the same check, amount and delete handlers.
export default function ShoppingRow({ view, saving, onRemove, controls, ownPrice, onEditOwnPrice, checked = false, onCheck }) {
  const reference = referenceImageFor(view.product);
  const hasTerms = Boolean(view.memberNote || [view.no, view.se].some(s => s.conditions?.length || s.priceTypeLine || s.notice || s.extraNote || s.alternative));
  const visibleTerms = compactShoppingTerms(view.se);
  const hasOutlay = Boolean(view.se.outlayText);
  const isPackMode = controls.mode === "packages" && !view.product?.sold_by_weight;
  // The list item can be Norwegian, and the number of Swedish packs can differ.
  const outlayBasis = !isPackMode ? view.se.outlayNote || "valgt mengde" : view.product?.country !== "SE"
    ? (view.se.outlayNote?.replace(/\bpakker?\b/g, "svensk" + (view.se.outlayPackages === 1 ? " pk." : "e pk.")) || (view.se.outlayPackages != null ? `for ${view.se.outlayPackages} ${view.se.outlayPackages === 1 ? "svensk" : "svenske"} pk.` : null))
    : null;
  return (
    <article data-testid="shopping-row" className={`rounded-xl border px-2 py-1 sm:py-1.5 ${checked ? "border-[#D5DFC4] bg-[#F1F4EE]" : "border-[#E5E0D5] bg-white"}`}>
      <div className="flex min-w-0 items-start gap-1.5">
        <div className="flex shrink-0 flex-col items-center gap-1 min-[375px]:flex-row min-[375px]:items-start min-[375px]:gap-1.5">
          {onCheck && <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
            <input type="checkbox" aria-label={`Handlet ${view.name}`} checked={checked}
              onChange={e => onCheck(e.target.checked)}
              className="h-6 w-6 cursor-pointer accent-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]" />
          </label>}
          <ShoppingItemThumb product={view.product} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className={`break-words text-sm font-bold leading-tight ${checked ? "text-slate-600 line-through" : "text-slate-900"}`}>{view.name}</h3>
          <p className="break-words text-xs leading-tight text-slate-600">
            {[view.brand, view.packageLabel].filter(Boolean).join(" · ")}
          </p>
          {view.selectedText && controls.mode !== "packages" && <p className="text-xs text-slate-600">Valgt: {view.selectedText}</p>}
          <div className="mt-0.5 flex min-w-0 items-center gap-1">
            {view.se.sekOutlay != null || hasOutlay ? (
              <p data-testid="shopping-row-price" className="min-w-0 flex-1 break-words text-base font-bold leading-tight tabular-nums text-[#165D39]">
                🇸🇪 {view.se.sekOutlay != null
                  ? `${view.se.sekOutlay.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SEK`
                  : compactNokText(view.se.outlayText).replace(/ kr$/, " NOK")}
                {view.se.sekOutlay != null && hasOutlay && (
                  <span className="ml-1.5 text-xs font-medium text-slate-600">
                    ({compactNokText(view.se.outlayText).replace(/ kr$/, " NOK")})
                  </span>
                )}
                {view.se.sekOutlay != null && !hasOutlay && (
                  <span className="ml-1.5 text-xs font-medium text-amber-800">
                    · NOK utilgjengelig
                  </span>
                )}
                {outlayBasis && <span data-testid="shopping-outlay-basis" className="text-xs font-normal text-slate-600"> · {outlayBasis}</span>}
              </p>
            ) : (
              <p data-testid="shopping-row-price" className="min-w-0 flex-1 text-xs font-semibold text-amber-800">
                {view.se.available ? "Svensk pris kan ikke beregnes" : "Svensk pris mangler"}
              </p>
            )}
            {onEditOwnPrice && view.canRecordOwnSePrice && (
              <button
                type="button"
                data-testid="edit-own-se-price-btn"
                onClick={onEditOwnPrice}
                aria-label={`Rediger egen svensk pris for ${view.name}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#165D39] hover:bg-[#EBF1E6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
              >
                <Pencil size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          {view.no.referenceText && view.diff.tone === "confirmed" && (
            <p data-testid="shopping-row-no-price" className="text-xs leading-tight tabular-nums text-slate-600">
              🇳🇴 Norsk: {compactNokText(view.no.referenceText).replace(/ kr$/, " NOK")}
            </p>
          )}
          {view.personalSe && (
            <p className="text-xs text-slate-600">Egen svensk pris · kun din liste</p>
          )}
          {view.se.hasUnknownDeposit && (
            <p className="text-xs font-medium text-amber-800">Pant kan komme i tillegg</p>
          )}
          {visibleTerms && <p data-testid="shopping-visible-price-terms" className="break-words text-xs leading-tight text-amber-800">{visibleTerms}</p>}
          {view.diff.tone === "confirmed" && view.diff.text && <p className={`break-words text-xs font-medium leading-tight ${view.diff.cheaperInSweden ? "text-[#165D39]" : "text-slate-600"}`}>{view.diff.compactText || view.diff.text}</p>}
          {view.diff.tone !== "confirmed" && (hasOutlay || view.diff.tone !== "neutral") && <p className="break-words text-xs font-medium leading-tight text-amber-800">{view.diff.tone === "guided" ? "Veiledende – ikke bekreftet" : view.diff.tone === "demo" ? "Eksempeldata" : "Ikke sammenlignet"}</p>}
        </div>
      </div>
      <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-1 border-t sm:mt-1 border-[#F1EEE6] pt-0.5">
        <div className="order-1 min-w-0"><ShoppingRowControls {...controls} packageCaption={view.product?.country === "NO" ? "norske pk." : "pk."} compact showModeSwitch={false} /></div>
        <details data-testid="shopping-row-details" className="order-2 min-w-0 flex-1 open:order-4 open:basis-full">
        <summary className="flex min-h-[44px] cursor-pointer items-center justify-end gap-1 text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">{hasTerms ? "Pris / vilkår" : "Prisdetaljer"}<ChevronDown size={14} className="shrink-0" aria-hidden="true" /></summary>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-[#F1EEE6] pb-1">
          <span className="text-xs font-semibold text-slate-600">Mengdevalg</span>
          <button type="button" onClick={() => controls.onMode(controls.mode === "packages" ? "amount" : "packages")}
            className="min-h-[44px] rounded-lg border border-[#E5E0D5] px-3 text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">{controls.mode === "packages" ? "Velg mengde" : "Velg pakker"}</button>
        </div>
        <div data-testid="shopping-expanded-prices" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ShoppingRowSide country="🇳🇴 Norge" side={view.no} />
          <ShoppingRowSide country="🇸🇪 Sverige" side={view.se} />
        </div>
        <ShoppingRowDiff diff={view.diff} />
        {view.memberNote && <p className="mt-2 break-words text-[13px] text-amber-800">{view.memberNote}</p>}
        {reference && <p className="mt-2 break-words text-xs text-slate-600">Referansebilde: {reference.label} · <ReferenceCredit reference={reference} /></p>}
        {ownPrice}
        </details>
        <button type="button" onClick={onRemove} aria-label={`Fjern ${view.name}`}
          disabled={saving}
          className="order-3 ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50">
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
