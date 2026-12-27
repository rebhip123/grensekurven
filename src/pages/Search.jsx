import { colaLabel, colaPack, drinkTitle } from "@/lib/colaPacks";
import { bestVisibleCola, quickAddProduct, visibleDrinkAmounts } from "@/lib/mobileCards";
import AddToListButton from "@/components/home/AddToListButton";
import { fmtDate, formatKr, offerConditions } from "@/lib/pricing";
import ProductThumb from "@/components/ProductThumb";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from "react-router-dom";
import { groupSearchHref } from "@/lib/groceryGroupView";
import { Search as SearchIcon, Loader2, SlidersHorizontal, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { CATEGORIES } from "../../base44/shared/catalogPolicy.js";
import {
  buildCatalogRows,
  mergeCatalogPages,
  storeOptionLabel,
} from "@/lib/catalog";
import { changeFilter } from "@/lib/catalogFilters";
import { cancelSearchQuery, scheduleSearchQuery, shouldRestoreSearchDraft } from "@/lib/searchDraft";
import { pageStillApplies } from "@/lib/uiGuards";
import { rememberCatalogReturn, takeCatalogReturn } from "@/lib/catalogReturn";
import ProductRow from "@/components/ProductRow";
import ReviewedCatalogGroup from "@/components/search/ReviewedCatalogGroup";
import CatalogHeader from "@/components/search/CatalogHeader";
import { catalogGroups } from "@/lib/catalogGroups";
import CategoryIcon from "@/components/CategoryIcon";
import { rateStatusLine } from "@/lib/pricing";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

// Reuse the expansion state only for the same cached search page on Back.
const expanded = new WeakMap();

const PAGE_SIZE = 24;

// Short, scannable labels only; all category IDs and full accessible names stay unchanged.
const CATEGORY_ORDER = ["drinks", "meat", "dairy", "coffee", "sweets", "baby", "pantry", "produce"];
const CATEGORY_SHORT = { drinks:"Drikke", meat:"Kjøtt", dairy:"Ost/meieri", coffee:"Kaffe", sweets:"Godteri/snacks", baby:"Baby/barn" };
const COUNTRY_CHOICES = [
  { id: "SE", label: "Sverige", flag: "🇸🇪" },
  { id: "NO", label: "Norge", flag: "🇳🇴" },
];

export default function Search() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const location = useLocation();
  const navigationType = useNavigationType();
  // Input text is local and synchronous. Router navigation must not control
  // individual keystrokes; only commit the settled query to the URL.
  const [draft, setDraft] = useState(q);
  const draftRef = useRef(q);
  const queryTimer = useRef(null);
  const queryOwner = useId();
  const storeFilterId = useId();
  const categoryRail = useRef(null);
  const [storeFilterOpen, setStoreFilterOpen] = useState(false);
  const latestParams = useRef(params);
  latestParams.current = params;
  const queryPending = draft !== q;

  useEffect(() => {
    // Acknowledging our own URL update must not overwrite newer typing.
    // Browser Back/Forward and external links restore the URL query.
    if (shouldRestoreSearchDraft(navigationType, location.state?.queryOwner, queryOwner)) {
      cancelSearchQuery(queryTimer);
      draftRef.current = q;
      setDraft(q);
    }
  }, [location.key, location.state, navigationType, q, queryOwner]);
  useEffect(() => () => cancelSearchQuery(queryTimer), []);

  const commitQuery = (value) => {
    cancelSearchQuery(queryTimer);
    if ((latestParams.current.get("q") || "") !== value) {
      setParams(changeFilter(latestParams.current, "q", value), { replace: true, state: { queryOwner } });
    }
  };
  const typeQuery = (value) => {
    draftRef.current = value;
    setDraft(value);
    scheduleSearchQuery(queryTimer, value, commitQuery);
  };
  const category = params.get("kategori") || "";
  const country = params.get("land") === "NO" ? "NO" : "SE";
  const storeId = params.get("butikk") || "";
  const fromShoppingList = params.get("fra") === "handleliste";
  const categoryName = CATEGORIES.find(c => c.id === category)?.name;
  // Preserve the one-line rail, but bring the selected category back into view,
  // including reset to Alle, direct links and browser Back. Never scroll the page.
  useEffect(() => {
    const rail = categoryRail.current;
    const active = rail?.querySelector('button[aria-pressed="true"]');
    if (!active) return;
    const box = rail.getBoundingClientRect();
    const selected = active.getBoundingClientRect();
    if (selected.left < box.left) rail.scrollLeft += selected.left - box.left;
    else if (selected.right > box.right) rail.scrollLeft += selected.right - box.right;
  }, [category]);
  // Filtreringen ligger i URL-en, så den overlever både tilbake-navigasjon
  // og deling av lenke.
  const filterKey = JSON.stringify([q, country, category, storeId]);
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Alle innlastede sider («Vis flere») holdes sammen, slik at retur fra en
  // vare viser hele listen – ikke bare første side.
  const tick = useTabActiveTick();
  const catalog = useMemo(() => mergeCatalogPages(pages), [pages]);
  const selectedStore = catalog?.stores?.find(store => store.id === storeId);
  // Radene regnes på nytt når fanen blir aktiv igjen, fra de samme sidene som
  // allerede er hentet: en pris eller kurs som har passert aldersgrensen mens
  // fanen lå i bakgrunnen, blir ikke stående som bekreftet. Søkeord, filtre,
  // rulleposisjon og innlastede sider er urørt.
  const rows = useMemo(
    () => (catalog ? buildCatalogRows(catalog) : []),
    [catalog, tick],
  );

  const groups = useMemo(() => catalogGroups(rows, catalog?.observations, catalog?.rate, country, selectedStore || storeId, new Date(), {products:catalog?.related_products,observations:catalog?.related_observations,matches:catalog?.matches}), [rows, catalog, country, selectedStore, storeId]);

  // Byttes landet, nullstilles butikkvalget (se changeFilter).
  const change = (name, value) => {
    cancelSearchQuery(queryTimer);
    const next = changeFilter(latestParams.current, "q", draftRef.current);
    setParams(changeFilter(next, name, value), { state: { queryOwner } });
  };

  const clearQuery = () => {
    draftRef.current = "";
    setDraft("");
    commitQuery("");
  };
  const resetFilters = () => {
    cancelSearchQuery(queryTimer);
    let next = changeFilter(latestParams.current, "q", draftRef.current);
    next = changeFilter(next, "kategori", "");
    next = changeFilter(next, "butikk", "");
    setParams(next, { state: { queryOwner } });
  };

  // Hvilket filter svarene som er underveis gjelder for. Et «Vis flere»-svar som
  // kommer etter et filterbytte skal ikke blandes inn i den nye listen.
  const activeKey = useRef(filterKey);
  const resultsCurrent = activeKey.current === filterKey && !queryPending;

  useEffect(() => {
    activeKey.current = filterKey;
    const restored = takeCatalogReturn(filterKey);
    if (restored) {
      setPages(restored.pages);
      setError(false);
      setLoading(false);
      const y = restored.scrollY;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => window.scrollTo(0, y)),
      );
      return;
    }
    let cancelled = false;
    setPages([]);
    setLoading(true);
    setError(false);
    const timer = setTimeout(
      async () => {
        try {
          const res = await base44.functions.invoke("searchProducts", {
            q,
            country,
            category,
            store_id: storeId,
            offset: 0,
            limit: PAGE_SIZE,
          });
          if (!cancelled) setPages([res.data]);
        } catch {
          if (!cancelled) setError(true);
        } finally {
          if (!cancelled) setLoading(false);
        }
      },
      0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filterKey, attempt]);

  const outdatedBabySearch = catalog && catalog.catalogue_revision !== "catalogue-v3";
  const loaded = pages.reduce(
    (count, page) => count + (page?.items?.length || 0),
    0,
  );
  const showMore = async () => {
    const key = filterKey;
    setLoading(true);
    setError(false);
    try {
      const res = await base44.functions.invoke("searchProducts", {
        q,
        country,
        category,
        store_id: storeId,
        offset: loaded,
        limit: PAGE_SIZE,
      });
      if (!pageStillApplies(key, activeKey.current)) return;
      setPages((previous) => [...previous, res.data]);
    } catch {
      if (pageStillApplies(key, activeKey.current)) setError(true);
    } finally {
      if (pageStillApplies(key, activeKey.current)) setLoading(false);
    }
  };

  const openProduct = (productId) => {
    rememberCatalogReturn(filterKey, pages, window.scrollY);
    navigate(`/produkt/${productId}`);
  };

  return (
    <div className="px-2 pb-2 pt-2 sm:px-4">
      {fromShoppingList && (
        <Link
          to="/handleliste"
          data-testid="back-to-shopping-list"
          className="mb-1 inline-flex min-h-[44px] items-center gap-1 rounded-xl px-1 text-sm font-bold text-[#165D39] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
        >
          ← Tilbake til handleliste
        </Link>
      )}
      <CatalogHeader title={categoryName || "Matvarer"} />
      <p className="sr-only">Norske referansepriser og svenske butikkpriser, sammenlignet per kg, liter eller stykk.</p>

      {/* Søk */}
      <div role="search" className="mt-2">
        <div className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#E5E0D5] bg-white px-3 py-1 shadow-sm focus-within:border-[#165D39]">
          <SearchIcon size={20} className="shrink-0 text-[#165D39]" />
          <input
            aria-label="Søk etter matvarer"
            value={draft}
            onChange={(e) => typeQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) commitQuery(draftRef.current);
            }}
            placeholder="Søk vare, merke eller strekkode"
            className="min-w-0 w-full rounded-lg bg-transparent py-1.5 text-base text-slate-900 outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-[#165D39]/40"
          />
          {draft && <button type="button" aria-label="Tøm søket" onClick={clearQuery}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"><X size={18} aria-hidden="true" /></button>}
          {(loading || queryPending) && (
            <Loader2
              size={18}
              className="shrink-0 animate-spin text-[#165D39]"
            />
          )}
        </div>
      </div>

      {/* Land, butikk og kategori skal nås uten å åpne en ekstra kategorimeny. */}
      <div className="mt-2 flex min-w-0 items-stretch gap-1.5" data-testid="catalog-country-store">
        <div className="flex min-w-0 flex-1 gap-1 rounded-xl border border-[#E5E0D5] bg-white p-0.5" role="group" aria-label="Land">
          {COUNTRY_CHOICES.map(c => (
            <button key={c.id} type="button" onClick={() => change("land", c.id)}
              aria-pressed={country === c.id}
              className={`flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1 rounded-lg px-1 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] ${country === c.id ? "bg-[#165D39] text-white" : "text-slate-700"}`}>
              <span aria-hidden="true">{c.flag}</span>{c.label}
            </button>
          ))}
        </div>
        <button type="button" aria-expanded={storeFilterOpen} aria-controls={storeFilterId} aria-label="Butikkfilter"
          onClick={() => setStoreFilterOpen(open => !open)}
          className={`flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-xl border px-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] ${storeId || storeFilterOpen ? "border-[#165D39] bg-[#EAF0DC] text-[#165D39]" : "border-[#E5E0D5] bg-white text-slate-700"}`}>
          <SlidersHorizontal size={16} aria-hidden="true" />Butikk{storeId && <span className="h-1.5 w-1.5 rounded-full bg-[#165D39]" aria-hidden="true" />}
        </button>
      </div>
      <div id={storeFilterId} hidden={!storeFilterOpen}>
        <label className="mt-1 flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-3">
          <span className="sr-only">Velg butikk</span>
          <select value={storeId} onChange={e => { change("butikk", e.target.value); setStoreFilterOpen(false); }}
            className="min-h-[44px] min-w-0 w-full rounded-lg bg-transparent py-2 text-sm text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
            <option value="">Alle tilgjengelige butikker</option>
            {(catalog?.stores || []).map(store => (
              <option key={store.id} value={store.id}>{storeOptionLabel(store)}</option>
            ))}
          </select>
        </label>
      </div>

      <div ref={categoryRail} data-testid="catalog-category-rail" role="group" aria-label="Varekategorier"
        className="mt-2 flex min-w-0 gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {[{ id:"", name:"Alle varer" }, ...CATEGORY_ORDER.flatMap(id => CATEGORIES.filter(c => c.id === id)), ...CATEGORIES.filter(c => !CATEGORY_ORDER.includes(c.id))].map(c => (
          <button key={c.id} type="button" aria-label={c.name} aria-pressed={category === c.id}
            onClick={() => change("kategori", c.id)}
            className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#165D39] ${category === c.id ? "border-[#165D39] bg-[#E4EDC8] text-[#17482E]" : "border-[#E5E0D5] bg-white text-slate-700"}`}>
            {c.id && <CategoryIcon category={c.id} size={16} className="text-[#165D39]" />}
            {CATEGORY_SHORT[c.id] || (c.id ? c.name : "Alle")}
          </button>
        ))}
      </div>
      {(category || storeId) && <div className="mt-1 flex items-center justify-between gap-2" data-testid="active-catalog-filters">
        <p className="min-w-0 break-words text-xs text-slate-600">{categoryName || "Alle kategorier"}{storeId ? ` · ${selectedStore ? storeOptionLabel(selectedStore) : "Butikk valgt"}` : ""}</p>
        <button type="button" onClick={resetFilters}
          className="min-h-[44px] shrink-0 rounded-lg px-2 text-sm font-semibold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">Fjern filtre</button>
      </div>}

      <div className="mt-1 flex min-w-0 items-center justify-between gap-2" data-testid="catalog-result-toolbar">
        {resultsCurrent && !loading && !error && !outdatedBabySearch ? (
          <p className="min-w-0 flex-1 break-words text-xs text-slate-600">
            {!catalog?.total ? "Ingen varer"
              : catalog.total === catalog.priced_total
                ? `${catalog.total} ${catalog.total === 1 ? "vare" : "varer"} med brukbar pris`
                : `${catalog.priced_total ?? 0} av ${catalog.total} ${catalog.total === 1 ? "vare" : "varer"} med brukbar pris`}
            {catalog?.truncated ? " · Utvalget er begrenset" : ""}
          </p>
        ) : <span className="flex-1" />}
        <Link to={groupSearchHref(draft)} aria-label="Se varegrupper" className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg bg-[#EBF1E6] px-2 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
          Varegrupper <span aria-hidden="true">›</span>
        </Link>
      </div>

      {resultsCurrent && error && (
        <div
          className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900"
          role="alert"
        >
          Kunne ikke hente varer.{" "}
          <button
            type="button"
            className="rounded font-bold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
            onClick={() => setAttempt((v) => v + 1)}
          >
            Prøv igjen
          </button>
        </div>
      )}
      {resultsCurrent && !loading && !error && outdatedBabySearch && (
        <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Vareoversikten er oppdatert i appen, men serverens varesøk må synkroniseres. Utvalget kan være ufullstendig.</p>
      )}
      <div className="mt-2 space-y-2">
        {resultsCurrent && groups.map(cluster => {
          const {variant,items} = cluster;
          const first = items[0];
          if (cluster.kind === "reviewed") {
            const page=pages[0];
            const key="reviewed:"+cluster.key;
            return <ReviewedCatalogGroup key={filterKey+key} cluster={cluster} onOpen={openProduct}
              open={expanded.get(page)?.has(key)||false}
              onToggle={event=>{
                const active=expanded.get(page)||new Set();
                if(event.currentTarget.open)active.add(key);else active.delete(key);
                expanded.set(page,active);
              }}/>;
          }
          if (items.length === 1) return (
            <ProductRow key={first.product.id} vm={first} onClick={() => openProduct(first.product.id)} />
          );
          const page = pages[0];
          const winner = bestVisibleCola(rows, catalog?.rate, variant, country);
          const quick = winner && !winner.shared ? quickAddProduct(winner.vm) : null;
          const amounts = visibleDrinkAmounts(winner);
          const localPrice = value => formatKr(value).replace(/ kr$/, amounts?.currency === "SEK" ? " SEK" : " kr");
          return (
            <article key={filterKey + variant} className="rounded-xl border bg-white p-2.5">
            <details
              open={expanded.get(page)?.has(variant) || false}
              onToggle={event => {
                const active = expanded.get(page) || new Set();
                if (event.currentTarget.open) active.add(variant);
                else active.delete(variant);
                expanded.set(page, active);
              }}>
              <summary className="min-h-[44px] cursor-pointer text-[#165D39]">
                <span className="inline-flex max-w-full items-center gap-3 align-middle">
                  <ProductThumb product={winner?.shared ? first.product : winner?.product || first.product} size={44} alt="" />
                  <span><strong className="block">{drinkTitle(variant)}</strong>
                    {winner && amounts && <span className="block text-sm text-slate-800">
                      <span className="block font-semibold text-[#165D39]">{winner.compared > 1 ? "Laveste viste literpris" : "Registrert literpris"}</span>
                      <strong>{localPrice(amounts.perLitre)}/l</strong> · {colaLabel(winner)}
                      <span className="block">{localPrice(amounts.pack)} per pakke</span>
                      <span className="block">{winner.vm.sourceLine}</span>
                      {winner.shared && <span className="block">Fellestilbud · Original eller Zero</span>}
                      {winner.obs.valid_until && <span className="block text-amber-800">Til og med {fmtDate(winner.obs.valid_until)}</span>}
                      {offerConditions(winner.obs).length > 0 && <span className="block text-amber-800">{offerConditions(winner.obs).join(" · ")}</span>}
                    </span>}
                    <span className="text-sm">{items.length} treff · Se pakninger</span>
                  </span>
                </span>
              </summary>
              {winner?.shared && <button type="button" className="mt-2 block min-h-[44px] w-full border-t text-left text-sm font-semibold text-[#165D39]" onClick={() => openProduct(winner.product.id)}>Se fellestilbudet · {colaLabel(winner)}</button>}
              {items.map(vm => (
                <button type="button" key={vm.product.id} onClick={() => openProduct(vm.product.id)}
                  className="mt-2 block w-full border-t py-2 text-left text-sm">
                  <span className="flex flex-wrap justify-between gap-1 font-bold">
                    <span>{colaLabel(colaPack(vm.product))}</span>
                    <span>{vm.priceText}{vm.amountSuffix}</span>
                  </span>
                  <span className="block">{vm.sourceLine}</span>
                  {vm.priceTypeLine && <span className="block">{vm.priceTypeLine}</span>}
                  {vm.conditions?.length > 0 && <span className="block">{vm.conditions.join(" · ")}</span>}
                  {vm.priceNotice && <span className="block">{vm.priceNotice}</span>}
                  {vm.unitText && <span className="block text-[#165D39]">{vm.unitText}</span>}
                </button>
              ))}
            </details>
            {quick && <AddToListButton key={quick.id} productId={quick.id} productName={quick.name} compact />}
            </article>
          );
        })}
      </div>
      {(!resultsCurrent || (loading && !rows.length)) && (
        <p className="py-8 text-center text-sm text-slate-400" role="status">
          Henter vareoversikten …
        </p>
      )}
      {resultsCurrent && !loading && !error && !outdatedBabySearch && !rows.length && (
        <div className="mt-4 rounded-3xl border border-[#E5E0D5] bg-white p-6 text-center">
          <p className="text-base font-semibold text-slate-900">
            Ingen varer i dette utvalget
          </p>
          <p className="mt-2 text-sm leading-snug text-slate-600">
            Prøv et annet søkeord eller velg en annen kategori eller butikk.
          </p>
          <button
            type="button"
            onClick={() => {
              cancelSearchQuery(queryTimer);
              draftRef.current = "";
              setDraft("");
              setParams({ land: country }, { state: { queryOwner } });
            }}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full px-3 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
          >
            Vis alle varer i {country === "SE" ? "Sverige" : "Norge"}
          </button>
        </div>
      )}
      {resultsCurrent && catalog?.has_more && !error && (
        <button
          type="button"
          disabled={loading}
          onClick={showMore}
          className="mt-5 min-h-[48px] w-full rounded-full border border-[#165D39] px-4 py-3 text-sm font-bold text-[#165D39] transition-colors hover:bg-[#E4EDC8] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
        >
          {loading ? "Laster …" : "Vis flere varer"}
        </button>
      )}
      <p className="mt-5 text-xs leading-relaxed text-slate-500">
        {rateStatusLine(catalog?.rate)} Nettpriser og butikktilbud er merket.
        App-/medlemspriser og flerkjøp har egne vilkår. Utgåtte tilbud brukes
        ikke. Prisdata från primat.nu.
      </p>
    </div>
  );
}
