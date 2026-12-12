import { formatKr, rateStatusLine } from "@/lib/pricing";
import { comparisonView } from "@/lib/listSummaryView";

const NOTE = "mt-3 break-words text-[13px] leading-relaxed";
const LABEL = "text-sm font-semibold uppercase tracking-wide";
const Row = ({ label, value, className = "" }) => (
  <div className={`flex justify-between gap-3 ${className}`}>
    <span className="min-w-0 break-words">{label}</span>
    <span className="shrink-0 font-bold">{value}</span>
  </div>
);

// Hovedtallet er prisforskjellen for den valgte mengden. Sammendraget regnes av
// savingTotals, og teksten kommer fra comparisonView – samme funksjon som
// forsiden bruker, så de to kan aldri vise ulike tall for samme rådata.
export default function ShoppingTotals({
  okTotals,
  demo,
  totalRows,
  approxCount,
  missing,
  rate,
}) {
  const { count, noTotal, seTotal, saving, savingPct } = okTotals;
  const view = comparisonView({ saving, count, total: totalRows });

  if (count > 0) {
    return (
      <section className="mt-4 rounded-2xl bg-[#165D39] p-3 text-white">
        <h2 className={`${LABEL} text-white/70`}>
          Prisforskjell for valgt mengde
        </h2>
        <p className="mt-1 break-words text-xl font-bold leading-snug">
          {view.headline}
        </p>
        <p className="mt-1 break-words text-sm font-semibold text-white/85">
          {view.coverage}
        </p>
        <details className="mt-1">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Slik er prisforskjellen beregnet</summary>
        {/* Norsk og svensk referanse for samme mengde, under hovedtallet. */}
        <div className="mt-3 space-y-1.5 text-sm">
          <Row label="Norsk referanse for valgt mengde" value={formatKr(noTotal)} />
          <Row
            label="I Sverige for samme mengde (omregnet til NOK)"
            value={formatKr(seTotal)}
          />
        </div>
        {!view.equal && savingPct != null && (
          <p className="mt-1.5 break-words text-sm text-white/85">
            Tilsvarer {Math.abs(savingPct)} % av den norske referansen.
          </p>
        )}
        <p className={`${NOTE} text-white/85`}>
          Beregnet for varer der begge priser er kontrollert siste 7 dager og
          valutakursen er gyldig. Veiledende priser, veiledende valutakurs,
          utdaterte og ikke bekreftede priser inngår ikke i summen. Besparelsen
          gjelder mengden du har valgt; hele pakker i begge land kan gi mer
          innhold, og det står ved hver vare.
          {approxCount > 0
            ? " Summen er veiledende og gjelder de oppgitte butikkene og vilkårene."
            : ""}
          {` ${rateStatusLine(rate)}`}
        </p>
        </details>
      </section>
    );
  }
  if (demo.count > 0)
    return (
      <section className="mt-4 rounded-3xl border border-amber-200 bg-amber-100 p-5 text-amber-900">
        <h2 className={`${LABEL}`}>
          Eksempelberegning – ikke ekte besparelse · {demo.count} av {totalRows}{" "}
          varer
        </h2>
        <div className="mt-3 space-y-1.5 text-sm">
          <Row
            label="Norsk referanse for valgt mengde (eksempel)"
            value={formatKr(demo.noTotal)}
          />
          <Row
            label="I Sverige for samme mengde (eksempel)"
            value={formatKr(demo.seTotal)}
          />
        </div>
        <div className="mt-2 flex justify-between gap-3 border-t border-amber-900/20 pt-2 text-[15px] font-bold">
          <span className="min-w-0 break-words">Forskjell i eksempelet</span>
          <span className="shrink-0">
            {formatKr(demo.noTotal - demo.seTotal)}
            {demo.pct != null ? ` (${demo.pct} %)` : ""}
          </span>
        </div>
        <p className={`${NOTE} text-amber-800`}>
          Minst én av prisene er eksempeldata, ikke ekte butikkpriser. Summen
          inngår ikke i en bekreftet besparelse.
        </p>
      </section>
    );
  // Uten grunnlag vises ingen sum: bare hva som mangler og hvor mange varer
  // som ikke kan sammenlignes ennå.
  return (
    <section className="mt-4 rounded-2xl bg-[#165D39] p-3 text-white">
      <h2 className={`${LABEL} text-white/70`}>
        Prisforskjell for valgt mengde
      </h2>
      <p className="mt-1 break-words text-lg font-bold leading-snug">
        {view.headline}
      </p>
      <p className="mt-1 break-words text-sm font-semibold text-white/85">
        {view.coverage}
      </p>
      <p className={`${NOTE} text-white/70`}>
        Prisforskjellen vises når begge priser er dokumenterte, ekte og
        oppdaterte i begge land.
        {missing > 0
          ? ` ${missing} av ${totalRows} varer mangler grunnlag for en samlet sum.`
          : ""}
      </p>
    </section>
  );
}