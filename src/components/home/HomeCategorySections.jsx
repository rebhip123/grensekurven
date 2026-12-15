import { compactPhotoSides } from "@/lib/referenceImages";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import CategoryIcon from "@/components/CategoryIcon";
import ProductThumb from "@/components/ProductThumb";
import AddToListButton from "@/components/home/AddToListButton";
import { categoryHighlights } from "@/lib/homeCategorySections";
import { fmtDate } from "@/lib/pricing";
import { compactNokText, compactUnitNok } from "@/lib/compactPriceDisplay";
import { quickAddProduct } from "@/lib/mobileCards";

function MiniSide({ view, flag }) {
  const unitAmount = /^\s*\//.test(view.amountSuffix || "");
  const exactAmount = view.priceLabel !== "Vanlig pris" || view.validUntil || view.conditions.length > 0;
  return <div className="min-w-0 border-t border-[#F1EEE6] pt-1">
    <p className="break-words text-xs font-semibold">{flag} {view.packageLabel}</p>
    <p className="break-words text-sm font-bold text-slate-900">{compactUnitNok(view.unitValue, view.unit, view.approximated)}</p>
    {!unitAmount && <p className="break-words text-xs">{exactAmount ? view.amountText : compactNokText(view.amountText)} per pakke</p>}
    <p className="break-words text-[11px] text-slate-600">{view.storeLine || view.sourceLabel}</p>
    {(view.priceLabel !== "Vanlig pris" || view.validUntil) && <p className="break-words text-xs font-medium text-amber-800">{view.priceLabel}{view.validUntil ? " · Til " + fmtDate(view.validUntil) : ""}</p>}
    {view.conditions.length > 0 && <p className="break-words text-xs font-medium text-amber-800">{view.conditions.join(" · ")}</p>}
    {!view.hasRegular && <p className="text-xs text-amber-800">Ordinær pris mangler</p>}
  </div>;
}

function MiniCard({ card, onListChange }) {
  const { view } = card;
  const no = view.no.product, se = view.se.product;
  const photos = compactPhotoSides(view.no, view.se).map(side => side.product);
  const quick = quickAddProduct({ product: se, display: card.seSide.primary?.obs });
  const pct = view.saving?.pct;
  return <article className="flex min-w-0 flex-col rounded-xl border border-[#E5E0D5] bg-white p-2 text-slate-900">
    <Link to={`/produkt/${no.id}`} className="block min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <div className="flex min-h-[76px] items-center justify-center gap-1">
        {photos.map(p => <span key={p.id} className="flex min-w-0 flex-col items-center">
          <ProductThumb product={p} size={photos.length === 1 ? 64 : 56} alt={p.name} />
          <span className="text-[10px] text-slate-600">{p.country}</span>
        </span>)}
      </div>
      <p className="mt-1 break-words text-sm font-bold leading-tight">{card.title}</p>
      <p className="break-words text-xs text-slate-600">{card.pair.label}{!view.sameAmount ? " · Ulik pakning" : ""}</p>
      <p className="mt-1 break-words text-sm font-bold leading-tight text-[#165D39]">{pct > 0 ? `Spar ca. ${pct} % per ${view.saving.unit}` : view.diffText}</p>
      <p className="break-words text-xs text-slate-600">{view.no.name !== view.se.name ? `SE: ${view.se.name}` : ""}</p>
      <div className="mt-1 space-y-1">
        <MiniSide flag="🇳🇴" view={view.no} />
        <MiniSide flag="🇸🇪" view={view.se} />
      </div>
      {view.pairText && <p className="mt-1 break-words text-xs text-slate-600">{view.pairText}</p>}
      {view.differences?.length > 0 && <p className="mt-1 break-words text-xs text-slate-600">{view.differences.map(d => d.tekst).join(" · ")}</p>}
    </Link>
    <div className="mt-auto flex items-center justify-between gap-1 pt-1">
      <Link to={`/produkt/${no.id}`} className="flex min-h-[44px] items-center gap-1 text-xs font-semibold text-[#165D39]">Detaljer <ArrowRight size={12} /></Link>
      {quick && <AddToListButton productId={quick.id} productName={quick.name} onAdded={onListChange} compact iconOnly />}
    </div>
  </article>;
}

export default function HomeCategorySections({ all, excluded, onListChange }) {
  const sections = categoryHighlights(all, excluded);
  return <details data-testid="home-more-picks" className="mt-3 rounded-xl border border-[#E5E0D5] bg-white">
    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] [&::-webkit-details-marker]:hidden">
      Flere gode kjøp <ArrowRight size={16} aria-hidden="true" />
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
        <div className="grid grid-cols-2 gap-2" aria-label={`${section.title} – utvalgte sammenligninger`}>
          {section.cards.slice(0, 2).map(card => <MiniCard key={card.match_id} card={card} onListChange={onListChange} />)}
        </div> :
        <p className="text-xs text-slate-600">Se vareutvalget og tilgjengelige priser.</p>}
    </section>)}
    </div>
  </details>;
}
