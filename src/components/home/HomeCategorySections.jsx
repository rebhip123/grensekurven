import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import CategoryIcon from "@/components/CategoryIcon";
import { categoryHighlights } from "@/lib/homeCategorySections";
import HomeComparisonCard from "@/components/home/HomeComparisonCard";

export default function HomeCategorySections({ all, excluded, onListChange }) {
  const sections = categoryHighlights(all, excluded);
  return <details data-testid="home-more-picks" className="mt-3 rounded-xl border border-[#E5E0D5] bg-white">
    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 py-2"><span className="block">Flere gode kjøp</span><span className="block text-xs font-normal text-slate-600">Utvalgte sammenligninger etter varetype.</span></span><ArrowRight size={16} className="shrink-0" aria-hidden="true" />
    </summary>
    <div className="space-y-2 border-t border-[#E5E0D5] px-2 pb-2">
    {sections.map(section => <section key={section.id} aria-label={section.title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
          <CategoryIcon category={section.id} size={18} className="text-[#165D39]" />{section.title}
        </h2>
        <Link to={`/sok?kategori=${section.id}`}
          className="flex min-h-[44px] shrink-0 items-center gap-1 text-sm font-bold text-[#165D39]">Se alle <ArrowRight size={14} /></Link>
      </div>
      {section.cards.length > 0 ?
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label={`${section.title} – utvalgte sammenligninger`}>
          {section.cards.slice(0, 2).map(card => <HomeComparisonCard key={card.match_id} card={card} onListChange={onListChange} compact />)}
        </div> :
        <p className="text-xs text-slate-600">Se vareutvalget og tilgjengelige priser.</p>}
    </section>)}
    </div>
  </details>;
}
