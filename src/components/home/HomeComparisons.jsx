import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { buildFrontPageCards } from "@/lib/frontPageComparisons";
import HomeComparisonCard from "@/components/home/HomeComparisonCard";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

const EMPTY = { matches: [], products: {}, observations: [], rate: null };

// Henter alle sider av en spørring. Forsiden skal se hele det godkjente
// utvalget, ikke bare første side.
async function loadAll(entity, query, options, maxPages = 4) {
  const items = [];
  let cursor = null;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await entity.filter(
      query,
      cursor ? { ...options, cursor } : options,
    );
    items.push(...(result.items || []));
    if (!result.has_more || !result.next_cursor) break;
    cursor = result.next_cursor;
  }
  return items;
}

// Forsiden viser godkjente, ikke-demo varekoblinger med en brukbar pris på begge
// sider. Utvalget regnes ut fra databasen, ikke fra en fast liste. Krever ingen
// innlogging: bare koblinger, produkter, priser og valutakurs leses.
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
        const [ratePage, matchList] = await Promise.all([
          base44.entities.ExchangeRates.filter(
            { currency: "SEK" },
            { sort: "-rate_date", limit: 1 },
          ),
          loadAll(
            base44.entities.ProductMatches,
            { status: "approved" },
            { limit: 50 },
          ),
        ]);
        const matches = (matchList || []).filter(
          (m) => m.match_method !== "demo",
        );
        const productIds = [
          ...new Set(
            matches.flatMap((m) => [m.no_product_id, m.se_product_id]),
          ),
        ].filter(Boolean);
        if (!productIds.length) {
          if (!cancelled) setSource(EMPTY);
          return;
        }
        const [products, observations] = await Promise.all([
          loadAll(
            base44.entities.Products,
            { id: { $in: productIds } },
            { limit: 100 },
          ),
          loadAll(
            base44.entities.PriceObservations,
            { product_id: { $in: productIds } },
            { limit: 200 },
          ),
        ]);
        if (cancelled) return;
        setSource({
          matches,
          products: Object.fromEntries(
            (products || []).map((p) => [p.id, p]),
          ),
          observations: observations || [],
          rate: ratePage.items?.[0] || null,
        });
      } catch {
        if (!cancelled) setSource(EMPTY);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!cards || cards.length === 0) return null;

  // Det største dokumenterte sparet står først, med sammenligningsmengden i
  // prisfeltet på kortet. Resten følger under. Et par uten beregnet forskjell
  // (f.eks. bare et flerkjøp) kan aldri bli «mest å spare».
  const leadIndex = cards.findIndex((card) => card.price.saving);
  const lead = leadIndex >= 0 ? cards[leadIndex] : null;
  const rest = lead
    ? cards.filter((_, index) => index !== leadIndex)
    : cards;

  return (
    <section id="utvalgte-sammenligninger" className="mt-6 scroll-mt-4">
      {lead && (
        <>
          <h2 className="text-base font-bold text-slate-900">Mest å spare</h2>
          <p className="mt-1 text-[11px] text-slate-500">
            Største dokumenterte prisforskjell per sammenligningsmengde. Norsk
            side er en norsk referansepris, svensk side en dokumentert butikk-
            eller kjedepris.
          </p>
          <div className="mt-3">
            <HomeComparisonCard card={lead} onListChange={onListChange} />
          </div>
        </>
      )}

      {rest.length > 0 && (
        <>
          <h2 className="mt-6 text-base font-bold text-slate-900">
            Utvalgte sammenligninger
          </h2>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {rest.map((card) => (
              <HomeComparisonCard
                key={card.match_id}
                card={card}
                onListChange={onListChange}
              />
            ))}
          </div>
        </>
      )}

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
  );
}