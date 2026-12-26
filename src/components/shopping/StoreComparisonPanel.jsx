import { ExternalLink, MapPin } from "lucide-react";
import { buildStoreComparison } from "@/lib/storeComparison";
import { formatKr } from "@/lib/pricing";

// Kompakt «Hvor bør jeg handle?»-visning (beholder 5 hovedfaner).
export default function StoreComparisonPanel({
  rows = [],
  obsByProduct = {},
  productsById = {},
  matchByProduct = {},
  rate = null,
}) {
  const result = buildStoreComparison(rows, { obsByProduct, productsById, matchByProduct, rate });
  if (!result.totalItems) {
    return (
      <div className="mt-2 rounded-2xl border border-dashed border-[#D8D2C4] bg-white p-6 text-center">
        <p className="text-sm font-semibold text-slate-900">Legg til varer for å sammenligne butikker.</p>
      </div>
    );
  }

  return (
    <section
      data-testid="store-comparison-panel"
      aria-label="Sammenlign butikker"
      className="space-y-2"
    >
      <div className="rounded-xl border border-[#E5E0D5] bg-white px-3 py-1">
        <p className="pt-1 text-xs leading-snug text-slate-700">
          {result.canHighlightCheapest
            ? "Sammenlignet på likt grunnlag."
            : "Ingen vinner kåres uten full og lik dekning."}
        </p>
        <details className="min-w-0">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
            Detaljer om sammenligningen ›
          </summary>
          <p className="pb-2 text-xs leading-snug text-slate-600">
            Hele handlelisten beregnes separat per bekreftet butikkavdeling. Ulike avdelinger holdes adskilt selv med samme kjedenavn. Sammenligning krever ferske priser, samme varer, mengder, pant- og medlemsvilkår. Egne svenske priser uten bekreftet butikktilknytning inngår ikke som bekreftede butikkpriser.
            {!result.canHighlightCheapest && result.noWinnerReason ? ` ${result.noWinnerReason}` : ""}
          </p>
        </details>
      </div>

      {result.cheapestBasket && (
        <div
          data-testid="cheapest-complete-basket"
          className="rounded-xl border border-[#D5DFC4] bg-[#EAF0DC] px-3 py-2 text-xs text-[#17482E]"
        >
          <p className="font-bold">
            Billigste komplette handlekurv i én butikk: {result.cheapestBasket.label} ({formatKr(result.cheapestBasket.estimateSek).replace(/ kr$/, " SEK")})
          </p>
          {result.crossStoreBest && result.crossStoreBest.differsFromSingleStore && (
            <p className="mt-0.5 text-[#45614C]">
              Billigste enkeltvarer på tvers av {result.crossStoreBest.storeCount} butikker: {formatKr(result.crossStoreBest.estimateSek).replace(/ kr$/, " SEK")} (krever flere stopp).
            </p>
          )}
        </div>
      )}

      {result.groups.map((group) => {
        const isCheapest = result.cheapestStoreKey === group.key;
        const mapQuery = group.meta ? `${group.label} ${group.meta.areaName} Sverige` : `${group.label} Sverige`;
        return (
          <article
            key={group.key}
            data-testid={`store-group-${group.key}`}
            className="rounded-xl border border-[#E5E0D5] bg-white p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-sm font-bold text-slate-900">
                  {group.label}
                  {isCheapest && (
                    <span className="ml-1.5 text-xs font-semibold text-[#165D39]">
                      · Lavest sum
                    </span>
                  )}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                  {group.pricedCount} av {result.totalItems} på hele listen
                  {group.missingForFullList > 0 && group.kind === "store" && (
                    <span className="text-amber-800"> · {group.missingForFullList} uten pris her</span>
                  )}
                </p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                {group.estimateSek != null ? (
                  <>
                    <p className="text-sm font-bold text-[#165D39]">
                      {formatKr(group.estimateSek).replace(/ kr$/, " SEK")}
                    </p>
                    {group.estimateNok != null ? (
                      <p className="text-xs text-slate-600">
                        ca. {formatKr(group.estimateNok).replace(/ kr$/, " NOK")}
                      </p>
                    ) : (
                      <p className="text-xs text-amber-800">Uten NOK-omregning</p>
                    )}
                  </>
                ) : (
                  <p className="text-xs font-semibold text-amber-800">Ingen sum</p>
                )}
              </div>
            </div>

            {group.depositEstimateSek > 0 && (
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                Inkl. dokumentert pant: {formatKr(group.depositEstimateSek).replace(/ kr$/, " SEK")}
              </p>
            )}
            {group.savingNok != null && group.comparedCount > 0 && (
              <p className="mt-1 text-xs font-medium text-[#165D39] tabular-nums">
                Varebesparelse uten pant: ca. {formatKr(group.savingNok).replace(/ kr$/, " NOK")} ({group.comparedCount} sammenlignet)
              </p>
            )}
            {group.kind === "personal" && (
              <p className="mt-1 text-xs text-amber-900">
                Egne priser uten dokumentert butikktilknytning inngår ikke som bekreftede butikkpriser.
              </p>
            )}
            {group.hasStalePrices && (
              <p className="mt-1 text-xs text-amber-900">
                Inneholder utdaterte eller veiledende priser.
              </p>
            )}
            {group.hasMemberTerms && (
              <p className="mt-1 text-xs text-amber-900">
                Inneholder medlems-/appvilkår.
              </p>
            )}
            {group.hasUnknownDeposit && (
              <p className="mt-1 text-xs text-amber-800">Pant kan komme i tillegg.</p>
            )}
            {group.kind === "online" && (
              <p className="mt-1 text-xs text-slate-600">Nettpriser er ikke bekreftede priser i grensebutikk.</p>
            )}
            {group.kind === "store" && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-[#F1EEE6] pt-2">
                {group.meta?.url && (
                  <a
                    href={group.meta.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#E5E0D5] px-2.5 text-xs font-semibold text-[#165D39]"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    Tilbud og åpningstider
                  </a>
                )}
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#E5E0D5] px-2.5 text-xs font-semibold text-slate-700"
                >
                  <MapPin size={14} aria-hidden="true" />
                  Veibeskrivelse
                </a>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
