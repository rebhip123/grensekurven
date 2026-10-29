import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  FRONT_PAGE_PAIRS,
  buildFrontPageCards,
} from "@/lib/frontPageComparisons";
import HomeComparisonCard from "@/components/home/HomeComparisonCard";

// De fire godkjente vareparene, rett under søket på forsiden. Krever ingen
// innlogging: bare godkjente koblinger, produkter, priser og valutakurs leses.
export default function HomeComparisons() {
  const [cards, setCards] = useState(null);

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
          if (!cancelled) setCards([]);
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
        setCards(
          buildFrontPageCards(
            matches,
            Object.fromEntries(
              (productPage.items || []).map((p) => [p.id, p]),
            ),
            obsPage.items || [],
            ratePage.items?.[0] || null,
          ),
        );
      } catch {
        if (!cancelled) setCards([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!cards || cards.length === 0) return null;

  return (
    <section id="utvalgte-sammenligninger" className="mt-6 scroll-mt-4">
      <h2 className="text-base font-bold text-slate-900">
        Utvalgte sammenligninger
      </h2>
      <p className="mt-1 text-[12px] leading-snug text-slate-500">
        Norske priser er MENYs nettpris, ikke lokal butikkpris. Svenske priser er
        kjedepriser (referanse) når butikksted ikke er dokumentert. Svenske beløp
        er omregnet med Norges Bank-kurs og derfor merket ca.
      </p>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {cards.map((card) => (
          <HomeComparisonCard key={card.match_id} card={card} />
        ))}
      </div>
    </section>
  );
}