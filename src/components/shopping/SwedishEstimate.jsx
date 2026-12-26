import { formatKr } from "@/lib/pricing";

// Forklaringen skal beskrive samme utvalg som beløpet: en vare uten brukbar
// svensk pris og en eksempelvare er to ulike grunner til å stå utenfor summen.
function coverageText({ count, total, missing, demoCount }) {
  if (count >= total) return "Alle varer i listen har brukbar svensk pris.";
  const parts = [];
  if (missing > 0)
    parts.push(
      `${missing} ${missing === 1 ? "vare mangler" : "varer mangler"} brukbar svensk pris.`,
    );
  if (demoCount > 0)
    parts.push(
      `${demoCount} ${demoCount === 1 ? "vare er" : "varer er"} eksempeldata og holdes utenfor summen.`,
    );
  return parts.join(" ") || "Ikke alle varer har en svensk pris som kan brukes.";
}

// Svensk prisoverslag gjelder de hele pakkene du faktisk må kjøpe – ikke samme
// mengde i begge land. Det er derfor skilt fra sammenligningen lenger ned.
export default function SwedishEstimate({
  estimate,
  estimateSek = null,
  count,
  total,
  missing,
  demoCount = 0,
  fxMissing = false,
  hasUnknownDeposit = false,
  isProvisional = false,
  breakdown = [],
}) {
  return (
    <section className="mt-4 rounded-2xl border border-[#D5DFC4] bg-[#EAF0DC] p-3">
      <h2 className="text-[15px] font-bold text-[#17482E]">
        {isProvisional || hasUnknownDeposit || fxMissing
          ? `Foreløpig sum (${count} av ${total} prisede)`
          : "Svensk prisoverslag – hele pakker"}
      </h2>
      <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-[#17482E]">
        {estimateSek != null
          ? `${estimateSek.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SEK`
          : estimate != null
            ? `${formatKr(estimate)} NOK`
            : "Mangler pris"}
        {estimateSek != null && estimate != null && (
          <span className="ml-2 text-sm font-semibold text-[#45614C]">
            (ca. {formatKr(estimate).replace(/ kr$/, " NOK")})
          </span>
        )}
      </p>
      {fxMissing && (
        <p className="mt-0.5 text-xs font-semibold text-amber-900">
          Valutakurs mangler eller er utdatert – viser kun SEK.
        </p>
      )}
      {hasUnknownDeposit && (
        <p className="mt-0.5 text-xs font-semibold text-amber-900">
          Pant kan komme i tillegg.
        </p>
      )}
      {breakdown.length > 0 && (
        <details className="mt-3 rounded-xl border border-[#D5DFC4] bg-white/60 px-3">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-[#17482E]">
            Se hvor prisene kommer fra
          </summary>
          <dl className="space-y-2 pb-3 text-sm text-[#17482E]">
            {breakdown.map((group) => (
              <div key={group.key} className="flex items-start justify-between gap-3">
                <dt className="min-w-0 break-words">{group.label} ({group.count} varer)</dt>
                <dd className="shrink-0 font-semibold">{formatKr(group.amount)}</dd>
              </div>
            ))}
          </dl>
          <p className="pb-3 text-xs leading-relaxed text-[#45614C]">
            Nett- og kjedereferanser er ikke bekreftede priser i en grensebutikk.
            Beløpene er deler av prisoverslaget, ikke ekstra kostnader.
          </p>
        </details>
      )}
      <p className="mt-1 break-words text-xs font-semibold text-[#45614C]">
        Pris finnes for {count} av {total} varer. Pant, medlemspriser og reisekostnader er ikke inkludert.
      </p>
      <details className="mt-1">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-[#17482E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">Om prisoverslaget</summary>
        <p className="pb-1 break-words text-sm leading-snug text-[#45614C]">
          Gjelder de pakkene du faktisk må kjøpe i Sverige, ikke samme mengde i
          begge land. {coverageText({ count, total, missing, demoCount })}{" "}
          Prisene kan gjelde flere butikker.
        </p>
      </details>
    </section>
  );
}