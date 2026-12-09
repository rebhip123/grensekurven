import { compactNokText, compactUnitNok } from "@/lib/compactPriceDisplay";
import { Link } from "react-router-dom";
import ProductThumb from "@/components/ProductThumb";
import { untilLabel } from "@/lib/comparisonPreview";
import AddToListButton from "@/components/home/AddToListButton";

const BADGE = {
  identical: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  similar: "border-amber-300 bg-amber-50 text-amber-800",
};

// Én farge per prisstatus: bekreftet er grønn, veiledende og betinget er
// dempet gul, og uten grunnlag er merkingen nøytral.
const TONE_BOX = {
  confirmed: "bg-[#F9F7F2]",
  guided: "border border-amber-200 bg-amber-50",
  conditional: "border border-amber-200 bg-amber-50",
  none: "bg-[#F9F7F2]",
};
const TONE_LABEL = {
  confirmed: "text-[#165D39]",
  guided: "text-amber-800",
  conditional: "text-amber-800",
  none: "text-slate-500",
};
const TONE_AMOUNT = {
  confirmed: "text-[#165D39]",
  guided: "text-amber-800",
  conditional: "text-amber-800",
  none: "text-amber-800",
};

function Side({ country, view, emphasizeUnit }) {
  if (!view.available)
    return (
      <div className="min-w-0">
        <p className="text-sm font-bold uppercase tracking-wide text-[#165D39]">
          {country}
        </p>
        <p className="mt-2 text-sm font-medium text-amber-800">
          Ingen pris registrert
        </p>
      </div>
    );
  const showType =
    view.priceLabel !== "Vanlig pris" || Boolean(view.validUntil);
  const unitAmount = /^\s*\//.test(view.amountSuffix || "");
  const exactAmount = showType || view.conditions.length > 0;
  return (
    <div className="min-w-0">
      <p className="text-sm font-bold uppercase tracking-wide text-[#165D39]">
        {country}
      </p>
      <Link
        to={`/produkt/${view.product.id}`}
        className="mt-1 flex items-start gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
      >
        <ProductThumb product={view.product} size={56} alt={view.name} />
        <span className="min-w-0"><span className="block break-words text-sm font-semibold leading-snug text-slate-900">
          {view.name}
        </span>
        <span className="mt-0.5 block break-words text-sm leading-snug text-slate-500">
          {view.brand}
        </span></span>
      </Link>
      <p className="mt-1 text-sm font-medium text-slate-700">
        {view.packageLabel}
      </p>
      {/* Enhetsprisen er hovedgrunnlaget; pakkeprisen står rett under. */}
      {view.unitValue != null && !unitAmount && (
        <p
          className={
            emphasizeUnit
              ? "break-words text-lg font-bold leading-snug text-slate-900"
              : "break-words text-sm font-semibold leading-snug text-slate-700"
          }
        >
          {compactUnitNok(view.unitValue, view.unit, view.approximated)}
        </p>
      )}
      <p
        className={
          emphasizeUnit && !unitAmount
            ? "mt-0.5 break-words text-[15px] font-semibold leading-snug text-slate-700"
            : "mt-0.5 break-words text-base font-bold leading-snug text-slate-900"
        }
      >
        {exactAmount ? view.amountText : compactNokText(view.amountText, { unit: unitAmount ? view.amountSuffix.trim().slice(1) : null })}
        <span className="text-sm font-medium text-slate-500">
          {view.amountSuffix}
        </span>
      </p>
      {view.original && (
        <p className="text-sm leading-snug text-slate-500">
          {view.original}
        </p>
      )}
      {/* Norsk side: «Norsk referansepris». Svensk side: navngitt butikk/kjede,
          og kjedereferanse skilles fra dokumentert lokal pris. */}
      <p className="mt-1 break-words text-sm font-medium leading-snug text-slate-600">
        {view.storeLine || view.sourceLabel}
      </p>
      {showType && (
        <p className="break-words text-sm font-medium leading-snug text-amber-800">
          {view.priceLabel}
          {view.validUntil ? ` · ${untilLabel(view.validUntil)}` : ""}
        </p>
      )}
      {view.conditions.length > 0 && (
        <p className="break-words text-sm font-medium leading-snug text-amber-800">
          {view.conditions.join(" · ")}
        </p>
      )}
      {view.alternative && (
        <p className="mt-0.5 break-words text-sm leading-snug text-amber-800">
          {view.alternative}
        </p>
      )}
      {!view.hasRegular && (
        <p className="break-words text-sm font-medium leading-snug text-amber-800">
          Ordinær pris mangler
        </p>
      )}
    </div>
  );
}

// Shorter presentation for confirmed ordinary prices, including different
// package sizes. Both product names, amounts and documented differences stay
// visible. Conditional, uncertain and weight-based prices retain the full card.
function simpleCompact(card) {
  const { view } = card;
  return view.status.tone === "confirmed" && Boolean(view.diffText) &&
    !view.status.note && view.no.available && view.se.available &&
    [card.noSide, card.seSide].every(side => {
      const obs = side.primary?.obs;
      return obs && !obs.deposit_extra && !obs.membership_required &&
        !obs.conditions?.trim() && !(Number(obs.max_packages) > 0) &&
        !(Number(obs.min_packages) > 1) && !side.product.sold_by_weight;
    }) &&
    [view.no, view.se].every(side => side.hasRegular &&
      side.priceLabel === "Vanlig pris" && !side.validUntil &&
      !side.conditions.length && !side.alternative && side.unitValue != null);
}

