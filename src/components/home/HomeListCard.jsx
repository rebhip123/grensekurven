import { Link } from "react-router-dom";
import { ArrowRight, ShoppingBasket } from "lucide-react";
import { comparisonView } from "@/lib/listSummaryView";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2";

export default function HomeListCard({ summary }) {
  const items = summary?.count || 0;
  const view = comparisonView({
    saving: summary?.saving,
    count: summary?.compared,
    total: items,
  });
  const cheaperInSweden = view.hasBasis && !view.equal && summary.saving > 0;
  return (
    <Link
      to="/handleliste"
      data-testid={items ? "home-list-summary" : undefined}
      className={`flex min-h-[100px] min-w-0 flex-col items-start gap-1 rounded-2xl border border-[#D5DFC4] bg-[#EBF1E6] p-3 text-[#165D39] transition-colors hover:border-[#ACC9B8] ${FOCUS}`}
    >
      <span className="flex w-full items-center justify-between gap-1" aria-hidden="true">
        <ShoppingBasket size={22} strokeWidth={1.8} /><ArrowRight size={16} />
      </span>
      <span className="text-base font-bold leading-tight">Handleliste</span>
      {items ? (
        <>
          <span className="text-xs font-medium leading-tight text-slate-700">{items} {items === 1 ? "vare" : "varer"} i listen</span>
          <span className={`block break-words text-sm font-bold leading-tight tabular-nums ${cheaperInSweden ? "text-[#165D39]" : "text-slate-800"}`}>{view.headline}</span>
          <span className="text-xs leading-tight text-slate-700">{view.coverage}</span>
        </>
      ) : (
        <span className="text-xs leading-tight text-slate-700">{summary?.count === null ? "Åpne handleliste" : "Lag din første handleliste"}</span>
      )}
    </Link>
  );
}
