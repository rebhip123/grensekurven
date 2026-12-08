import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { addFromCard, listAddLabel } from "@/lib/listSave";

// «+ Legg til 1 pakke» gjelder den svenske varen og den svenske pakningen i
// kortet, alltid én faktisk salgspakning. Knappen ligger utenfor
// produktlenkene, har 44 px trykkflate og egen fokusring, og bekrefter først
// når lagringen faktisk er utført.
export default function AddToListButton({ productId, productName, onAdded, compact = false }) {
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
    <div className={compact ? "mt-1" : "mt-3"}>
      <button
        type="button"
        onClick={add}
        disabled={status === "saving"}
        aria-label={
          productName
            ? `Legg til 1 pakke ${productName} i handlelisten`
            : "Legg til 1 pakke i handlelisten"
        }
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#165D39] bg-white px-3 py-1.5 text-sm font-bold text-[#165D39] transition-colors hover:bg-[#EBF1E6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 disabled:opacity-60"
      >
        {/* Pluss-tegnet står i teksten, så knappen aldri viser to plusser. */}
        {status === "added" && <Check size={16} aria-hidden="true" />}
        {compact && (status === "idle" || status === "error") ? "+ Handleliste · 1 pakke" : listAddLabel(status)}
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
          className="mt-2 break-words text-sm font-medium leading-snug text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}