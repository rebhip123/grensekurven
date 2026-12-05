import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, ArrowRight, Fuel, Tag, ListPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { rateStatusLine } from "@/lib/pricing";
import { readStoreParam, selectOffers } from "@/lib/offersView";
import { loadListSummary, summarizeList } from "@/lib/homeListSummary";
import OfferRow from "@/components/OfferRow";
import HomeComparisons from "@/components/home/HomeComparisons";
import HomeListCard from "@/components/home/HomeListCard";
import CategoryIcon from "@/components/CategoryIcon";
import { Image } from "@/components/ui/image";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import { BORDER_FAVORITES } from "@/lib/categoryLinks";

// Den kontrollerte, frilagte grisen – samme motiv, lue og kr-mynt som originalen.
const PIG_URL =
  "https://media.base44.com/images/public/6adcbd4790fd01b211662fbc/65a0e71fe_Rosasparegrismedmyntogstrikkelue.png";

export default function Home() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [rate, setRate] = useState(null);
  const [offerData, setOfferData] = useState(null);
  // «Vis alle» utvider tilbudsutvalget til alle gyldige tilbud, inkludert
  // medlems- og flerkjøpstilbud.
  const [showAllOffers, setShowAllOffers] = useState(false);
  const [params, setParams] = useSearchParams();
  const [listSummary, setListSummary] = useState(null);
  // Råvarene bak oppsummeringen, slik at beløpet kan regnes på nytt når fanen
  // blir aktiv – uten ny henting og uten å miste noe.
  const listRaw = useRef(null);
  const tabTick = useTabActiveTick();

  // Ukens tilbud: gjeldende tilbud fra verifiserte lokale butikker. Råvarene
  // lagres slik de ble hentet. Hvilke tilbud som vises avgjøres ved hver
  // rendring, så et tilbud som utløper mens fanen ligger i bakgrunnen
  // forsvinner uten ny henting.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [ratePage, offerPage] = await Promise.all([
          base44.entities.ExchangeRates.filter(
            { currency: "SEK" },
            { sort: "-rate_date", limit: 1 },
          ),
          base44.entities.PriceObservations.filter(
            {
              is_current: true,
              store_country: "SE",
              price_type: { $in: ["offer", "member", "multiprice"] },
            },
            { limit: 400 },
          ),
        ]);
        if (cancelled) return;
        setRate(ratePage.items?.[0] || null);
        const observations = offerPage.items || [];
        const ids = [
          ...new Set(observations.map((o) => o.product_id).filter(Boolean)),
        ];
        const prods = ids.length
          ? (
              await base44.entities.Products.filter(
                { id: { $in: ids } },
                { limit: 250 },
              )
            ).items || []
          : [];
        if (cancelled) return;
        setOfferData({
          observations,
          productsById: Object.fromEntries(prods.map((p) => [p.id, p])),
        });
      } catch {
        if (!cancelled) setOfferData({ observations: [], productsById: {} });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Butikkvalget ligger i URL-en, så en retur fra en vare beholder filteret.
  const storeId = readStoreParam(params);
  // Samme råvarer vurderes på nytt ved faneaktivering (tabTick): prisenes
  // sluttdato leses ved rendring, uten nye kall og uten å nullstille valget.
  const offers = useMemo(
    () =>
      offerData
        ? selectOffers({
            observations: offerData.observations,
            productsById: offerData.productsById,
            storeId,
            rate,
            now: new Date(),
            expandAll: showAllOffers,
          })
        : null,
    [offerData, storeId, rate, tabTick, showAllOffers],
  );

  const chooseStore = (id) => {
    setShowAllOffers(false);
    const next = new URLSearchParams(params);
    if (id) next.set("butikk", id);
    else next.delete("butikk");
    setParams(next, { replace: true });
  };

  // Handlelisteoppsummering: antall varer, prisdekning, overslag og gyldig
  // besparelse. Kalles også på nytt når forsiden har lagt til en vare, slik at
  // sammendraget alltid viser de lagrede radene. Et eldre svar fra en tidligere
  // henting kan aldri overskrive et nyere.
  const summaryRun = useRef(0);
  const refreshListSummary = useCallback(async () => {
    const run = ++summaryRun.current;
    const current = () => summaryRun.current === run;
    try {
      const me = await base44.auth.me();
      const { summary, raw } = await loadListSummary(
        base44.entities,
        me.id,
      );
      if (!current()) return;
      listRaw.current = raw;
      setListSummary(summary);
    } catch {
      if (current()) setListSummary({ count: null });
    }
  }, []);

  useEffect(() => {
    refreshListSummary();
  }, [refreshListSummary]);

  // Blir fanen aktiv igjen, vurderes de samme råvarene på nytt. Har en pris
  // eller kurs passert aldersgrensen mens fanen lå i bakgrunnen, forsvinner
  // besparelsen i stedet for å stå igjen som bekreftet.
  useEffect(() => {
    if (!tabTick || !listRaw.current) return;
    setListSummary(summarizeList(listRaw.current));
  }, [tabTick]);

  const shortcuts = [
    { label: "Matvarer", icon: Search, action: () => navigate("/sok") },
    {
      label: "Ukens tilbud",
      icon: Tag,
      action: () =>
        document
          .getElementById("ukens-tilbud")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    },
    { label: "Handleliste", icon: ListPlus, action: () => navigate("/handleliste") },
    { label: "Drivstoff", icon: Fuel, action: () => navigate("/drivstoff") },
  ];

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(
      query.trim() ? `/sok?q=${encodeURIComponent(query.trim())}` : "/sok",
    );
  };

  return (
    <div className="px-4 pt-5">
      {/* 1. Kompakt topp: grisen frittstående på krembakgrunnen */}
      <header className="flex items-center gap-3">
        <Image
          src={PIG_URL}
          alt="Grensekurven-gris med kr-mynt og strikkelue"
          className="h-14 w-14 shrink-0"
          fittingType="fit"
        />
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Grensekurven
          </h1>
          <p className="text-sm font-medium text-[#165D39]">
            Planlegg. Sammenlign. Spar.
          </p>
        </div>
      </header>

      {/* 2. Søk høyt på siden – samme søkeflyt som før */}
      <form onSubmit={submitSearch} role="search" className="mt-4">
        <div className="flex items-center gap-2 rounded-2xl border border-[#E5E0D5] bg-white px-4 py-2.5 shadow-sm focus-within:border-[#165D39]">
          <Search size={20} className="shrink-0 text-[#165D39]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Søk etter vare eller merke"
            aria-label="Søk etter vare eller merke"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-slate-900 outline-none placeholder:text-slate-400"
          />
          <button
            type="submit"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#165D39] text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
            aria-label="Søk"
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </form>

      {/* 3. Grensehandelfavoritter – samme kategori-ID-er og søkeflyt. */}
      <section aria-labelledby="border-favorites-heading" className="mt-5">
        <h2 id="border-favorites-heading" className="text-base font-bold text-slate-900">
          Grensehandelfavoritter
        </h2>
        <p className="mt-1 text-xs text-slate-500">Finn varer og sammenlign priser.</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {BORDER_FAVORITES.map((category) => (
            <Link
              key={category.id}
              to={`/sok?kategori=${category.id}`}
              className="flex min-h-[56px] min-w-0 items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EBF1E6]" aria-hidden="true">
                <CategoryIcon category={category.id} size={19} className="text-[#165D39]" />
              </span>
              <span className="min-w-0 break-words">{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Redaksjonelle snarveier, ikke salgsrangering. Bruk eksisterende søk. */}
      <section aria-labelledby="popular-searches-heading" className="mt-4">
        <h2 id="popular-searches-heading" className="text-sm font-bold text-slate-900">
          Finn grensehandelfavorittene
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {["Pepsi Max", "Kjøttdeig", "Bacon", "Kyllingfilet", "Jarlsberg", "Monster", "Pampers", "Libero"].map((term) => (
            <Link
              key={term}
              to={`/sok?q=${encodeURIComponent(term)}`}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E0D5] bg-white px-3 text-xs font-semibold text-[#165D39] hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
            >
              {term}
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Fire utvalgte sammenligninger (godkjente varepar) */}
      <HomeComparisons onListChange={refreshListSummary} />

      {/* 5. Fire snarveier i to kolonner */}
      <section className="mt-6 grid grid-cols-2 gap-3">
        {shortcuts.map(({ label, icon: Icon, action }) => (
          <button
            key={label}
            onClick={action}
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white px-4 py-3 text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF1E6]">
              <Icon size={17} strokeWidth={1.8} className="text-[#165D39]" />
            </span>
            <span className="text-sm font-bold text-slate-900">{label}</span>
          </button>
        ))}
      </section>

      {/* 6. Din handleliste – samme tall og prisdekning som før */}
      <section className="mt-6">
        <h2 className="text-base font-bold text-slate-900">Din handleliste</h2>
        {listSummary == null ? (
          <p className="mt-3 py-4 text-center text-xs text-slate-400" role="status">
            Henter handlelisten …
          </p>
        ) : (
          <HomeListCard summary={listSummary} />
        )}
      </section>

      {/* 7. Ukens tilbud – butikkvalg hentes fra allerede hentede data */}
      <section id="ukens-tilbud" className="mt-8 scroll-mt-4">
        <h2 className="text-base font-bold text-slate-900">Ukens tilbud</h2>
        <p className="mt-1 text-[11px] text-slate-500">
          Gjeldende tilbud fra verifiserte lokale butikker.
        </p>

        {offers && offers.stores.length > 0 && (
          <div
            role="group"
            aria-label="Filtrer tilbud på butikk"
            className="mt-3 flex gap-2 overflow-x-auto pb-1"
          >
            <button
              type="button"
              onClick={() => chooseStore(null)}
              aria-pressed={!offers.selectedStoreId}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${
                offers.selectedStoreId
                  ? "border-[#E5E0D5] bg-white text-slate-700"
                  : "border-[#165D39] bg-[#EBF1E6] text-[#165D39]"
              }`}
            >
              Alle butikker
            </button>
            {offers.stores.map((store) => (
              <button
                key={store.id}
                type="button"
                onClick={() => chooseStore(store.id)}
                aria-pressed={offers.selectedStoreId === store.id}
                className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${
                  offers.selectedStoreId === store.id
                    ? "border-[#165D39] bg-[#EBF1E6] text-[#165D39]"
                    : "border-[#E5E0D5] bg-white text-slate-700"
                }`}
              >
                {store.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 space-y-3">
          {offers == null && (
            <p className="py-4 text-center text-xs text-slate-400" role="status">
              Henter tilbud …
            </p>
          )}

          {offers && offers.items.length > 0 && (
            <>
              {offers.items.map(({ obs, view, product }) => (
                <OfferRow
                  key={obs.id}
                  view={view}
                  product={product}
                  onClick={() =>
                    product ? navigate(`/produkt/${product.id}`) : navigate("/sok")
                  }
                />
              ))}
              <p className="text-[11px] leading-relaxed text-slate-500">
                {offers.expanded
                  ? `Viser alle ${offers.shown} gyldige tilbud${offers.selectedStoreId ? " i denne butikken" : ""}.`
                  : offers.selectedStoreId
                    ? `Viser ${offers.shown} av ${offers.total} gjeldende tilbud i denne butikken.`
                    : `Viser ${offers.shown} av ${offers.total} gyldige tilbud – inntil ${offers.max} til sammen.`}
              </p>
              {offers.hasMore && (
                <button
                  type="button"
                  onClick={() => setShowAllOffers(true)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E0D5] bg-white px-4 text-sm font-bold text-[#165D39] transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
                >
                  Vis alle {offers.total} gyldige tilbud
                </button>
              )}
              {offers.expanded && offers.total > offers.max && (
                <button
                  type="button"
                  onClick={() => setShowAllOffers(false)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E0D5] bg-white px-4 text-sm font-bold text-[#165D39] transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
                >
                  Vis færre
                </button>
              )}
              <p className="text-[10px] leading-relaxed text-slate-500">
                Beløp i SEK med omtrentlig NOK-verdi. Medlemspriser og flerkjøp
                vises med vilkårene sine. Svenske kjedepriser uten verifisert
                sted vises ikke her, kun i Matvarer.
              </p>
            </>
          )}

          {offers && offers.items.length === 0 && (
            <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
              <p className="text-sm leading-relaxed text-slate-600">
                {offers.selectedStoreId
                  ? `Ingen gjeldende tilbud registrert hos ${offers.selectedStoreLabel} akkurat nå.`
                  : "Ingen gjeldende tilbud fra verifiserte lokale butikker akkurat nå. Vanlige priser, inkludert kjedereferanser, finner du i Matvarene."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {offers.selectedStoreId && (
                  <button
                    type="button"
                    onClick={() => chooseStore(null)}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-[#165D39] px-4 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
                  >
                    Vis alle butikker
                  </button>
                )}
                <Link
                  to="/sok"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E5E0D5] px-4 text-sm font-bold text-[#165D39]"
                >
                  Gå til Matvarer <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      <p className="mt-5 pb-2 text-[10px] leading-relaxed text-slate-400">
        {rateStatusLine(rate)} Prisene gjelder oppgitt butikk eller nettbutikk
        og kan variere.
        Tilbudsutvalget dekker ikke hele sortimentet. Besparelser krever en
        godkjent og nylig kontrollert varesammenligning. Produktbilder er hentet
        fra Open Food Facts og Open Products Facts under lisensen CC BY-SA 3.0;
        kreditering står på produktsiden.
      </p>
    </div>
  );
}