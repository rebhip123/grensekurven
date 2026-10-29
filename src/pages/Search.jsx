import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search as SearchIcon, Loader2, SlidersHorizontal } from "lucide-react";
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
import { rateStatusLine } from "@/lib/pricing";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

const PAGE_SIZE = 24;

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
    <div className="px-4 pt-6">
      <h1 className="text-lg font-bold tracking-tight text-slate-900">
        Matvarer
      </h1>
      <div className="mt-3 flex items-center gap-3 rounded-full border border-[#E5E0D5] bg-white px-4 py-3 shadow-sm">
        <SearchIcon size={20} className="shrink-0 text-[#165D39]" />
        <input
          aria-label="Søk etter matvarer"
          value={q}
          onChange={(e) => change("q", e.target.value)}
          placeholder="Søk etter vare, merke eller strekkode …"
          className="min-w-0 w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
        />
        {loading && (
          <Loader2 size={17} className="shrink-0 animate-spin text-[#165D39]" />
        )}
      </div>
      <div className="mt-3 flex gap-2">
        {[
          { id: "SE", label: "🇸🇪 Sverige" },
          { id: "NO", label: "🇳🇴 Norge" },
        ].map((c) => (
          <button
            key={c.id}
            onClick={() => change("land", c.id)}
            aria-pressed={country === c.id}
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${country === c.id ? "bg-[#165D39] text-white" : "border border-[#E5E0D5] bg-white text-slate-600"}`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div
        className="mt-2 flex gap-2 overflow-x-auto pb-1"
        aria-label="Varekategorier"
      >
        {[{ id: "", name: "Alle varer" }, ...CATEGORIES].map((c) => (
          <button
            key={c.id}
            aria-pressed={category === c.id}
            onClick={() => change("kategori", c.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium ${category === c.id ? "bg-[#E4EDC8] text-[#17482E]" : "border border-[#E5E0D5] bg-white text-slate-500"}`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <label className="mt-2 flex items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-3 py-2">
        <SlidersHorizontal size={15} className="shrink-0 text-slate-400" />
        <span className="sr-only">Velg butikk</span>
        <select
          value={storeId}
          onChange={(e) => change("butikk", e.target.value)}
          className="min-w-0 w-full bg-transparent text-xs text-slate-600 outline-none"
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
          className="mt-4 rounded-2xl bg-amber-50 p-4 text-xs text-amber-900"
          role="alert"
        >
          Kunne ikke hente varer.{" "}
          <button
            className="font-bold underline"
            onClick={() => setAttempt((v) => v + 1)}
          >
            Prøv igjen
          </button>
        </div>
      )}
      {!loading && !error && (
        <p className="mt-3 text-[11px] text-slate-500">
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
        <p className="py-8 text-center text-xs text-slate-400" role="status">
          Henter vareoversikten …
        </p>
      )}
      {!loading && !error && !rows.length && (
        <div className="mt-4 rounded-2xl border border-[#E5E0D5] bg-white p-6 text-center">
          <p className="text-sm font-semibold">Ingen varer i dette utvalget</p>
          <p className="mt-2 text-xs text-slate-500">
            Prøv et annet søkeord eller velg en annen kategori eller butikk.
          </p>
          <button
            onClick={() => setParams({ land: country })}
            className="mt-4 text-xs font-bold text-[#165D39]"
          >
            Vis alle varer i {country === "SE" ? "Sverige" : "Norge"}
          </button>
        </div>
      )}
      {catalog?.has_more && !error && (
        <button
          disabled={loading}
          onClick={showMore}
          className="mt-5 w-full rounded-full border border-[#165D39] px-4 py-3 text-xs font-bold text-[#165D39] disabled:opacity-50"
        >
          {loading ? "Laster …" : "Vis flere varer"}
        </button>
      )}
      <p className="mt-5 text-[10px] leading-relaxed text-slate-400">
        {rateStatusLine(catalog?.rate)} Nettpriser og butikktilbud er merket.
        App-/medlemspriser og flerkjøp har egne vilkår. Utgåtte tilbud brukes
        ikke. Prisdata från primat.nu.
      </p>
    </div>
  );
}