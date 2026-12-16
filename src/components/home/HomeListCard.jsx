import { Link } from "react-router-dom";
import { ArrowRight, ListPlus, ShoppingBasket } from "lucide-react";
import { comparisonView } from "@/lib/listSummaryView";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2";

export default function HomeListCard({ summary }) {
  const items = summary?.count || 0;

  if (!items)
    return (
      <Link
        to="/handleliste"
        className={`flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#165D39] px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 ${FOCUS}`}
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

  const partial = view.hasBasis && summary.compared < items;
  const cheaperInSweden = view.hasBasis && !view.equal && summary.saving > 0;
  return (
    <Link
      to="/handleliste"
      data-testid="home-list-summary"
      className={`flex min-h-[76px] items-center gap-2.5 rounded-xl border px-3 py-2.5 ${cheaperInSweden ? "border-[#D5DFC4] bg-[#EBF1E6]" : "border-[#E5E0D5] bg-white"} transition-colors hover:border-[#ACC9B8] ${FOCUS}`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cheaperInSweden ? "bg-[#165D39]" : "bg-slate-600"}`}>
        <ShoppingBasket size={20} strokeWidth={1.7} className="text-white" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-slate-600">Din handleliste · <span>{items} {items === 1 ? "vare" : "varer"} i listen</span></span>
        {partial && <span className="mt-1 block text-xs font-semibold text-slate-800">Delvis sammenligning · {view.coverage}</span>}
        <span className={`mt-1 block break-words text-xl font-bold leading-tight tabular-nums ${cheaperInSweden ? "text-[#165D39]" : "text-slate-800"}`}>
          {view.headline}
        </span>
        {!partial && <span className="mt-1 block break-words text-xs font-medium text-slate-700">{view.coverage}</span>}
        {partial && <span className="mt-1 block text-xs font-medium text-slate-700">Beløpet gjelder bare de sammenlignede varene.</span>}
      </span>
      <ArrowRight size={18} className="mt-1 shrink-0 text-slate-400" />
    </Link>
  );
}