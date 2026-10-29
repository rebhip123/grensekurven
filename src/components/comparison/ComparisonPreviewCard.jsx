import { formatAmount, controlLabel, PREVIEW_PAIRS } from "@/lib/comparisonPreview";
import { formatKr, KILDE_LABELS } from "@/lib/pricing";
import ComparisonSide from "@/components/comparison/ComparisonSide";

const BADGE = {
  identical: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  similar: "border-amber-300 bg-amber-50 text-amber-800",
};

function diffLine(comparison) {
  if (!comparison) return "Prisforskjell kan ikke beregnes";
  if (Math.abs(comparison.diff) < 0.005) return "Samme pris";
  const unit = comparison.useUnit ? `/${comparison.unit}` : "";
  return `${comparison.cheaper} er ${formatKr(Math.abs(comparison.diff), 2)}${unit} lavere (${Math.abs(comparison.pct)} %)`;
}

export default function ComparisonPreviewCard({ card, index, rate }) {
  const no = card.noSide;
  const se = card.seSide;
  return (
    <article className="rounded-xl border border-[#E5E0D5] bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${card.relation.identical ? BADGE.identical : BADGE.similar}`}
        >
          {card.relation.label}
        </span>
        <span className="whitespace-nowrap text-[10px] uppercase tracking-wide text-slate-400">
          {index + 1} av {PREVIEW_PAIRS.length}
        </span>
      </div>

      <h3 className="mt-1.5 text-sm font-bold tracking-tight text-slate-900">
        {card.title}
      </h3>
      <p className="text-[11px] leading-snug text-slate-500">
        {card.relation.note}
        {card.differences.length > 0 && ` ${card.differences.join(". ")}.`}
      </p>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <ComparisonSide country="Norge" side={no} variant={card.variant} />
        <ComparisonSide country="Sverige" side={se} />
      </div>

      <div className="mt-2 rounded-lg bg-[#F9F7F2] p-2">
        <p
          className={`text-[13px] font-bold leading-snug ${card.comparison ? "text-[#165D39]" : "text-amber-800"}`}
        >
          {diffLine(card.comparison)}
        </p>
        <p className="mt-0.5 text-[10px] leading-snug text-slate-600">
          {card.comparison
            ? card.comparison.basis
            : "Begge sider må ha ordinær pris og dokumentert pakning før forskjellen kan regnes ut."}
          {card.comparison && card.nonRegularNote && ` ${card.nonRegularNote}`}
        </p>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            card.ready
              ? "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]"
              : "border-amber-300 bg-amber-50 text-amber-800"
          }`}
        >
          {card.ready ? "Klar for manuell godkjenning" : `Ikke klar: ${card.issues.join(", ")}`}
        </span>
        {card.ready && (
          <span className="rounded-full border border-[#E5E0D5] px-2 py-0.5 text-[10px] font-medium text-slate-600">
            Vanlig pris på begge sider
          </span>
        )}
      </div>

      <details className="mt-1.5">
        <summary className="cursor-pointer text-[11px] font-medium text-[#165D39]">
          Kilder, GTIN og beregning
        </summary>
        <div className="mt-1 space-y-1 text-[10px] leading-relaxed text-slate-500">
          {[no, se].map((side, i) => (
            <p key={side.product.id}>
              <strong className="text-slate-600">
                {i === 0 ? "Norge" : "Sverige"}:
              </strong>{" "}
              {side.primary
                ? `${side.primary.store} · ${KILDE_LABELS[side.primary.sourceLabel] || side.primary.sourceLabel} · ${formatAmount(side.primary.packagePrice, side.primary.currency)} · kontrollert ${controlLabel(side.primary.confirmed)}`
                : "ordinær pris mangler"}
              {side.product.source_url && (
                <>
                  {" · "}
                  <a
                    href={side.product.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    kilde
                  </a>
                </>
              )}
            </p>
          ))}
          <p>
            <strong className="text-slate-600">GTIN:</strong>{" "}
            {no.product.barcode || "mangler"} / {se.product.barcode || "mangler"}
          </p>
          <p>
            <strong className="text-slate-600">Kurs:</strong>{" "}
            {rate ? `${formatAmount(rate.rate)} per 100 SEK (${rate.rate_date}, Norges Bank)` : "mangler"}
          </p>
          <p>
            Beregning: svensk pakkepris er omregnet til NOK og delt på dokumentert
            mengde. Koblingen er {card.match.status} og inngår ikke i offentlige
            sammenligninger eller bekreftede summer.
          </p>
        </div>
      </details>
    </article>
  );
}