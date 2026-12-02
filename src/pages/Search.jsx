import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search as SearchIcon, Loader2, SlidersHorizontal, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { CATEGORIES } from "../../base44/shared/catalogPolicy.js";
import {
  buildCatalogRows,
  mergeCatalogPages,
  storeOptionLabel,
} from "@/lib/catalog";
import { changeFilter } from "@/lib/catalogFilters";
import { pageStillApplies } from "@/lib/uiGuards";
import { rememberCatalogReturn, takeCatalogReturn } from "@/lib/catalogReturn";
import ProductRow from "@/components/ProductRow";
import CategoryIcon from "@/components/CategoryIcon";
import { rateStatusLine } from "@/lib/pricing";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

const PAGE_SIZE = 24;

const COUNTRY_CHOICES = [
  { id: "SE", label: "Sverige", flag: "🇸🇪" },
  { id: "NO", label: "Norge", flag: "🇳🇴" },
];

export default function Search() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const category = params.get("kategori") || "";
  const country = params.get("land") === "NO" ? "NO" : "SE";
  const storeId = params.get("butikk") || "";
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
  // Radene regnes på nytt når fanen blir aktiv igjen, fra de samme sidene som
  // allerede er hentet: en pris eller kurs som har passert aldersgrensen mens
  // fanen lå i bakgrunnen, blir ikke stående som bekreftet. Søkeord, filtre,
  // rulleposisjon og innlastede sider er urørt.
  const rows = useMemo(
    () => (catalog ? buildCatalogRows(catalog) : []),
    [catalog, tick],
  );

  // Byttes landet, nullstilles butikkvalget (se changeFilter).
  const change = (name, value) => {
    setParams(changeFilter(params, name, value), { replace: name === "q" });
  };

  // Hvilket filter svarene som er underveis gjelder for. Et «Vis flere»-svar som
  // kommer etter et filterbytte skal ikke blandes inn i den nye listen.
  const activeKey = useRef(filterKey);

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
      q ? 300 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filterKey, attempt]);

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
    <div className="mx-auto max-w-4xl px-4 pb-2 pt-5 sm:px-6">
      <h1 className="text-xl font-bold tracking-tight text-slate-900">
        {category === "baby" ? "Baby og barn" : "Matvarer"}
      </h1>
      <p className="mt-1 text-sm leading-snug text-slate-600">
        Norske referansepriser og svenske butikkpriser, sammenlignet per kg, liter
        eller stykk.
      </p>

      {category === "baby" && (
        <section aria-label="Babyvarer" className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-3">
          <p className="text-sm font-semibold text-slate-800">Finn varen du allerede bruker</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[{label:"Alle babyvarer",q:""},{label:"Bleier",q:"bleier"},{label:"Buksebleier",q:"buksebleier"},{label:"Våtservietter",q:"våtservietter"},{label:"Barnemat",q:"barnemat"}].map(item=><button key={item.label} type="button" aria-pressed={q===item.q} onClick={()=>change("q",item.q)} className="min-h-[44px] rounded-full border border-[#E5E0D5] px-3 text-sm font-medium text-[#165D39]">{item.label}</button>)}
          </div>
          <p className="mt-2 text-xs text-slate-600">Sjekk bleietype, størrelse og antall i pakken. Sammenlign pris per bleie eller serviett når antallet er dokumentert. Søk etter nøyaktig produktnavn ved behov.</p>
        </section>
      )}
      {/* Søk */}
      <div role="search" className="mt-4">
        <div className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#E5E0D5] bg-white px-4 py-2.5 shadow-sm focus-within:border-[#165D39]">
          <SearchIcon size={20} className="shrink-0 text-[#165D39]" />
          <input
            aria-label="Søk etter matvarer"
            value={q}
            onChange={(e) => change("q", e.target.value)}
            placeholder="Søk etter vare, merke eller strekkode"
            className="min-w-0 w-full rounded-lg bg-transparent py-1.5 text-base text-slate-900 outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-[#165D39]/40"
          />
          {q && (
            <button type="button" aria-label="Tøm søk" onClick={() => change("q", "")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 focus-visible:ring-2 focus-visible:ring-[#165D39]">
              <X size={18} aria-hidden="true" />
            </button>
          )}
          {loading && (
            <Loader2
              size={18}
              className="shrink-0 animate-spin text-[#165D39]"
            />
          )}
        </div>
      </div>

      {/* Land */}
      <div className="mt-3 flex gap-2" role="group" aria-label="Land">
        {COUNTRY_CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => change("land", c.id)}
            aria-pressed={country === c.id}
            className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${
              country === c.id
                ? "bg-[#165D39] text-white"
                : "border border-[#E5E0D5] bg-white text-slate-700"
            }`}
          >
            <span aria-hidden="true">{c.flag}</span>
            {c.label}
          </button>
        ))}
      </div>

      {/* Kategorier */}
      <div
        className="mt-3 flex gap-2 overflow-x-auto pb-1"
        aria-label="Varekategorier"
      >
        {[{ id: "", name: "Alle varer" }, ...CATEGORIES].map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={category === c.id}
            onClick={() => change("kategori", c.id)}
            className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 ${
              category === c.id
                ? "bg-[#E4EDC8] text-[#17482E]"
                : "border border-[#E5E0D5] bg-white text-slate-700"
            }`}
          >
            {c.id && (
              <CategoryIcon
                category={c.id}
                size={16}
                className="text-[#165D39]"
              />
            )}
            {c.name}
          </button>
        ))}
      </div>

      {/* Butikk */}
      <label className="mt-3 flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#E5E0D5] bg-white px-3.5">
        <SlidersHorizontal size={18} className="shrink-0 text-[#165D39]" />
        <span className="sr-only">Velg butikk</span>
        <select
          value={storeId}
          onChange={(e) => change("butikk", e.target.value)}
          className="min-h-[44px] min-w-0 w-full rounded-lg bg-transparent py-2 text-sm text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
        >
          <option value="">Alle tilgjengelige butikker</option>
          {(catalog?.stores || []).map((store) => (
            <option key={store.id} value={store.id}>
              {storeOptionLabel(store)}
            </option>
          ))}
        </select>
      </label>

      {error && (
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
      {!loading && !error && (
        <p className="mt-3 text-sm text-slate-600">
          {catalog?.total || 0} varer med gjeldende pris i utvalget
          {catalog?.truncated ? " · Utvalget er begrenset" : ""}
        </p>
      )}
      <div className="mt-3 space-y-3">
        {rows.map((vm) => (
          <ProductRow
            key={vm.product.id}
            vm={vm}
            onClick={() => openProduct(vm.product.id)}
          />
        ))}
      </div>
      {loading && !rows.length && (
        <p className="py-8 text-center text-sm text-slate-400" role="status">
          Henter vareoversikten …
        </p>
      )}
      {!loading && !error && !rows.length && (
        <div className="mt-4 rounded-3xl border border-[#E5E0D5] bg-white p-6 text-center">
          <p className="text-base font-semibold text-slate-900">
            Ingen varer i dette utvalget
          </p>
          <p className="mt-2 text-sm leading-snug text-slate-600">
            Prøv et annet søkeord eller velg en annen kategori eller butikk.
          </p>
          <button
            type="button"
            onClick={() => setParams({ land: country })}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full px-3 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
          >
            Vis alle varer i {country === "SE" ? "Sverige" : "Norge"}
          </button>
        </div>
      )}
      {catalog?.has_more && !error && (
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