import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, ArrowRight, Tag, PiggyBank } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { guestEntities, GUEST_USER } from "@/lib/guestList";
import { rateStatusLine } from "@/lib/pricing";
import { readStoreParam, selectOffers } from "@/lib/offersView";
import { loadListSummary, summarizeList } from "@/lib/homeListSummary";
import OfferRow from "@/components/OfferRow";
import HomeComparisons from "@/components/home/HomeComparisons";
import HomeListCard from "@/components/home/HomeListCard";
import CategoryIcon from "@/components/CategoryIcon";
import { Image } from "@/components/ui/image";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import { CATEGORY_LINKS } from "@/lib/categoryLinks";

// Den kontrollerte, frilagte grisen – samme motiv, lue og kr-mynt som originalen.
const PIG_URL =
  "https://media.base44.com/images/public/6adcbd4790fd01b211662fbc/65a0e71fe_Rosasparegrismedmyntogstrikkelue.png";

export default function Home() {
  const { user, isAuthenticated, authChecked, authError } = useAuth();
  const userId = isAuthenticated ? user?.id : GUEST_USER;
  const sessionReady = authChecked && !authError && Boolean(userId);
  // A changed account gets a new view, with no previous account summary.
  return <HomeBody key={isAuthenticated ? "account:" + userId : "guest"} userId={userId} guest={!isAuthenticated} sessionReady={sessionReady} />;
}