function CompactSide({ country, view, sharedName }) {
  const unitAmount = /^\s*\//.test(view.amountSuffix || "");
  return <div className="min-w-0">
    <Link to={`/produkt/${view.product.id}`}
      aria-label={`Se ${view.name}, ${country}, ${view.packageLabel}`}
      className="flex min-h-[44px] flex-col items-start gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <span className="text-xs font-bold text-[#165D39]">{country}</span>
      <ProductThumb product={view.product} size={64} alt="" />
      {!sharedName && <span className="min-w-0 break-words text-xs font-semibold leading-tight">{view.name} · {view.brand}</span>}
      <span className="break-words text-xs font-medium text-slate-600">{view.packageLabel}</span>
    </Link>
    <p className="break-words text-base font-bold leading-snug">{compactNokText(view.amountText, { unit: unitAmount ? view.amountSuffix.trim().slice(1) : null })}<span className="text-xs font-medium">{view.amountSuffix}</span></p>
    {!unitAmount && <p className="break-words text-xs font-semibold">{compactUnitNok(view.unitValue, view.unit, view.approximated)}</p>}
    {view.original && <p className="break-words text-xs text-slate-600">{view.original}</p>}
    <p className="break-words text-xs leading-tight text-slate-600">{view.storeLine || view.sourceLabel}</p>
  </div>;
}

function CompactCard({ card, onListChange }) {
  const { view, pair } = card;
  const sharedName = view.no.name === view.se.name && view.no.brand === view.se.brand;
  return <article data-testid="home-compact-card" className="rounded-xl border border-[#E5E0D5] bg-white p-2.5">
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <h3 className="min-w-0 break-words text-sm font-bold leading-snug text-slate-900">{card.title}</h3>
    </div>
    <p className="text-xs leading-tight text-slate-600">{sharedName ? `${view.no.brand} · ` : ""}{pair.label}{!view.sameAmount ? " · Ulik pakning" : ""}</p>
    <p data-testid="home-price-difference" className="mt-1 break-words text-sm font-bold leading-snug text-[#165D39]">
      <span className="sr-only">{view.status.label}: </span>{view.diffText}
    </p>
    <div className="mt-1 grid grid-cols-2 gap-2">
      <CompactSide country="Norge" view={view.no} sharedName={sharedName} />
      <CompactSide country="Sverige" view={view.se} sharedName={sharedName} />
    </div>
    {view.pairText && <p className="mt-1 break-words text-xs text-slate-600">{view.pairText}</p>}
    {view.differences?.length > 0 && <p className="mt-1 break-words text-xs text-slate-600">{view.differences.map(d => d.tekst).join(" · ")}</p>}
    <AddToListButton productId={card.seSide.product.id} productName={view.se.name} onAdded={onListChange} compact />
  </article>;
}

export default function HomeComparisonCard({ card, onListChange, compact = false }) {
  const { view, pair } = card;
  if (compact && simpleCompact(card)) return <CompactCard card={card} onListChange={onListChange} />;
  return (
    <article className="rounded-2xl border border-[#E5E0D5] bg-white p-2.5 sm:p-4">
      {/* Kontekst øverst: relasjon, produktnavn og vareforskjeller */}
      <span
        className={`inline-block rounded-full border px-2.5 py-0.5 text-sm font-semibold ${BADGE[pair.kind] || BADGE.similar}`}
      >
        {pair.label}
      </span>
      <h3 className="mt-1.5 break-words text-base font-bold leading-snug text-slate-900">
        {card.title}
      </h3>
      {view.pairText && (
        <p className="mt-0.5 break-words text-sm leading-snug text-slate-600">
          {view.pairText}
        </p>
      )}

      {/* Dokumenterte vareforskjeller, så en besparelse ikke leses som lik vare */}
      {view.differences?.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-1">
          {view.differences.map((forskjell) => (
            <li
              key={forskjell.key}
              className="rounded-full border border-[#E5E0D5] bg-[#F9F7F2] px-2 py-0.5 text-[11px] font-semibold leading-snug text-slate-600"
            >
              {forskjell.tekst}
            </li>
          ))}
        </ul>
      )}

      {/* Prisforskjellen står før de to prisfeltene */}
      <div
        data-testid="home-price-difference"
        className={`mt-2 rounded-xl px-2.5 py-1.5 ${
          TONE_BOX[view.status.tone] || TONE_BOX.none
        }`}
      >
        {view.diffText && (
          <p
            className={`${view.status.tone === "confirmed" ? "sr-only" : "text-sm font-semibold uppercase tracking-wide"} ${
              TONE_LABEL[view.status.tone] || TONE_LABEL.none
            }`}
          >
            {view.status.label}
          </p>
        )}
        <p
          className={`break-words text-lg font-bold leading-snug ${
            view.diffText ? TONE_AMOUNT[view.status.tone] || TONE_AMOUNT.none : "text-amber-800"
          }`}
        >
          {view.diffText || view.status.label}
        </p>
        {view.diffText ? (
          <p className={compact && view.status.tone === "confirmed" ? "sr-only" : "mt-0.5 text-sm leading-snug text-slate-600"}>
            Sammenlignet {view.basis}.
          </p>
        ) : null}
        {view.status.note && (
          <p className="mt-0.5 break-words text-sm leading-snug text-amber-800">
            {view.status.note}
          </p>
        )}
      </div>

      {/* De to prisene, med riktig bilde eller kategoriikon per vare */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Side country="Norge" view={view.no} emphasizeUnit={view.unitMain} />
        <Side country="Sverige" view={view.se} emphasizeUnit={view.unitMain} />
      </div>

      {/* Direkte lagring nederst: den svenske varen og den svenske pakningen.
          Ligger utenfor produktlenkene, så et trykk aldri åpner produktsiden. */}
      {view.se.available && card.seSide.product?.id && (
        <AddToListButton
          productId={card.seSide.product.id}
          productName={view.se.name}
          onAdded={onListChange}
          compact
        />
      )}
    </article>
  );
}