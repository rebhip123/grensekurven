import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { buildAllCards, MAX_FRONT_PAGE_CARDS } from "@/lib/frontPageComparisons";
import { loadComparisonData } from "@/lib/comparisonData";
import HomeComparisonCard from "@/components/home/HomeComparisonCard";
import HomeCategorySections from "@/components/home/HomeCategorySections";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

// Forsiden viser de godkjente, ikke-demo varekoblingene som har en beregnet
// prisforskjell akkurat nå, og lenker til hele oversikten. Utvalget regnes ut fra
// databasen, ikke fra en fast liste. Krever ingen innlogging.
export default function HomeComparisons({ onListChange, children }) {
  const [source, setSource] = useState(null);
  const tick = useTabActiveTick();
  // Kortene regnes ut på nytt når fanen blir aktiv, slik at et tilbud som er
  // utløpt mens fanen lå i bakgrunnen forsvinner uten ny henting.
  const all = useMemo(
    () =>
      source
        ? buildAllCards(
            source.matches,
            source.products,
            source.observations,
            source.rate,
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, tick],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await loadComparisonData();
        if (!cancelled) setSource(data);
      } catch {
        if (!cancelled) setSource({ matches: [], products: {}, observations: [], rate: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!all) return <>{children}</>;
  if (all.length === 0) return <>{children}<HomeCategorySections all={[]} excluded={[]} onListChange={onListChange} /></>;

  const cards = all.slice(0, Math.min(3, MAX_FRONT_PAGE_CARDS));
  // «Mest å spare» krever en positiv svensk besparelse. Er Norge billigst på
  // alle, finnes ingen lederkampanje – da vises bare listen.
  const leadIndex = cards.findIndex((card) => (card.price.saving?.kr ?? 0) > 0);
  const lead = leadIndex >= 0 ? cards[leadIndex] : null;
  const rest = lead ? cards.filter((_, index) => index !== leadIndex) : cards;

  return (
    <>
    <section id="utvalgte-sammenligninger" className="mt-3 scroll-mt-4">
      {lead && (
        <>
          <h2 className="text-base font-bold text-slate-900">Mest å spare</h2>
          <p className="sr-only">Dokumentert prisforskjell per sammenligningsmengde. Se Slik sammenligner vi.</p>
          <div className="mt-1.5">
            <HomeComparisonCard card={lead} onListChange={onListChange} compact />
          </div>
        </>
      )}

      {rest.length > 0 && (
        <>
          <h2 className={lead ? "sr-only" : "text-base font-bold text-slate-900"}>
            Utvalgte sammenligninger
          </h2>
          <div className="mt-2 grid gap-2 lg:grid-cols-2">
            {rest.map((card) => (
              <HomeComparisonCard
                key={card.match_id}
                card={card}
                onListChange={onListChange}
                compact
              />
            ))}
          </div>
        </>
      )}

      {/* Hele det godkjente utvalget, med kategori- og butikkfilter */}
      <Link
        to="/sammenligninger"
        className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white px-4 text-sm font-bold text-[#165D39] transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
      >
        Se alle {all.length} sammenligninger <ArrowRight size={14} />
      </Link>

      {/* Den generelle forklaringen samles her, ikke på hvert kort. */}
      <details className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white px-4">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2">
          Slik sammenligner vi
        </summary>
        <p className="mb-3 text-sm leading-relaxed text-slate-600">
          Norsk side er en dokumentert norsk referansepris, ikke en garanti for
          laveste pris i Norge. Svensk side er en navngitt butikkpris når stedet
          er dokumentert, ellers en kjedereferanse. Svenske beløp er omregnet med
          Norges Bank-kurs og derfor merket ca. Utløpte og utdaterte priser gir
          ingen beregning.
        </p>
      </details>
    </section>
    {children}
    <HomeCategorySections all={all} excluded={cards.map(card => card.match_id)} onListChange={onListChange} />
    </>
  );
}