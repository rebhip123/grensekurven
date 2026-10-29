import { Info } from "lucide-react";
import {
  DIFF_MARKS,
  formatUnitPrice,
  fmtDate,
  rateNote,
  unitDiffText,
} from "@/lib/pricing";

// Besparelsesboksen på produktsiden. Merkingen følger alltid sammenligningens
// status: veiledende priser og eksempeldata er aldri en bekreftet besparelse,
// heller ikke når Norge er billigst eller enhetsprisene er like.
export default function ComparisonSaving({
  comparison,
  noInfo,
  seInfo,
  relation,
  rate,
}) {
  const { status } = comparison;
  const unitLine = (suffix, className) => (
    <p className={className}>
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
      <div className="mt-4 rounded-2xl border border-[#E5E0D5] bg-[#F1EEE6] p-4">
        <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
          {guidedMark}
        </span>
        <p className="mt-2 text-xl font-bold leading-snug tracking-tight text-[#17482E]">
          {unitDiffText(comparison)}
        </p>
        {unitLine("veiledende", "mt-0.5 text-xs font-semibold text-[#45614C]")}
        <p className="mt-2 text-[10px] leading-relaxed text-[#45614C]/80">
          {controlLine} ({comparison.freshness.description.toLowerCase()}).
          Beregnet {comparison.basisLabel}. {guidedReason}, så besparelsen er
          veiledende og inngår ikke i bekreftede summer.{rateText} Pant, reise og
          eventuell valutapåslag kommer i tillegg.
        </p>
      </div>
    );

  if (status === "demo")
    return (
      <div className="mt-4 rounded-2xl bg-[#EAF0DC] p-4">
        <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
          {DIFF_MARKS.demo}
        </span>
        <p className="mt-2 text-xl font-bold leading-snug tracking-tight text-[#17482E]">
          {unitDiffText(comparison)}
        </p>
        {unitLine("eksempel", "mt-0.5 text-xs font-semibold text-[#45614C]")}
        <p className="mt-2 text-[10px] leading-relaxed text-[#45614C]/80">
          {controlLine}. Beregnet {comparison.basisLabel}. Minst én av prisene er
          eksempeldata, ikke ekte butikkpriser.
        </p>
      </div>
    );

  if (status === "ok") {
    if (comparison.savingKr > 0)
      return (
        <div className="mt-4 rounded-2xl bg-[#165D39] p-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C9DFC0]">
            {relation?.kind === "similar" ? "Ca. prisforskjell" : "Du sparer"}
          </p>
          <p className="mt-1 text-xl font-bold leading-snug tracking-tight">
            {unitDiffText(comparison)}
          </p>
          {unitLine("", "mt-0.5 text-xs font-semibold text-[#C9DFC0]")}
          <p className="mt-2 text-[10px] leading-relaxed text-white/60">
            {controlLine} ({comparison.freshness.description.toLowerCase()}).
            Beregnet {comparison.basisLabel}. Gjelder butikkene og vilkårene
            over.{rateText} Pant, reise og eventuell valutapåslag kommer i
            tillegg.
          </p>
        </div>
      );
    return (
      <div className="mt-4 rounded-2xl bg-[#EAF0DC] p-4">
        <p className="text-sm font-bold text-[#17482E]">
          {unitDiffText(comparison)}
        </p>
        {unitLine("", "mt-1 text-[11px] text-[#45614C]")}
        <p className="mt-1 text-[11px] text-[#45614C]">
          Beregnet {comparison.basisLabel}.{rateText}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 flex gap-2 rounded-xl bg-[#F1EEE6] p-4">
      <Info size={16} className="shrink-0 text-slate-500" />
      <p className="text-[11px] leading-relaxed text-slate-600">
        Besparelse vises når varer er godkjent som sammenlignbare, prisene er
        gyldige og nødvendige tilbudsvilkår er oppfylt.
      </p>
    </div>
  );
}