function HomeBody({userId, guest, sessionReady}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [logoFailed, setLogoFailed] = useState(false);
  const [rate, setRate] = useState(null);
  const [offerData, setOfferData] = useState(null);
  const [offerError, setOfferError] = useState(false);
  const [offerRetry, setOfferRetry] = useState(0);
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
    setOfferError(false);
    setOfferData(null);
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
        if (!cancelled) setOfferError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [offerRetry]);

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
      if (!sessionReady) throw Error("Uavklart økt");
      const { summary, raw } = await loadListSummary(
        guest ? guestEntities(base44.entities) : base44.entities,
        userId,
      );
      if (!current()) return;
      listRaw.current = raw;
      setListSummary(summary);
    } catch {
      if (current()) {
        listRaw.current = null;
        setListSummary({ count: null });
      }
    }
  }, [guest, userId, sessionReady]);

  useEffect(() => {
    refreshListSummary();
    return () => { summaryRun.current += 1; };
  }, [refreshListSummary]);

  // Blir fanen aktiv igjen, vurderes de samme råvarene på nytt. Har en pris
  // eller kurs passert aldersgrensen mens fanen lå i bakgrunnen, forsvinner
  // besparelsen i stedet for å stå igjen som bekreftet.
  useEffect(() => {
    if (!tabTick || !listRaw.current) return;
    setListSummary(summarizeList(listRaw.current));
  }, [tabTick]);

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(
      query.trim() ? `/sok?q=${encodeURIComponent(query.trim())}` : "/sok",
    );
  };

  return (
    <div className="px-2 pt-2 sm:px-4">
      {/* 1. Kompakt topp: grisen frittstående på krembakgrunnen */}
      <header className="flex items-center gap-3">
        {logoFailed ? (
          <span data-testid="home-logo-fallback" aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF1E6] text-[#165D39]">
            <PiggyBank size={27} strokeWidth={1.7} />
          </span>
        ) : (
          <Image
            src={PIG_URL}
            alt=""
            className="h-10 w-10 shrink-0"
            fittingType="fit"
            onError={() => setLogoFailed(true)}
          />
        )}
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
      <form onSubmit={submitSearch} role="search" className="mt-2">
        <div className="flex items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-2.5 py-1 shadow-sm focus-within:border-[#165D39]">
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

      {/* Direct category links use the existing catalogue filter contract. */}
      <section aria-label="Varekategorier" className="mt-2" data-testid="home-category-shortcuts">
        <div className="grid grid-cols-4 gap-1.5">
          {["meat", "drinks", "dairy", "coffee"].map(id => (
            <Link key={id} to={`/sok?kategori=${id}`}
              className="flex min-h-[64px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-[#E5E0D5] bg-white p-1 text-center text-xs font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
              <CategoryIcon category={id} size={22} className="text-[#165D39]" />
              {{ meat: "Kjøtt", drinks: "Drikke", dairy: "Ost", coffee: "Kaffe" }[id]}
            </Link>
          ))}
        </div>
        <details className="mt-1">
          <summary className="flex min-h-[44px] cursor-pointer items-center justify-center text-sm font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
            Flere kategorier
          </summary>
          <div className="grid grid-cols-2 gap-2 pb-2">
            {CATEGORY_LINKS.filter(category => !["meat", "drinks", "dairy", "coffee"].includes(category.id)).map(category => (
              <Link key={category.id} to={`/sok?kategori=${category.id}`}
                className="flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-xl border border-[#E5E0D5] bg-white px-2 py-1.5 text-sm font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
                <CategoryIcon category={category.id} size={16} className="shrink-0 text-[#165D39]" />
                {category.name}
              </Link>
            ))}
          </div>
        </details>
      </section>
      <Link to="/tilbud" className="mt-1 flex min-h-[64px] items-center gap-3 rounded-xl bg-[#165D39] px-3 py-2 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2">
        <Tag size={24} className="shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold">Tilbud og kundeaviser</span>
          <span className="block text-xs text-white/90">Se grensebutikkenes egne tilbud</span>
        </span>
        <ArrowRight size={18} className="shrink-0" aria-hidden="true" />
      </Link>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link to="/sammenligninger?visning=grupper" className="flex min-h-[44px] min-w-0 items-center justify-between gap-1 rounded-xl border border-[#E5E0D5] bg-white px-2 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
          Varegrupper <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
        </Link>
        <button type="button" onClick={() => {
          const section = document.getElementById("ukens-tilbud");
          section?.focus({ preventScroll: true });
          section?.scrollIntoView({ block: "start" });
        }} className="flex min-h-[44px] min-w-0 items-center justify-between gap-1 rounded-xl border border-[#E5E0D5] bg-white px-2 text-left text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
          Ukens tilbud <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
        </button>
      </div>
      <HomeComparisons onListChange={refreshListSummary}>
      {/* Ukens tilbud – fortsatt tilgjengelig rett etter sammenligningene */}
      <section id="ukens-tilbud" tabIndex={-1} aria-label="Ukens tilbud" className="mt-4 scroll-mt-4 focus:outline-none">
        <h2 className="text-base font-bold text-slate-900">Ukens tilbud</h2>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <p className="text-xs text-slate-600">Registrerte lokale tilbud</p>
          <Link to="/tilbud" className="inline-flex min-h-[44px] items-center gap-1 text-sm font-bold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Kundeaviser <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>

        {offers && offers.stores.length > 0 && (
          <div
            role="group"
            aria-label="Filtrer tilbud på butikk"
            className="mt-2 grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              onClick={() => chooseStore(null)}
              aria-pressed={!offers.selectedStoreId}
              className={`col-span-2 min-h-[44px] rounded-xl border px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${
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
                className={`min-h-[56px] min-w-0 break-words rounded-xl border px-2 py-2 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${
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

        <div className="mt-2 space-y-2">
          {offers == null && !offerError && (
            <p className="py-4 text-center text-xs text-slate-400" role="status">
              Henter tilbud …
            </p>
          )}

          {offerError && (
            <div className="rounded-xl border border-[#E5E0D5] bg-white p-3" role="status">
              <p className="text-sm text-slate-600">Kunne ikke hente tilbud akkurat nå.</p>
              <button type="button" onClick={() => setOfferRetry(n => n + 1)} className="mt-1 min-h-[44px] rounded-lg bg-[#EBF1E6] px-3 text-sm font-bold text-[#165D39]">Prøv igjen</button>
            </div>
          )}
          {offers && offers.items.length > 0 && (
            <>
              <div className="grid grid-cols-1 min-[340px]:grid-cols-2 items-stretch gap-2">
              {(showAllOffers ? offers.items : offers.items.slice(0, 2)).map(({ obs, view, product }) => (
                <OfferRow
                  key={obs.id}
                  view={view}
                  product={product}
                  obs={obs}
                  onAdded={refreshListSummary}
                  onClick={() =>
                    product ? navigate(`/produkt/${product.id}`) : navigate("/sok")
                  }
                />
              ))}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                {offers.expanded
                  ? `Viser alle ${offers.shown} gyldige tilbud${offers.selectedStoreId ? " i denne butikken" : ""}.`
                  : offers.selectedStoreId
                    ? `Viser ${Math.min(2, offers.shown)} av ${offers.total} gjeldende tilbud i denne butikken.`
                    : `Viser ${Math.min(2, offers.shown)} av ${offers.total} gyldige tilbud.`}
              </p>
              {(offers.hasMore || (!showAllOffers && offers.items.length > 2)) && (
                <button
                  type="button"
                  onClick={() => setShowAllOffers(true)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E0D5] bg-white px-4 text-sm font-bold text-[#165D39] transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
                >
                  Se alle {offers.total} tilbud
                </button>
              )}
              {offers.expanded && offers.total > 2 && (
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

      </HomeComparisons>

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