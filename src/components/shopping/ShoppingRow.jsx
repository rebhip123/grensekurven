import { Trash2 } from "lucide-react";
import ShoppingItemThumb from "./ShoppingItemThumb";
import ShoppingRowSide from "./ShoppingRowSide";
import ShoppingRowDiff from "./ShoppingRowDiff";
import ShoppingRowControls from "./ShoppingRowControls";

// Ett kort per vare: varens eget bilde, navn, merke og pakning, Norge og
// Sverige side ved side, én tydelig prisforskjell, mengdevalg og fjern-knapp.
export default function ShoppingRow({ view, saving, onRemove, controls, ownPrice }) {
  return (
    <article className="rounded-3xl border border-[#E5E0D5] bg-white p-4">
      <div className="flex items-start gap-3">
        <ShoppingItemThumb product={view.product} />
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-base font-bold leading-snug text-slate-900">
            {view.name}
          </h3>
          {view.brand && (
            <p className="break-words text-sm leading-snug text-slate-600">
              {view.brand}
            </p>
          )}
          {view.packageLabel && (
            <p className="break-words text-sm leading-snug text-slate-600">
              {view.packageLabel}
            </p>
          )}
          {view.selectedText && (
            <p className="mt-1 break-words text-sm font-semibold leading-snug text-slate-700">
              Valgt mengde: {view.selectedText}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Fjern ${view.name}`}
          className="-mr-1 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
        >
          <Trash2 size={18} />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <ShoppingRowSide country="🇳🇴 Norge" side={view.no} />
        <ShoppingRowSide country="🇸🇪 Sverige" side={view.se} />
      </div>

      <ShoppingRowDiff diff={view.diff} />
      {view.memberNote && (
        <p className="mt-2 break-words text-[13px] leading-snug text-amber-800">
          {view.memberNote}
        </p>
      )}
      <ShoppingRowControls {...controls} />
      {ownPrice}
    </article>
  );
}