import { compactPhotoSides } from "@/lib/referenceImages";
import { compactNokText, compactUnitNok } from "@/lib/compactPriceDisplay";
import { Link } from "react-router-dom";
import ProductThumb from "@/components/ProductThumb";
import { untilLabel } from "@/lib/comparisonPreview";
import { fmtDate } from "@/lib/pricing";
import AddToListButton from "@/components/home/AddToListButton";
import { quickAddProduct } from "@/lib/mobileCards";
import { homePackageQuality } from "@/lib/homePackageSavings";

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

function Side({ country, view, emphasizeUnit, detailed = false, compact = false }) {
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
        {!compact && <ProductThumb product={view.product} size={56} alt={view.name} />}
        <span className="min-w-0"><span className="block break-words text-sm font-semibold leading-tight text-slate-900">
          {view.name}
        </span>
        <span className="block break-words text-xs leading-tight text-slate-600">
          {compact ? [view.brand, view.packageLabel].filter(Boolean).join(" · ") : view.brand}
        </span></span>
      </Link>
      {!compact && <p className="mt-1 text-sm font-medium text-slate-700">{view.packageLabel}</p>}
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
        {detailed ? (view.storeLine || view.sourceLabel) : (view.compactBasis || view.storeLine || view.sourceLabel)}
        {detailed && <span> · Sjekket {fmtDate(view.confirmedAt)}</span>}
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
        compact ? (
          <details className="mt-1 text-xs text-amber-800">
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">Andre tilbud og vilkår</summary>
            <p className="break-words leading-snug">{view.alternative}</p>
          </details>
        ) : (
          <p className="mt-0.5 break-words text-sm leading-snug text-amber-800">
            {view.alternative}
          </p>
        )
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
  return card.pair.suitable !== false && view.status.tone === "confirmed" && Boolean(view.diffText) &&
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

// Separate the amount from its basis. Keep exact package currency and value;
 // a unit-priced/weight item is never labelled as a fixed sale package.
function CompactAmount({ view }) {
  return <span className="block min-w-0">
    <span data-testid="home-price-amount" className="block text-base font-bold leading-tight tabular-nums text-slate-900 sm:text-lg">{view.original || view.amountText}</span>
    <span data-testid="home-price-basis" className="inline-block mr-1 text-xs leading-tight text-slate-600">{view.amountSuffix.trim().replace(/^\//, "per ")}</span>
    {view.original && <span className="inline-block text-xs leading-tight text-slate-600">{view.amountText}</span>}
  </span>;
}

function CompactSide({ country, view }) {
  const unitAmount = /^\s*\//.test(view.amountSuffix || "");
  const source = (view.compactBasis || view.storeLine || view.sourceLabel || "").replace(/ · sjekket \d{2}\.\d{2}\.?$/, "");
  return <Link to={`/produkt/${view.product.id}`}
    aria-label={`Se ${view.name}, ${country}, ${view.packageLabel}`}
    className="block min-h-[44px] min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
    <span className="block break-words text-xs font-medium text-slate-600">{country === "Norge" ? "🇳🇴" : "🇸🇪"} {view.packageLabel}</span>
    <CompactAmount view={view} />
    {!unitAmount && <span className="block break-words text-xs text-slate-600">{compactUnitNok(view.unitValue, view.unit, view.approximated)}</span>}
    <span className="block break-words text-xs text-slate-600">{source}</span>
  </Link>;
}

function CardPhotos({ no, se }) {
  const sides = compactPhotoSides(no, se);
  return <div className="flex shrink-0 items-center gap-1">
    {sides.map(side => <Link key={side.product.id} data-testid="compact-product-photo" to={`/produkt/${side.product.id}`}
      aria-label={`Se ${side.name} (${side.product.country === "SE" ? "Sverige" : "Norge"})`}
      className="flex flex-col items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <ProductThumb product={side.product} size={48} alt={side.name} comparisonCaption />
      <span className="text-[10px] text-slate-600">{side.product.country === "SE" ? "SE" : "NO"}</span>
    </Link>)}
  </div>;
}

function FeaturedSaving({ saving, headlineOnly = false }) {
  return <div data-testid="home-package-saving" className="mt-0.5 min-w-0">
    <p data-testid="home-price-difference" className="break-words text-base font-bold leading-tight text-[#165D39]">
      Spar ca. {Math.floor(saving.kr).toLocaleString("nb-NO")} kr i Sverige
    </p>
    {!headlineOnly && <FeaturedBasis saving={saving} />}
  </div>;
}

function FeaturedBasis({ saving }) {
  return <p data-testid="home-package-basis" className="text-xs leading-tight text-slate-600">
    På {saving.quantity.toLocaleString("nb-NO")} {saving.unit} · {saving.noPackages === 1
      ? "1 pakke i hvert land"
      : `${saving.noPackages} norske pakker mot 1 svensk pakke`}
  </p>;
}

function CompactCard({ card, onListChange, featuredSaving }) {
  const { view, pair } = card;
  const saving = view.saving;
  const pct = Math.abs(saving?.pct);
  const headline = saving?.sameUnitPrice ? "Samme enhetspris"
    : saving?.kr > 0 && pct > 0 ? `Spar ca. ${pct} % i Sverige`
    : saving?.kr < 0 && pct > 0 ? `Sverige ca. ${pct} % dyrere` : view.diffText;
  const approximate = homePackageQuality(card) !== 0;
  // An approximate equivalent is one label, not two nearly identical lines.
  // Keep other relation types and all meaningful differences in view.
  const context = [
    ...(pair.label === "Tilsvarende vare" && approximate ? [] : [pair.label]),
    approximate && "Omtrentlig sammenligning",
    view.no.brand !== view.se.brand && "Ulike merker",
    !view.sameAmount && "Ulik pakning",
    (view.differences?.length > 0 || /Fettinnhold/.test(view.pairText || "")) &&
      [view.pairText?.split(" · ").filter(x => !x.startsWith("Pakning ")).join(" · "), view.differences?.map(d => d.tekst).join(" · ")].filter(Boolean).join(" · "),
  ].filter(Boolean).join(" · ");
  return <article data-testid="home-compact-card" className="rounded-xl border border-[#E5E0D5] bg-white p-2">
    <div className="flex min-w-0 items-start gap-2">
      <CardPhotos no={view.no} se={view.se} />
      <div className="min-w-0 flex-1">
        <Link to={`/produkt/${view.no.product.id}`} className="block min-h-[24px] break-words text-sm font-bold leading-tight text-slate-900">{card.title}</Link>
        {featuredSaving ? <FeaturedSaving saving={featuredSaving} headlineOnly /> : <>
          <p data-testid="home-price-difference" className={`mt-0.5 break-words text-base font-bold leading-tight ${saving?.kr > 0 ? "text-[#165D39]" : "text-slate-800"}`}>
            <span className="sr-only">{view.status.label}: </span>{headline}
            {!saving?.sameUnitPrice && saving?.unit && <span className="text-xs font-medium"> per {saving.unit}</span>}
          </p>
          {saving?.kr > 0 && !saving.sameUnitPrice && <p className="text-xs leading-tight text-slate-600">Ca. {Math.floor(saving.kr).toLocaleString("nb-NO")} kr lavere per {saving.unit}</p>}
        </>}
      </div>
      <div data-testid="home-quick-add-top" className="shrink-0 self-start">
        <AddToListButton productId={card.seSide.product.id} productName={view.se.name} onAdded={onListChange} compact iconOnly labelIcon />
      </div>
    </div>
    {featuredSaving && <FeaturedBasis saving={featuredSaving} />}
    <div className="mt-1 grid min-w-0 grid-cols-2 gap-2 border-t border-[#F1EEE6] pt-1.5">
      <CompactSide country="Sverige" view={view.se} />
      <CompactSide country="Norge" view={view.no} />
    </div>
    <div className="mt-1 flex flex-wrap items-center gap-x-2 border-t border-[#F1EEE6]">
      <p data-testid="home-comparison-context" className="min-w-[100px] flex-1 break-words text-xs leading-tight text-slate-600">{context}</p>
      <details className="min-w-0 shrink-0 open:basis-full">
        <summary className="flex min-h-[44px] cursor-pointer items-center rounded px-1 text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">Detaljer <span aria-hidden="true" className="ml-1">›</span></summary>
        <p className="break-words text-xs font-semibold">{view.diffText}</p>
        <p className="text-xs text-slate-600">{pair.label}</p>
        <p className="text-xs text-slate-600">Sammenlignet {view.basis}. Referanse- og nettpriser kan avvike fra butikkpriser.</p>
        {view.pairText && <p className="text-xs text-slate-600">{view.pairText}</p>}
        {view.differences?.length > 0 && <p className="text-xs text-slate-600">{view.differences.map(d => d.tekst).join(" · ")}</p>}
        <div className="mt-1 space-y-2">
          <Side country="Sverige" view={view.se} emphasizeUnit={view.unitMain} detailed compact />
          <Side country="Norge" view={view.no} emphasizeUnit={view.unitMain} detailed compact />
        </div>
      </details>
    </div>
  </article>;
}

// For offers and uncertain prices: keep the exact selected price, primary
// conditions and source visible. Extra alternatives and full product details
// are available inside the same card, rather than expanding the home page.
function SpecialSide({ country, view, observation }) {
  if (!view.available) return <div className="min-w-0 text-xs text-slate-600">{country} · Ingen pris registrert</div>;
  const unitAmount = /^\s*\//.test(view.amountSuffix || "");
  const priceType = view.priceLabel !== "Vanlig pris" || view.validUntil;
  const terms = [...new Set([...(view.conditions || []), observation?.conditions,
    observation?.deposit_extra ? "Pant i tillegg" : null].filter(Boolean))];
  const source = (view.compactBasis || view.storeLine || view.sourceLabel || "").replace(/ · sjekket \d{2}\.\d{2}\.?$/, "");
  return <Link to={`/produkt/${view.product.id}`} className="block min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]" aria-label={`Se ${view.name}, ${country}`}>
    <p className="break-words text-xs text-slate-600">{country === "Norge" ? "🇳🇴" : "🇸🇪"} {view.packageLabel}</p>
    <CompactAmount view={view} />
    {!unitAmount && view.unitValue != null && <p className="break-words text-xs text-slate-600">{compactUnitNok(view.unitValue, view.unit, view.approximated)}</p>}
    <p className="break-words text-xs text-slate-600">{source}</p>
    {priceType && <p className="break-words text-xs font-medium text-amber-800">{view.priceLabel}{view.validUntil ? " · " + untilLabel(view.validUntil) : ""}</p>}
    {terms.length > 0 && <p className="break-words text-xs font-semibold text-amber-800">{terms.join(" · ")}</p>}
  </Link>;
}

function SpecialCompactCard({ card, onListChange, featuredSaving }) {
  const { view, pair } = card;
  const saving = view.saving;
  const positive = view.status.tone === "confirmed" && saving?.kr > 0 && saving.pct > 0;
  const quick = quickAddProduct({product: card.seSide.product, display: card.seSide.primary?.obs});
  return <article data-testid="home-special-card" className="min-w-0 rounded-xl border border-[#E5E0D5] bg-white p-2">
    <div className="flex min-w-0 items-start gap-2">
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-sm font-bold leading-tight text-slate-900">{card.title}</h3>
        <p className="break-words text-xs text-slate-600">{pair.label}{view.no.available && view.se.available && view.no.brand !== view.se.brand ? " · Ulike merker" : ""}{!view.sameAmount ? " · Ulik pakning" : ""}</p>
        {homePackageQuality(card) !== 0 && <p className="text-xs font-medium text-slate-600">Omtrentlig sammenligning</p>}
      </div>
      <CardPhotos no={view.no} se={view.se}/>
      {quick && <div data-testid="home-quick-add-top" className="shrink-0 self-start">
        <AddToListButton productId={quick.id} productName={quick.name} onAdded={onListChange} compact iconOnly labelIcon/>
      </div>}
    </div>
        {view.status.tone !== "confirmed" && <p className="mt-1 break-words text-xs font-semibold text-amber-800">{view.status.label}</p>}
        {featuredSaving ? <FeaturedSaving saving={featuredSaving} /> : <p data-testid="home-price-difference" className={`mt-1 break-words text-base font-bold leading-tight ${positive ? "text-[#165D39]" : view.status.tone === "confirmed" ? "text-slate-800" : "text-amber-800"}`}>
          {positive ? `Ca. ${saving.pct} % billigere i Sverige per ${saving.unit}` : view.diffText || view.status.label}
        </p>}
        {view.status.note && <p className="break-words text-xs text-amber-800">{view.status.note}</p>}
    <div className="mt-1.5 grid min-w-0 grid-cols-2 gap-2 border-t border-[#F1EEE6] pt-1.5">
      <SpecialSide country="Sverige" view={view.se} observation={card.seSide.primary?.obs}/>
      <SpecialSide country="Norge" view={view.no} observation={card.noSide.primary?.obs}/>
    </div>
    {view.differences?.length > 0 && <p className="break-words text-xs text-slate-600">{view.differences.map(d => d.tekst).join(" · ")}</p>}
    <div className="mt-1 flex flex-wrap items-start justify-between gap-2 border-t border-[#F1EEE6]">
      <details className="min-w-0 flex-1 open:basis-full">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-semibold text-[#165D39]">{view.no.alternative || view.se.alternative ? "Detaljer · Andre tilbud og vilkår" : "Detaljer"}</summary>
        {view.diffText && <p className="break-words text-xs font-semibold">{view.diffText}</p>}
        {view.basis && <p className="text-xs text-slate-600">Sammenlignet {view.basis}.</p>}
        {view.pairText && <p className="break-words text-xs text-slate-600">{view.pairText}</p>}
        <div className="space-y-2">
          <Side country="Sverige" view={view.se} emphasizeUnit={view.unitMain} detailed compact/>
          <Side country="Norge" view={view.no} emphasizeUnit={view.unitMain} detailed compact/>
        </div>
      </details>
      {!quick && view.se.product?.id && <Link to={`/produkt/${view.se.product.id}`} className="flex min-h-[44px] items-center text-xs font-semibold text-[#165D39]">Velg vare ›</Link>}
    </div>
  </article>;
}

export default function HomeComparisonCard({ card, onListChange, compact = false, featuredSaving }) {
  const { view, pair } = card;
  if (compact) return simpleCompact(card) ? <CompactCard card={card} onListChange={onListChange} featuredSaving={featuredSaving} /> : <SpecialCompactCard card={card} onListChange={onListChange} featuredSaving={featuredSaving} />;
  return (
    <article className="rounded-xl border border-[#E5E0D5] bg-white p-2 sm:p-3">
      {/* Kontekst øverst: relasjon, produktnavn og vareforskjeller */}
      <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
      <h3 className="break-words text-base font-bold leading-tight text-slate-900">{card.title}</h3>
      <span className={compact ? "text-xs text-slate-600" : `inline-block rounded-full border px-2.5 py-0.5 text-sm font-semibold ${BADGE[pair.kind] || BADGE.similar}`}>{pair.label}{compact && view.no.available && view.se.available && view.no.brand !== view.se.brand ? " · Ulike merker" : ""}</span>
      {view.pairText && (!compact || !/^Pakning [^·]+$/.test(view.pairText)) && (
        <p className="mt-0.5 break-words text-xs leading-snug text-slate-600">{view.pairText}</p>
      )}

      </div>
      {compact && <CardPhotos no={view.no} se={view.se} />}
      </div>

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
          className={`break-words ${compact ? "text-base" : "text-lg"} font-bold leading-tight ${
            view.diffText ? TONE_AMOUNT[view.status.tone] || TONE_AMOUNT.none : "text-amber-800"
          }`}
        >
          {compact && view.status.tone === "confirmed" && view.saving?.kr > 0 && view.saving.pct > 0 && view.saving.unit ? `Ca. ${view.saving.pct} % billigere i Sverige per ${view.saving.unit}` : view.diffText || view.status.label}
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
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Side country="Sverige" view={view.se} emphasizeUnit={view.unitMain} compact={compact} />
        <Side country="Norge" view={view.no} emphasizeUnit={view.unitMain} compact={compact} />
      </div>

      {/* Direkte lagring nederst: den svenske varen og den svenske pakningen.
          Ligger utenfor produktlenkene, så et trykk aldri åpner produktsiden. */}
      <div className={compact ? "mt-1 flex items-center justify-between gap-2 border-t border-[#F1EEE6]" : ""}>
      {compact && view.no.product?.id && <Link to={`/produkt/${view.no.product.id}`} className="flex min-h-[44px] items-center text-sm font-semibold text-[#165D39]">Prisdetaljer ›</Link>}
      {view.se.available && card.seSide.product?.id && (
        <AddToListButton
          productId={card.seSide.product.id}
          productName={view.se.name}
          onAdded={onListChange}
          compact
          iconOnly={compact}
        />
      )}
      </div>
    </article>
  );
}
