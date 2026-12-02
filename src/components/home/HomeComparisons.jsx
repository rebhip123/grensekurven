import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  FRONT_PAGE_PAIRS,
  buildFrontPageCards,
} from "@/lib/frontPageComparisons";
import HomeComparisonCard from "@/components/home/HomeComparisonCard";
import HighValueSavings from "@/components/home/HighValueSavings";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

// De fire godkjente vareparene, rett under søket på forsiden. Krever ingen
// innlogging: bare godkjente koblinger, produkter, priser og valutakurs leses.
export default function HomeComparisons({ onListChange }) {
  const [source, setSource] = useState(null);
  const tick = useTabActiveTick();
  // Kortene regnes ut på nytt når fanen blir aktiv, slik at et tilbud som er
  // utløpt mens fanen lå i bakgrunnen forsvinner uten ny henting.
  const cards = useMemo(
    () =>
      source
        ? buildFrontPageCards(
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
        const ids = FRONT_PAGE_PAIRS.map((p) => p.match_id);
        const [ratePage, matchPage] = await Promise.all([
          base44.entities.ExchangeRates.filter(
            { currency: "SEK" },
            { sort: "-rate_date", limit: 1 },
          ),
          base44.entities.ProductMatches.filter(
            { id: { $in: ids }, status: "approved" },
            { limit: 10 },
          ),
        ]);
        const matches = matchPage.items || [];
        const productIds = [
          ...new Set(
            matches.flatMap((m) => [m.no_product_id, m.se_product_id]),
          ),
        ].filter(Boolean);
        if (!productIds.length) {
          if (!cancelled)
            setSource({ matches: [], products: {}, observations: [], rate: null });
          return;
        }
        const [productPage, obsPage] = await Promise.all([
          base44.entities.Products.filter(
            { id: { $in: productIds } },
            { limit: 50 },
          ),
          base44.entities.PriceObservations.filter(
            { product_id: { $in: productIds } },
            { limit: 300 },
          ),
        ]);
        if (cancelled) return;
        setSource({
          matches,
          products: Object.fromEntries(
            (productPage.items || []).map((p) => [p.id, p]),
          ),
          observations: obsPage.items || [],
          rate: ratePage.items?.[0] || null,
        });
      } catch {
        if (!cancelled)
          setSource({ matches: [], products: {}, observations: [], rate: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!cards || cards.length === 0) return <HighValueSavings />;

  return (
    <>
    <HighValueSavings />
    <section id="utvalgte-sammenligninger" className="mt-6 scroll-mt-4">
      <h2 className="text-base font-bold text-slate-900">
        Utvalgte sammenligninger
      </h2>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <HomeComparisonCard
            key={card.match_id}
            card={card}
            onListChange={onListChange}
          />
        ))}
      </div>
      {/* Den generelle forklaringen samles her, ikke på hvert kort. */}
      <details className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white px-4">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2">
          Slik sammenligner vi
        </summary>
        <p className="mb-3 text-sm leading-relaxed text-slate-600">
          Norsk side er en dokumentert norsk referansepris, ikke en garanti for
          laveste pris i Norge. Svensk side er en navngitt butikkpris når stedet
          er dokumentert, ellers en kjedereferanse. Svenske beløp er omregnet med
          Norges Bank-kurs og derfor merket ca.
        </p>
      </details>
    </section>
    </>
  );
}