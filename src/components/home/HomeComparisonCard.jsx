import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import { productIconGroup } from "@/lib/productIcon";
import { formatAmount, untilLabel } from "@/lib/comparisonPreview";
import { formatKr } from "@/lib/pricing";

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

function Thumb({ product }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#F9F7F2]">
      {product.image_url ? (
        <Image
          src={product.image_url}
          alt={`${product.brand || ""} ${product.name}`.trim()}
          className="h-8 w-8"
          fittingType="fit"
        />
      ) : (
        <CategoryIcon
          category={productIconGroup(product)}
          size={16}
          className="text-[#165D39]"
        />
      )}
    </span>
  );
}

function Side({ country, view, emphasizeUnit }) {
  if (!view.available)
    return (
      <div className="min-w-0">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">
          {country}
        </p>
        <p className="mt-1 text-[13px] font-medium text-amber-800">
          Ingen pris registrert
        </p>
      </div>
    );
  const showType =
    view.priceLabel !== "Vanlig pris" || Boolean(view.validUntil);
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">
        {country}
      </p>
      <Link
        to={`/produkt/${view.product.id}`}
        className="mt-1 flex items-center gap-1.5"
      >
        <Thumb product={view.product} />
        <span className="min-w-0">
          <span className="block truncate text-[12px] font-medium text-slate-600">
            {view.brand}
          </span>
          <span className="block break-words text-[13px] font-semibold leading-snug text-slate-900">
            {view.name}
          </span>
        </span>
      </Link>
      <p className="mt-1 text-[12px] font-medium text-slate-700">
        {view.packageLabel}
      </p>
      {view.unitValue != null && (
        <p
          className={
            emphasizeUnit
              ? "text-[14px] font-bold leading-snug text-slate-900"
              : "text-[12px] leading-snug text-slate-600"
          }
        >
          {view.approximated ? "ca. " : ""}
          {formatKr(view.unitValue, 2)}/{view.unit}
        </p>
      )}
      <p
        className={
          emphasizeUnit
            ? "text-[13px] font-semibold leading-snug text-slate-800"
            : "text-[15px] font-bold leading-snug text-slate-900"
        }
      >
        {view.approximated ? "ca. " : ""}
        {formatAmount(view.nok)}
      </p>
      {view.original && (
        <p className="text-[12px] leading-snug text-slate-500">
          {view.original}
        </p>
      )}
      <p className="mt-1 text-[12px] leading-snug text-slate-500">
        {view.sourceLabel}
      </p>
      {showType && (
        <p className="text-[12px] font-medium leading-snug text-amber-800">
          {view.priceLabel}
          {view.validUntil ? ` · ${untilLabel(view.validUntil)}` : ""}
        </p>
      )}
      {view.conditions.length > 0 && (
        <p className="text-[12px] font-medium leading-snug text-amber-800">
          {view.conditions.join(" · ")}
        </p>
      )}
      {!view.hasRegular && (
        <p className="text-[12px] font-medium leading-snug text-amber-800">
          Ordinær pris mangler
        </p>
      )}
    </div>
  );
}

function savingText(saving) {
  if (!saving || Math.abs(saving.kr) < 0.005)
    return "Ca. prisforskjell: samme pris";
  return `Ca. prisforskjell: ${formatKr(Math.abs(saving.kr))} lavere i ${saving.cheaper}`;
}

export default function HomeComparisonCard({ card }) {
  const { view, pair } = card;
  return (
    <article className="rounded-2xl border border-[#E5E0D5] bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full border px-2 py-0.5 text-[12px] font-semibold ${BADGE[pair.kind] || BADGE.similar}`}
        >
          {pair.label}
        </span>
        {view.unitMain && (
          <span className="text-[12px] font-medium text-slate-500">
            Sammenlignes per {view.no.unit}
          </span>
        )}
      </div>
      <h3 className="mt-1 text-[15px] font-bold leading-snug text-slate-900">
        {card.title}
      </h3>
      {view.pairText && (
        <p className="mt-0.5 text-[12px] leading-snug text-slate-600">
          {view.pairText}
        </p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-3">
        <Side country="Norge" view={view.no} emphasizeUnit={view.unitMain} />
        <Side country="Sverige" view={view.se} emphasizeUnit={view.unitMain} />
      </div>

      <div
        className={`mt-2.5 rounded-lg p-2.5 ${
          TONE_BOX[view.status.tone] || TONE_BOX.none
        }`}
      >
        {view.saving && (
          <p
            className={`text-[12px] font-semibold uppercase tracking-wide ${
              TONE_LABEL[view.status.tone] || TONE_LABEL.none
            }`}
          >
            {view.status.label}
          </p>
        )}
        <p
          className={`text-[14px] font-bold leading-snug ${
            view.saving ? TONE_AMOUNT[view.status.tone] || TONE_AMOUNT.none : "text-amber-800"
          }`}
        >
          {view.saving
            ? savingText(view.saving)
            : view.status.label}
        </p>
        {view.saving ? (
          <p className="mt-0.5 text-[12px] leading-snug text-slate-600">
            Sammenlignet {view.basis}.
          </p>
        ) : null}
        {view.status.note && (
          <p className="mt-0.5 text-[12px] leading-snug text-amber-800">
            {view.status.note}
          </p>
        )}
        {view.unitGap != null && (
          <p className="text-[12px] leading-snug text-slate-600">
            Tilsvarer ca. {formatKr(view.unitGap)} per {view.no.unit}.
          </p>
        )}
      </div>
    </article>
  );
}