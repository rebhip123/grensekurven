import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search as SearchIcon, Loader2, SlidersHorizontal } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { CATEGORIES } from "../../base44/shared/catalogPolicy.js";
import { buildCatalogRows } from "@/lib/catalog";
import ProductRow from "@/components/ProductRow";

export default function Search() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const category = params.get("kategori") || "";
  const country = params.get("land") === "NO" ? "NO" : "SE";
  const storeId = params.get("butikk") || "";
  const offset = Math.max(0, Number(params.get("fra")) || 0);
  const [rows, setRows] = useState([]);
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const change = (key, value) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    if (key !== "fra") next.delete("fra");
    if (key === "land") next.delete("butikk");
    setParams(next, { replace: key === "q" });
  };
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    if (!offset) setRows([]);
    const timer = setTimeout(
      async () => {
        try {
          const res = await base44.functions.invoke("searchProducts", {
            q,
            country,
            category,
            store_id: storeId,
            offset,
            limit: 24,
          });
          if (cancelled) return;
          setCatalog(res.data);
          setRows((previous) =>
            offset
              ? [
                  ...new Map(
                    [...previous, ...buildCatalogRows(res.data)].map((vm) => [
                      vm.product.id,
                      vm,
                    ]),
                  ).values(),
                ]
              : buildCatalogRows(res.data),
          );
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
  }, [q, country, category, storeId, offset, attempt]);
  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        Matvarer
      </h1>
      <p className="mt-1 text-xs text-slate-500">
        Bla i varer, eller søk på norsk eller svensk.
      </p>
      <div className="mt-4 flex items-center gap-3 rounded-full border border-[#E5E0D5] bg-white px-5 py-4 shadow-sm">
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
      <div className="mt-4 flex gap-2">
        {[
          { id: "SE", label: "🇸🇪 Sverige" },
          { id: "NO", label: "🇳🇴 Norge" },
        ].map((c) => (
          <button
            key={c.id}
            onClick={() => change("land", c.id)}
            aria-pressed={country === c.id}
            className={`rounded-full px-4 py-2 text-xs font-semibold ${country === c.id ? "bg-[#165D39] text-white" : "border border-[#E5E0D5] bg-white text-slate-600"}`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div
        className="mt-3 flex gap-2 overflow-x-auto pb-1"
        aria-label="Varekategorier"
      >
        {[{ id: "", name: "Alle varer" }, ...CATEGORIES].map((c) => (
          <button
            key={c.id}
            aria-pressed={category === c.id}
            onClick={() => change("kategori", c.id)}
            className={`shrink-0 rounded-full px-3 py-2 text-[11px] font-medium ${category === c.id ? "bg-[#E4EDC8] text-[#17482E]" : "border border-[#E5E0D5] bg-white text-slate-500"}`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-3 py-2.5">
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
              {store.name}
              {store.location_verified ? "" : " · svensk kjedepris, sted ikke verifisert"}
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
        <p className="mt-4 text-[11px] text-slate-500">
          {catalog?.total || 0} varer med gjeldende pris i utvalget
          {catalog?.truncated ? " · Utvalget er begrenset" : ""}
        </p>
      )}
      <div className="mt-3 space-y-3">
        {rows.map((vm) => (
          <ProductRow
            key={vm.product.id}
            vm={vm}
            onClick={() => navigate(`/produkt/${vm.product.id}`)}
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
          onClick={() => change("fra", String(offset + 24))}
          className="mt-5 w-full rounded-full border border-[#165D39] px-4 py-3 text-xs font-bold text-[#165D39] disabled:opacity-50"
        >
          {loading ? "Laster …" : "Vis flere varer"}
        </button>
      )}
      <p className="mt-5 text-[10px] leading-relaxed text-slate-400">
        Nettpriser og butikktilbud er merket. App-/medlemspriser og flerkjøp har
        egne vilkår. Utgåtte tilbud brukes ikke. Prisdata från primat.nu.
      </p>
    </div>
  );
}