import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import CategoryIcon from "@/components/CategoryIcon";
import ProductThumb from "@/components/ProductThumb";
import { categoryHighlights } from "@/lib/homeCategorySections";
import { fmtDate } from "@/lib/pricing";
import { compactNokText, compactUnitNok } from "@/lib/compactPriceDisplay";

function MiniSide({ view, flag }) {
  const unitAmount = /^\s*\//.test(view.amountSuffix || "");
  const exactAmount = view.priceLabel !== "Vanlig pris" || view.validUntil || view.conditions.length > 0;
  return <div className="min-w-0">
    <div className="flex flex-col items-start gap-1">
      <ProductThumb product={view.product} size={56} alt="" />
      <span className="min-w-0 break-words text-sm font-semibold">{flag} {view.name}</span>
    </div>
    <p className="break-words text-xs text-slate-600">{view.brand} · {view.packageLabel}</p>
    {!unitAmount && <p className="break-words text-sm font-bold">{compactUnitNok(view.unitValue, view.unit, view.approximated)}</p>}
    <p className="break-words text-xs">{exactAmount ? view.amountText : compactNokText(view.amountText, { unit: unitAmount ? view.amountSuffix.trim().slice(1) : null })}{view.amountSuffix}</p>
    {view.original && <p className="text-xs">{view.original}</p>}
    <p className="break-words text-xs text-slate-600">{view.storeLine || view.sourceLabel}</p>
    {(view.priceLabel !== "Vanlig pris" || view.validUntil) && <p className="break-words text-xs font-medium text-amber-800">{view.priceLabel}{view.validUntil ? " · Til " + fmtDate(view.validUntil) : ""}</p>}
    {view.conditions.length > 0 && <p className="break-words text-xs font-medium text-amber-800">{view.conditions.join(" · ")}</p>}
    {!view.hasRegular && <p className="text-xs text-amber-800">Ordinær pris mangler</p>}
  </div>;
}

function MiniCard({ card }) {
  const { view } = card;
  return <Link to={`/produkt/${card.noSide.product.id}`}
    className="block h-full w-[min(78vw,272px)] shrink-0 rounded-xl border border-[#E5E0D5] bg-white p-2.5 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
    <p className="break-words text-sm font-bold">{card.title}</p>
    <p className="mt-1 break-words text-sm font-bold text-[#165D39]">{view.diffText}</p>
    <p className="text-xs text-slate-600">{card.pair.label}</p>
    <div className="mt-2 grid grid-cols-2 gap-2">
      <MiniSide flag="🇳🇴" view={view.no} />
      <MiniSide flag="🇸🇪" view={view.se} />
    </div>
    {view.pairText && <p className="mt-1 break-words text-xs text-slate-600">{view.pairText}</p>}
    {view.differences?.length > 0 && <p className="mt-1 break-words text-xs text-slate-600">{view.differences.map(d => d.tekst).join(" · ")}</p>}
    <span className="mt-1 flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#165D39]">Se detaljer <ArrowRight size={14} /></span>
  </Link>;
}

export default function HomeCategorySections({ all, excluded }) {
  const sections = categoryHighlights(all, excluded);
  return <div className="mt-4 space-y-3">
    {sections.map(section => <section key={section.id} aria-label={section.title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
          <CategoryIcon category={section.id} size={18} className="text-[#165D39]" />{section.title}
        </h2>
        <Link to={`/sok?kategori=${section.id}`}
          className="flex min-h-[44px] shrink-0 items-center gap-1 text-sm font-bold text-[#165D39]">Se alle <ArrowRight size={14} /></Link>
      </div>
      {section.cards.length > 0 ?
        <div className="flex items-stretch gap-2 overflow-x-auto pb-2" aria-label={`${section.title} – utvalgte sammenligninger`}>
          {section.cards.map(card => <MiniCard key={card.match_id} card={card} />)}
        </div> :
        <p className="text-xs text-slate-600">Se vareutvalget og tilgjengelige priser.</p>}
    </section>)}
  </div>;
}
