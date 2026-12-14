import { Link } from "react-router-dom";
import { ArrowRight, ListPlus, ShoppingBasket } from "lucide-react";
import { comparisonView, nokText } from "@/lib/listSummaryView";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2";

// Svensk prisoverslag gjelder hele pakker, ikke samme mengde. Det står derfor på
// sin egen linje, med sin egen prisdekning.
function estimateLine({ estimate, priced, count }) {
  if (estimate == null) return "Svensk prisoverslag – hele pakker mangler";
  return `Svensk prisoverslag – hele pakker: ${nokText(estimate)} · pris for ${priced} av ${count} varer`;
}

export default function HomeListCard({ summary }) {
  const items = summary?.count || 0;

  if (!items)
    return (
      <Link
        to="/handleliste"
        className={`mt-3 flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-[#165D39] px-4 py-3.5 text-sm font-bold text-white transition-opacity hover:opacity-90 ${FOCUS}`}
      >
        <ListPlus size={18} />
        {summary?.count === null ? "Åpne handleliste" : "Lag din første handleliste"}
      </Link>
    );

  const view = comparisonView({
    saving: summary.saving,
    count: summary.compared,
    total: items,
  });

  return (
    <Link
      to="/handleliste"
      data-testid="home-list-summary"
      className={`mt-3 flex min-h-[64px] items-start gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-4 transition-colors hover:border-[#ACC9B8] ${FOCUS}`}
    >
      <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#165D39]">
        <ShoppingBasket size={20} strokeWidth={1.7} className="text-white" />
      </span>
      <span className="min-w-0 flex-1">
        {/* Hovedtallet: prisforskjellen for samme valgte mengde. */}
        <span className="block break-words text-lg font-bold leading-snug text-[#165D39]">
          {view.headline}
        </span>
        <span className="mt-0.5 block break-words text-sm font-semibold text-slate-700">
          {view.coverage}
        </span>
        <span className="mt-1 block break-words text-[13px] leading-relaxed text-slate-500">
          {estimateLine(summary)}
        </span>
        <span className="mt-1 block text-sm font-medium text-slate-600">
          {items} {items === 1 ? "vare" : "varer"} i listen
        </span>
      </span>
      <ArrowRight size={18} className="mt-1 shrink-0 text-slate-400" />
    </Link>
  );
}