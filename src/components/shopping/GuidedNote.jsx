import { Scale } from "lucide-react";
import { guidedSummary } from "@/lib/shopping";

// Merkingen av veiledende varer i handlelisten. Årsaken hentes fra hver
// sammenligning, slik at pris, valutakurs og begge vises ulikt.
export default function GuidedNote({ guidedRows, totalRows }) {
  const text = guidedSummary(guidedRows, totalRows);
  if (!text) return null;
  return (
    <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3">
      <Scale size={14} className="mt-0.5 shrink-0 text-amber-700" />
      <p className="text-[11px] text-amber-800">{text}</p>
    </div>
  );
}