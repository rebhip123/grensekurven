import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { buildAllCards, MAX_FRONT_PAGE_CARDS } from "@/lib/frontPageComparisons";
import { loadComparisonData } from "@/lib/comparisonData";
import { rankedPackageCards } from "@/lib/homePackageSavings";
import { reviewedMeatDifference } from "@/lib/productDifferences";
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
  const ranked = rankedPackageCards(eligible);
  const byMatch = new Map(ranked.map(row => [row.card.match_id, row.saving]));
  const ordered = [...ranked.map(row => row.card), ...eligible.filter(card => !byMatch.has(card.match_id))];
  const cards = ordered.slice(0, Math.min(3, MAX_FRONT_PAGE_CARDS));
  const lead = ranked.length ? cards[0] : null;
  const rest = lead ? cards.slice(1) : cards;
  const savingLabel = card => {
    const s = byMatch.get(card.match_id);
    if (!s) return null;
    return <p className="mb-1 text-sm font-bold text-[#165D39]" data-testid="home-package-saving">
      Spar ca. {Math.floor(s.kr).toLocaleString("nb-NO")} kr på {s.quantity.toLocaleString("nb-NO")} {s.unit}
      <span className="block text-xs font-normal text-slate-600">{s.noPackages} norsk{ s.noPackages === 1 ? " pakke" : "e pakker"} mot 1 svensk pakke</span>
    </p>;
  };

  return (
    <>
    <section id="utvalgte-sammenligninger" className="mt-3 scroll-mt-4">
      {lead && (
        <>
          <h2 className="text-base font-bold text-slate-900">Mest å spare</h2>
          <p className="sr-only">Dokumentert prisforskjell for samme mengde i hele pakninger. Se Slik sammenligner vi.</p>
          <div className="mt-1.5">
            {savingLabel(lead)}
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
              <div key={card.match_id} className="min-w-0">
                {savingLabel(card)}
                <HomeComparisonCard card={card} onListChange={onListChange} compact />
              </div>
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
          ingen beregning. Mest å spare rangerer dokumenterte hele pakninger med samme totalmengde. Eventuell tilleggspant vises i prisvilkårene og er ikke med i sparebeløpet.
        </p>
      </details>
    </section>
    {children}
    <HomeCategorySections all={eligible} excluded={cards.map(card => card.match_id)} onListChange={onListChange} />
    </>
  );
}