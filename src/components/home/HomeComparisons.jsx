import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { buildAllCards, MAX_FRONT_PAGE_CARDS } from "@/lib/frontPageComparisons";
import { loadComparisonData } from "@/lib/comparisonData";
import { featuredPackageCards } from "@/lib/homePackageSavings";
import { reviewedMeatDifference } from "@/lib/productDifferences";
import { homeDrinkPairAllowed } from "@/lib/homeDrinkComparison";
import HomeComparisonCard from "@/components/home/HomeComparisonCard";
import HomeCategorySections from "@/components/home/HomeCategorySections";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

// Forsiden viser de godkjente, ikke-demo varekoblingene som har en beregnet
// prisforskjell akkurat nå, og lenker til hele oversikten. Utvalget regnes ut fra
// databasen, ikke fra en fast liste. Krever ingen innlogging.
export default function HomeComparisons({ onListChange, children }) {
  const [source, setSource] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const tick = useTabActiveTick();
  // Kortene regnes ut på nytt når fanen blir aktiv, slik at et tilbud som er
  // utløpt mens fanen lå i bakgrunnen forsvinner uten ny henting.
  const all = useMemo(
    () =>
      source
        ? buildAllCards(
            source.matches.filter(m => homeDrinkPairAllowed(source.products[m.no_product_id], source.products[m.se_product_id])),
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
    setLoadError(false);
    (async () => {
      try {
        const data = await loadComparisonData();
        if (!cancelled) setSource(data);
      } catch {
        if (!cancelled) setLoadError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (loadError) return <>
    <section className="mt-3 rounded-xl border border-[#E5E0D5] bg-white p-3" aria-label="Prissammenligninger">
      <p role="status" className="text-sm text-slate-700">Kunne ikke hente prissammenligninger.</p>
      <button type="button" onClick={() => setAttempt(n => n + 1)}
        className="mt-1 min-h-[44px] rounded-lg px-3 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">Prøv igjen</button>
    </section>
    {children}
  </>;
  if (!all) return <><p role="status" className="mt-3 text-sm text-slate-600">Henter prissammenligninger …</p>{children}</>;
  if (all.length === 0) return <>{children}<HomeCategorySections all={[]} excluded={[]} onListChange={onListChange} /></>;

  // Prefer documented equal-quantity purchases, not unrelated kg/l/stk savings.
  // Keep the full comparison list and category sections unchanged.
  const eligible = all.filter(card => !reviewedMeatDifference(card.noSide.product, card.seSide.product));
  const ranked = featuredPackageCards(eligible);
  const byMatch = new Map(ranked.map(row => [row.card.match_id, row.saving]));
  // Do not pad a savings headline with conditional, negative or unrankable prices.
  const ordered = ranked.length ? ranked.map(row => row.card) : eligible;
  const cards = ordered.slice(0, Math.min(2, MAX_FRONT_PAGE_CARDS));

  return (
    <>
    <section id="utvalgte-sammenligninger" className="mt-3 min-w-0 scroll-mt-4" style={{maxWidth:"100%", minWidth:0}}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">{ranked.length ? "Mest å spare" : "Utvalgte sammenligninger"}</h2>
        <Link to="/sammenligninger" aria-label={`Se alle ${all.length} sammenligninger`}
          className="flex min-h-[44px] shrink-0 items-center gap-1 text-sm font-semibold text-[#165D39]">Se alle <ArrowRight size={14}/></Link>
      </div>
      <div data-testid="home-comparison-list" className="grid min-w-0 grid-cols-1 gap-2">
        {cards.map(card => <HomeComparisonCard key={card.match_id} card={card} featuredSaving={byMatch.get(card.match_id)} onListChange={onListChange} compact />)}
      </div>
    </section>
    {children}
    <HomeCategorySections all={eligible} excluded={cards.map(card => card.match_id)} onListChange={onListChange} />
    </>
  );
}