import { useRef, useState } from "react";
import { Check, Plus, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { addFromCard, listAddLabel } from "@/lib/listSave";
import { guestEntities, GUEST_USER } from "@/lib/guestList";

// «+ Legg til 1 pakke» gjelder den svenske varen og den svenske pakningen i
// kortet, alltid én faktisk salgspakning. Knappen ligger utenfor
// produktlenkene, har 44 px trykkflate og egen fokusring, og bekrefter først
// når lagringen faktisk er utført.
export default function AddToListButton({ productId, productName, onAdded, compact = false, iconOnly = false, labelIcon = false }) {
  const submitting = useRef(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState(null);

  const add = async () => {
    setError(null);
    try {
      const result = await addFromCard({
        auth: base44.auth,
        entities: base44.entities,
        productId,
        localGuest: { entities: guestEntities(base44.entities), userId: GUEST_USER },
        holder: submitting,
        onStart: () => setStatus("saving"),
      });
      if (result.skipped || result.redirected) return;
      setStatus("added");
      onAdded?.();
    } catch {
      setStatus("error");
      setError("Kunne ikke lagre varen. Prøv igjen.");
    }
  };

  return (
    <div className={iconOnly ? "shrink-0" : compact ? "mt-1" : "mt-3"}>
      <button
        type="button"
        onClick={add}
        disabled={status === "saving"}
        aria-label={
          productName
            ? `Legg til 1 pakke ${productName} i handlelisten`
            : "Legg til 1 pakke i handlelisten"
        }
        className={`flex min-h-[44px] ${iconOnly ? (labelIcon ? "min-w-[48px] flex-col gap-0 px-1" : "min-w-[44px] gap-2 px-2") : "w-full gap-2 px-3"} items-center justify-center rounded-full border-2 border-[#165D39] bg-white py-1.5 text-sm font-bold text-[#165D39] transition-colors hover:bg-[#EBF1E6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 disabled:opacity-60`}
      >
        {/* Pluss-tegnet står i teksten, så knappen aldri viser to plusser. */}
        {status === "added" && <Check size={16} aria-hidden="true" />}
        {iconOnly && status !== "added" && (status === "saving" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Plus size={labelIcon ? 16 : 20} aria-hidden="true" />)}
        {iconOnly && labelIcon && <span aria-hidden="true" data-testid="home-add-label" className="text-[11px] leading-tight">{status === "added" ? "Lagt til" : status === "saving" ? "Lagrer" : "Liste"}</span>}
        {!iconOnly && (compact && (status === "idle" || status === "error") ? "+ Handleliste · 1 pakke" : listAddLabel(status))}
      </button>
      <p className="sr-only" role="status" aria-live="polite">
        {status === "saving"
          ? "Legger til"
          : status === "added"
            ? "Lagt til i handlelisten"
            : ""}
      </p>
      {error && (
        <p
          className={iconOnly ? "max-w-[96px] break-words text-xs font-medium text-red-700" : "mt-2 break-words text-sm font-medium leading-snug text-red-700"}
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
