import { formatKr, rateStatusLine } from "@/lib/pricing";

const NOTE = "mt-3 break-words text-[13px] leading-relaxed";
const Row = ({ label, value, className = "" }) => (
  <div className={`flex justify-between gap-3 ${className}`}>
    <span className="min-w-0 break-words">{label}</span>
    <span className="shrink-0 font-bold">{value}</span>
  </div>
);

// Sammendraget for den valgte mengden, regnet med savingTotals – samme sum som
// forsiden bruker. Antall varer som inngår står i klartekst.
export default function ShoppingTotals({
  okTotals,
  demo,
  totalRows,
  approxCount,
  missing,
  rate,
}) {
  const { count, noTotal, seTotal, saving, savingPct } = okTotals;
  if (count > 0) {
    const equal = Math.abs(saving) < 0.005;
    return (
      <section className="mt-4 rounded-3xl bg-[#165D39] p-5 text-white">
        <h2 className="text-[15px] font-bold">
          Estimert besparelse i Sverige · {count} av {totalRows} varer
        </h2>
        <div className="mt-3 space-y-1.5 text-sm">
          <Row label="Norsk referanse for valgt mengde" value={formatKr(noTotal)} />
          <Row
            label="I Sverige for samme mengde (omregnet til NOK)"
            value={formatKr(seTotal)}
          />
        </div>
        <div className="mt-2 flex justify-between gap-3 border-t border-white/20 pt-2 text-[15px] font-bold">
          <span className="min-w-0 break-words">
            {equal
              ? "Samme pris i begge land"
              : saving > 0
                ? "Ca. lavere i Sverige"
                : "Ca. høyere i Sverige"}
          </span>
          <span className="shrink-0">
            {formatKr(Math.abs(saving))}
            {savingPct != null && !equal ? ` (${Math.abs(savingPct)} %)` : ""}
          </span>
        </div>
        <p className={`${NOTE} text-white/70`}>
          Beregnet på {count} av {totalRows} varer der begge priser er kontrollert
          siste 7 dager og valutakursen er gyldig. Veiledende priser, veiledende
          valutakurs, utdaterte og ikke bekreftede priser inngår ikke i summen.
          Besparelsen gjelder mengden du har valgt; hele pakker i begge land kan gi
          mer innhold, og det står ved hver vare.
          {approxCount > 0
            ? " Summen er veiledende og gjelder de oppgitte butikkene og vilkårene."
            : ""}
          {` ${rateStatusLine(rate)}`}
        </p>
      </section>
    );
  }
  if (demo.count > 0)
    return (
      <section className="mt-4 rounded-3xl border border-amber-200 bg-amber-100 p-5 text-amber-900">
        <h2 className="text-[15px] font-bold">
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
          <span>Forskjell i eksempelet</span>
          <span>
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
  return (
    <section className="mt-4 rounded-3xl bg-[#165D39] p-5 text-white">
      <h2 className="text-[15px] font-bold">Ingen besparelse å vise ennå</h2>
      <p className="mt-1 break-words text-sm leading-relaxed text-white/70">
        Besparelse vises når prisene er dokumenterte, ekte og oppdaterte i begge
        land.
        {missing > 0
          ? ` ${missing} av ${totalRows} varer mangler grunnlag for en samlet sum.`
          : ""}
      </p>
    </section>
  );
}