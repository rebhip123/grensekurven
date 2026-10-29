import { PREVIEW_PAIRS, controlLabel, formatAmount } from "@/lib/comparisonPreview";
import { formatKr, KILDE_LABELS } from "@/lib/pricing";
import ComparisonSide from "@/components/comparison/ComparisonSide";

const BADGE = {
  identical: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  similar: "border-amber-300 bg-amber-50 text-amber-800",
};

const TONE = {
  green: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  amber: "border-amber-300 bg-amber-50 text-amber-800",
  slate: "border-[#E5E0D5] text-slate-600",
};

function savingLine(saving) {
  if (Math.abs(saving.kr) < 0.005) return "Samme pris";
  return `${saving.cheaper} er ${formatKr(Math.abs(saving.kr), 2)} lavere (${Math.abs(saving.pct)} %)`;
}

export default function ComparisonPreviewCard({ card, index, rate }) {
  const { noSide: no, seSide: se, pair, price } = card;
  const saving = price.saving;
  const tone = price.status === "confirmed" ? "green" : "amber";

  return (
    <article className="rounded-xl border border-[#E5E0D5] bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE[pair.kind]}`}
        >
          {pair.label}
        </span>
        <span className="whitespace-nowrap text-[10px] uppercase tracking-wide text-slate-400">
          {index + 1} av {PREVIEW_PAIRS.length}
        </span>
      </div>

      <h3 className="mt-1.5 text-sm font-bold tracking-tight text-slate-900">
        {card.title}
      </h3>
      <p className="text-[11px] leading-snug text-slate-500">
        {pair.note}
        {pair.differences.length > 0 && ` ${pair.differences.join(". ")}.`}
      </p>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <ComparisonSide country="Norge" side={no} variant={card.variant} />
        <ComparisonSide country="Sverige" side={se} />
      </div>

      <div className="mt-2 rounded-lg bg-[#F9F7F2] p-2">
        <p
          className={`text-[13px] font-bold leading-snug ${
            price.status === "confirmed" ? "text-[#165D39]" : "text-amber-800"
          }`}
        >
          {saving ? savingLine(saving) : price.label}
        </p>
        <p className="mt-0.5 text-[10px] leading-snug text-slate-600">
          {saving
            ? `${price.label} · ${saving.basisLabel}.`
            : "Ingen kr-beløp og ingen prosent vises før mengden er dokumentert og målt i samme enhet."}
        </p>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TONE[tone]}`}
        >
          {price.label}
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            card.ready ? TONE.green : TONE.amber
          }`}
        >
          {card.match.status === "approved"
            ? "Godkjent – vises på forsiden"
            : card.ready
              ? "Klar for godkjenning – vises bare her"
              : `Ikke klar: ${price.blocking.join(" · ")}`}
        </span>
        {price.info.map((note) => (
          <span
            key={note}
            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${TONE.slate}`}
          >
            {note}
          </span>
        ))}
      </div>

      <details className="mt-1.5">
        <summary className="cursor-pointer text-[11px] font-medium text-[#165D39]">
          Kilder, GTIN og beregning
        </summary>
        <div className="mt-1 space-y-1 text-[10px] leading-relaxed text-slate-500">
          <p>
            <strong className="text-slate-600">Vareparet:</strong>{" "}
            {pair.label.toLowerCase()} –{" "}
            {pair.source === "assessment"
              ? "strukturert vurdering"
              : "beregnet fra GTIN, merke og pakning"}
            {pair.mismatch && " (avviker fra GTIN-grunnlaget)"}. Pristypen
            påvirker ikke vurderingen av paret.
          </p>
          {[no, se].map((side, i) => (
            <p key={side.product.id}>
              <strong className="text-slate-600">
                {i === 0 ? "Norge" : "Sverige"}:
              </strong>{" "}
              {side.primary
                ? `${side.primary.store} · ${KILDE_LABELS[side.primary.sourceLabel] || side.primary.sourceLabel} · ${formatAmount(side.primary.packagePrice, side.primary.currency)} · ${side.primary.freshness.label.toLowerCase()} · kontrollert ${controlLabel(side.primary.confirmed)}`
                : "ingen pris registrert"}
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
            {rate
              ? `${formatAmount(rate.rate)} per 100 SEK (${rate.rate_date}, Norges Bank)`
              : "mangler"}
          </p>
          <p>
            <strong className="text-slate-600">Prisvakt:</strong>{" "}
            {price.label.toLowerCase()}
            {saving ? ` · ${saving.basisLabel}` : ""}
            {price.blocking.length > 0 && ` · ${price.blocking.join(" · ")}`}.
            Ferskhet etter felles regel (0–7 dager bekreftet, 8–30 dager
            veiledende, manglende kontrolltid gir ingen beregning).
          </p>
          <p>
            {card.match.status === "approved"
              ? "Koblingen er godkjent og vises i de utvalgte sammenligningene på forsiden."
              : "Koblingen er pending og vises bare her, ikke i offentlige sammenligninger eller bekreftede summer."}
          </p>
        </div>
      </details>
    </article>
  );
}