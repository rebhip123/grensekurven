import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, ArrowRight, Tag, PiggyBank, ShoppingBasket, ShoppingCart, Fuel } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { guestEntities, GUEST_USER } from "@/lib/guestList";
import { rateStatusLine } from "@/lib/pricing";
import { readStoreParam, selectOffers } from "@/lib/offersView";
import { loadHomeOffers } from "@/lib/homeOffersData";
import { loadListSummary, summarizeList } from "@/lib/homeListSummary";
import OfferRow from "@/components/OfferRow";
import HomeComparisons from "@/components/home/HomeComparisons";
import HomeListCard from "@/components/home/HomeListCard";
import { Image } from "@/components/ui/image";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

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
        const data = await loadHomeOffers(base44.entities);
        if (cancelled) return;
        setRate(data.rate);
        setOfferData({
          observations: data.observations,
          productsById: data.productsById,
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

      {/* Din handleliste – tidlig på forsiden, samme beregning som før */}
      <section className="mt-2">
        <h2 className="sr-only">Din handleliste</h2>
        {listSummary == null ? (
          <p className="mt-3 py-4 text-center text-xs text-slate-400" role="status">
            Henter handlelisten …
          </p>
        ) : (
          <HomeListCard summary={listSummary} />
        )}
      </section>

      <nav aria-label="Hurtigvalg" data-testid="home-quick-links" className="mt-2 grid grid-cols-4 gap-1.5">
        {[
          {to:"/sok", title:"Matvarer", Icon:ShoppingBasket},
          {to:"/tilbud", title:"Tilbud", label:"Tilbud og kundeaviser", Icon:Tag},
          {to:"/handleliste", title:"Handleliste", Icon:ShoppingCart},
          {to:"/drivstoff", title:"Drivstoff", Icon:Fuel},
        ].map(({to,title,label,Icon}) => <Link key={to} to={to} aria-label={label || title}
          className="flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-[#E5E0D5] bg-white p-1 text-center text-[11px] font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
          <Icon size={21} className="text-slate-600" aria-hidden="true"/>{title}
        </Link>)}
      </nav>

      <HomeComparisons onListChange={refreshListSummary}>

      {/* Ukens tilbud – etter hovedsammenligningene */}
      <section id="ukens-tilbud" tabIndex={-1} aria-label="Ukens tilbud" className="mt-2 scroll-mt-4 focus:outline-none">
        <h2 className="text-base font-bold text-slate-900">Ukens tilbud</h2>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <p className="text-xs text-slate-600">Registrerte lokale tilbud</p>
          
        </div>

        {offers && offers.stores.length > 0 && (
          <label className="mt-1 flex min-w-0 items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-2">
            <span className="text-xs font-semibold text-slate-600">Butikk</span>
            <select aria-label="Filtrer tilbud på butikk" value={offers.selectedStoreId || ""}
              onChange={event => chooseStore(event.target.value || null)}
              className="min-h-[44px] min-w-0 flex-1 bg-transparent text-sm font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">
              <option value="">Alle butikker</option>
              {offers.stores.map(store => <option key={store.id} value={store.id}>{store.label}</option>)}
            </select>
          </label>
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
              <div className="space-y-1.5">
              {(showAllOffers ? offers.items : offers.items.slice(0, 3)).map(({ obs, view, product }) => (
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
                    ? `Viser ${Math.min(3, offers.shown)} av ${offers.total} gjeldende tilbud i denne butikken.`
                    : `Viser ${Math.min(3, offers.shown)} av ${offers.total} gyldige tilbud.`}
              </p>
              {(offers.hasMore || (!showAllOffers && offers.items.length > 3)) && (
                <button
                  type="button"
                  onClick={() => setShowAllOffers(true)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E0D5] bg-white px-4 text-sm font-bold text-[#165D39] transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
                >
                  Se alle {offers.total} tilbud
                </button>
              )}
              {offers.expanded && offers.total > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllOffers(false)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E0D5] bg-white px-4 text-sm font-bold text-[#165D39] transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
                >
                  Vis færre
                </button>
              )}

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
      <Link to="/sammenligninger?visning=grupper" className="mt-2 flex min-h-[44px] items-center justify-between rounded-xl border border-[#E5E0D5] bg-white px-3 text-sm font-semibold text-slate-700">Varegrupper <ArrowRight size={14}/></Link>
      <details className="mt-2 rounded-xl border border-[#E5E0D5] bg-white px-3">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-slate-600">Om prisene</summary>
        <p className="pb-2 text-xs leading-relaxed text-slate-600">
        {rateStatusLine(rate)} Prisene gjelder oppgitt butikk eller nettbutikk
        og kan variere.
        Tilbudsutvalget dekker ikke hele sortimentet. Besparelser krever en
        godkjent og nylig kontrollert varesammenligning. Produktbilder er hentet
        fra Open Food Facts og Open Products Facts under lisensen CC BY-SA 3.0;
        kreditering står på produktsiden. Norsk pris er en referansepris, ikke nødvendigvis den laveste i Norge. Svenske nettpriser og kjedereferanser kan avvike fra lokale butikkpriser. Mest å spare prioriterer dokumenterte hele pakker med lik totalmengde. Eventuell tilleggspant er ikke med i sparebeløpet. Utløpte og utdaterte priser gir ingen bekreftet besparelse. Medlems- og flerkjøpsvilkår gjelder som oppgitt.
        </p>
      </details>
    </div>
  );
}