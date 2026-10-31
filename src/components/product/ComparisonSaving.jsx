import { Info } from "lucide-react";
import {
  DIFF_MARKS,
  formatUnitPrice,
  fmtDate,
  rateNote,
  unitDiffText,
} from "@/lib/pricing";

// Én fremhevet prisforskjell på produktsiden, samlet med de to prisene over.
// Merkingen følger alltid sammenligningens status: veiledende priser og
// eksempeldata er aldri en bekreftet besparelse, heller ikke når Norge er
// billigst eller enhetsprisene er like.
const MARK =
  "inline-block rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800";
const NOTE = "mt-2 break-words text-[13px] leading-relaxed";

export default function ComparisonSaving({
  comparison,
  noInfo,
  seInfo,
  relation,
  rate,
}) {
  const { status } = comparison;
  const unitLine = (suffix, className) => (
    <p className={`break-words ${className}`}>
      Norge {formatUnitPrice(comparison.noUnitNok, comparison.unit)} · Sverige{" "}
      {formatUnitPrice(comparison.seUnitNok, comparison.unit, {
        approximate: true,
      })}
      {suffix ? ` (${suffix})` : ""}
    </p>
  );
  const controlLine = `Kontrollert: Norge ${fmtDate(noInfo.obs?.confirmed_at)} · Sverige ${fmtDate(seInfo.obs?.confirmed_at)}`;
  const note = rateNote(rate);
  const rateText = note ? ` ${note}.` : "";
  // Merkingen og forklaringen sier om det er prisen, kursen eller begge som
  // gjør besparelsen veiledende.
  const causes = comparison.cause || [];
  const priceCause = causes.includes("price");
  const rateCause = causes.includes("rate");
  const guidedMark =
    priceCause && rateCause
      ? DIFF_MARKS.guided_both
      : rateCause
        ? DIFF_MARKS.guided_rate
        : DIFF_MARKS.guided;
  const guidedReason =
    priceCause && rateCause
      ? "Minst én av prisene er eldre enn 7 dager, og valutakursen er 8–30 dager gammel"
      : rateCause
        ? "Valutakursen er 8–30 dager gammel"
        : "Minst én av prisene er eldre enn 7 dager";

  if (status === "guided")
    return (
      <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <span className={MARK}>{guidedMark}</span>
        <p className="mt-2 break-words text-lg font-bold leading-snug tracking-tight text-[#17482E]">
          {unitDiffText(comparison)}
        </p>
        {unitLine(
          "veiledende",
          "mt-1 text-sm font-semibold leading-snug text-[#45614C]",
        )}
        <p className={`${NOTE} text-[#45614C]`}>
          {controlLine} ({comparison.freshness.description.toLowerCase()}).
          Beregnet {comparison.basisLabel}. {guidedReason}, så besparelsen er
          veiledende og inngår ikke i bekreftede summer.{rateText} Pant, reise og
          eventuell valutapåslag kommer i tillegg.
        </p>
      </div>
    );

  if (status === "demo")
    return (
      <div className="mt-3 rounded-2xl bg-[#EAF0DC] p-4">
        <span className={MARK}>{DIFF_MARKS.demo}</span>
        <p className="mt-2 break-words text-lg font-bold leading-snug tracking-tight text-[#17482E]">
          {unitDiffText(comparison)}
        </p>
        {unitLine(
          "eksempel",
          "mt-1 text-sm font-semibold leading-snug text-[#45614C]",
        )}
        <p className={`${NOTE} text-[#45614C]`}>
          {controlLine}. Beregnet {comparison.basisLabel}. Minst én av prisene er
          eksempeldata, ikke ekte butikkpriser.
        </p>
      </div>
    );

  if (status === "ok") {
    if (comparison.savingKr > 0)
      return (
        <div className="mt-3 rounded-2xl bg-[#165D39] p-4 text-white">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#C9DFC0]">
            {relation?.kind === "similar" ? "Ca. prisforskjell" : "Du sparer"}
          </p>
          <p className="mt-1 break-words text-xl font-bold leading-snug tracking-tight">
            {unitDiffText(comparison)}
          </p>
          {unitLine("", "mt-1 text-sm font-semibold leading-snug text-[#C9DFC0]")}
          <p className={`${NOTE} text-white/70`}>
            {controlLine} ({comparison.freshness.description.toLowerCase()}).
            Beregnet {comparison.basisLabel}. Gjelder butikkene og vilkårene
            over.{rateText} Pant, reise og eventuell valutapåslag kommer i
            tillegg.
          </p>
        </div>
      );
    return (
      <div className="mt-3 rounded-2xl bg-[#EEF4E4] p-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#165D39]">
          Prisforskjell
        </p>
        <p className="mt-1 break-words text-lg font-bold leading-snug text-[#17482E]">
          {unitDiffText(comparison)}
        </p>
        {unitLine("", "mt-1 text-sm font-semibold leading-snug text-[#45614C]")}
        <p className={`${NOTE} text-[#45614C]`}>
          Beregnet {comparison.basisLabel}.{rateText}
        </p>
      </div>
    );
  }

  if (status === "incompatible")
    return (
      <div className="mt-3 flex gap-2 rounded-2xl bg-[#F1EEE6] p-4">
        <Info size={18} className="shrink-0 text-slate-500" />
        <p className="break-words text-sm leading-relaxed text-slate-700">
          Prisene kan ikke sammenlignes: måleenhetene er ulike (
          {comparison.unit} mot {comparison.otherUnit}). Ingen prisforskjell
          beregnes.
        </p>
      </div>
    );

  return (
    <div className="mt-3 flex gap-2 rounded-2xl bg-[#F1EEE6] p-4">
      <Info size={18} className="shrink-0 text-slate-500" />
      <p className="break-words text-sm leading-relaxed text-slate-700">
        Besparelse vises når varer er godkjent som sammenlignbare, prisene er
        gyldige og nødvendige tilbudsvilkår er oppfylt.
      </p>
    </div>
  );
}