import { Component, lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { buildAllCards } from "@/lib/frontPageComparisons";
import { loadComparisonData } from "@/lib/comparisonData";
import { filterCards, filterOptions } from "@/lib/comparisonFilters";
import HomeComparisonCard from "@/components/home/HomeComparisonCard";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

// Keep the optional group engine out of the initial comparison bundle.
const MeatGroupsPilot = lazy(() => import("@/components/MeatGroupsPilot"));
const ALLE = "Alle";

class GroupViewBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mt-3 rounded-xl border border-[#E5E0D5] bg-white p-3 text-sm">
        <p>Kunne ikke åpne varegruppene. Prøv å laste siden på nytt, eller fortsett med enkeltvarer.</p>
        <button type="button" onClick={this.props.onExit} className="min-h-[44px] font-semibold text-[#165D39] underline">Vis enkeltvarer</button>
      </div>
    );
  }
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${
        active
          ? "border-[#165D39] bg-[#EBF1E6] text-[#165D39]"
          : "border-[#E5E0D5] bg-white text-slate-700"
      }`}
    >
      {children}
    </button>
  );
}

// Hele det godkjente utvalget av prissammenligninger, med kategori- og
// butikkfilter. Samme kort, samme prisvakter og samme beregning som forsiden –
// bare uten de seks kortene forsiden har plass til.
export default function Comparisons() {
  const [source, setSource] = useState(null);
  const [failed, setFailed] = useState(false);
  const [params, setParams] = useSearchParams();
  const groupView = params.get("visning") === "grupper";
  const groupQuery = (params.get("gruppesok") || "").slice(0,80);
  const tick = useTabActiveTick();
  const category = params.get("kategori") || "";
  const store = params.get("butikk") || "";
  const scope = params.get("pristype") || "";
  const query = params.get("sok") || "";
  const confirmedOnly = params.get("bekreftet") === "1";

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
    if (groupView) return;
    setFailed(false);
    let cancelled = false;
    (async () => {
      try {
        const data = await loadComparisonData();
        if (!cancelled) setSource(data);
      } catch {
        if (!cancelled) {
          setSource({ matches: [], products: {}, observations: [], rate: null });
          setFailed(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [groupView]);

  const options = useMemo(() => filterOptions(all || []), [all]);
  const shown = useMemo(
    () => filterCards(all || [], { category, store, scope, query, confirmedOnly }),
    [all, category, store, scope, query, confirmedOnly],
  );

  const choose = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <div className="px-2 pt-3 sm:px-4">
      <Link
        to="/"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
      >
        <ArrowLeft size={16} /> Til forsiden
      </Link>

      <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
        {groupView ? "Varegrupper" : "Alle sammenligninger"}
      </h1>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">
        {groupView ? "Sammenlign tilsvarende varer per kg eller liter. Laveste registrerte pris, ikke hele markedet." : "Godkjente varekoblinger med en dokumentert pris på begge sider. Norsk side er en norsk referansepris, svensk side en butikk- eller kjedepris."}
      </p>

      <div role="group" aria-label="Visning" className="mt-3 flex flex-wrap gap-2">
        <Chip active={!groupView} onClick={() => choose("visning", null)}>Enkeltvarer</Chip>
        <Chip active={groupView} onClick={() => choose("visning", "grupper")}>Varegrupper</Chip>
      </div>
      {groupView ? <>{(query || scope || category || store || confirmedOnly) && <p className="mt-2 text-xs text-slate-600">Filtre gjelder enkeltvarer, ikke varegruppene.</p>}<GroupViewBoundary onExit={() => choose("visning", null)}>
        <Suspense fallback={<p role="status" className="mt-4 text-sm text-slate-600">Henter varegruppevisningen …</p>}>
          <MeatGroupsPilot key={groupQuery} initialQuery={groupQuery} />
        </Suspense>
      </GroupViewBoundary></> : <>
      {all == null && (
        <p className="mt-6 py-6 text-center text-sm text-slate-400" role="status">
          Henter sammenligninger …
        </p>
      )}

      {failed && (
        <p className="mt-4 rounded-2xl border border-[#E5E0D5] bg-white p-4 text-sm text-slate-600">
          Kunne ikke hente sammenligningene akkurat nå. Prøv igjen om litt.
        </p>
      )}

      {all && all.length === 0 && !failed && (
        <p className="mt-4 rounded-2xl border border-[#E5E0D5] bg-white p-5 text-sm leading-relaxed text-slate-600">
          Det er ingen godkjente sammenligninger med brukbar pris akkurat nå.
          Utvalget fylles på når priser og varekoblinger er kontrollert.
        </p>
      )}

      {all && all.length > 0 && (
        <>
          <p className="mt-3 text-sm font-semibold text-slate-700">
            {shown.length} av {all.length} sammenligninger
          </p>

          <div className="mt-3 space-y-2">
            <label className="block text-sm font-semibold text-slate-700" htmlFor="comparison-search">
              Finn en vare
            </label>
            <input id="comparison-search" type="search" value={query}
              onChange={(event) => choose("sok", event.target.value)}
              placeholder="Søk etter vare eller merke"
              className="min-h-[44px] w-full rounded-xl border border-[#E5E0D5] bg-white px-3 text-base text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
            />
            <div role="group" aria-label="Filtrer på pristype" className="flex flex-wrap gap-2">
              {[
                ["", "Alle priser"],
                ["local", "Dokumentert butikkpris"],
                ["online", "Nettpris"],
                ["reference", "Kjedereferanse / øvrig"],
              ].map(([id, label]) => (
                <Chip key={id} active={scope === id} onClick={() => choose("pristype", id)}>
                  {label}
                </Chip>
              ))}
            </div>
            <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={confirmedOnly}
                onChange={(event) => choose("bekreftet", event.target.checked ? "1" : null)}
                className="h-5 w-5 accent-[#165D39]"
              />
              Bare bekreftede prisforskjeller
            </label>
            {(query || scope || category || store || confirmedOnly) && (
              <button type="button"
                onClick={() => setParams(new URLSearchParams(), { replace: true })}
                className="min-h-[44px] text-sm font-semibold text-[#165D39] underline"
              >Nullstill filtre</button>
            )}
            <p className="text-xs text-slate-500">Filtrerer prisgrunnlaget på hvert valgt varekort. Nettpriser er ikke lokale butikkpriser.</p>
          </div>

          {options.categories.length > 1 && (
            <div
              role="group"
              aria-label="Filtrer på kategori"
              className="mt-3 flex gap-2 overflow-x-auto pb-1"
            >
              <Chip active={!category} onClick={() => choose("kategori", null)}>
                {ALLE}
              </Chip>
              {options.categories.map((item) => (
                <Chip
                  key={item.id}
                  active={category === item.id}
                  onClick={() => choose("kategori", item.id)}
                >
                  {item.id} ({item.count})
                </Chip>
              ))}
            </div>
          )}

          {options.stores.length > 1 && (
            <div
              role="group"
              aria-label="Filtrer på butikk"
              className="mt-2 flex gap-2 overflow-x-auto pb-1"
            >
              <Chip active={!store} onClick={() => choose("butikk", null)}>
                Alle butikker
              </Chip>
              {options.stores.map((item) => (
                <Chip
                  key={item.id}
                  active={store === item.id}
                  onClick={() => choose("butikk", item.id)}
                >
                  {item.id} ({item.count})
                </Chip>
              ))}
            </div>
          )}

          {shown.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-[#E5E0D5] bg-white p-5">
              <p className="text-sm leading-relaxed text-slate-600">
                Ingen sammenligninger passer med dette utvalget.
              </p>
              <button
                type="button"
                onClick={() => setParams(new URLSearchParams(), { replace: true })}
                className="mt-3 inline-flex min-h-[44px] items-center rounded-full bg-[#165D39] px-4 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
              >
                Vis alle
              </button>
            </div>
          ) : (
            <div className="mt-2 grid gap-2 lg:grid-cols-2">
              {shown.map((card) => (
                <HomeComparisonCard
                  key={card.match_id}
                  card={card}
                  onListChange={() => {}}
                  compact
                />
              ))}
            </div>
          )}

          <p className="mt-4 pb-2 text-[10px] leading-relaxed text-slate-400">
            Varekoblingene er kontrollert mot produktnavn, merke, variant og
            pakningsstørrelse. Prisene er kontrollert mot kilden og kan endre
            seg. Utløpte og utdaterte priser gir ingen beregning.
          </p>
        </>
      )}
      </>}
    </div>
  );
}