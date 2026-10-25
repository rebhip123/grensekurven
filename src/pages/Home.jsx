import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  ShoppingBasket,
  ArrowRight,
  Milk,
  Coffee,
  Droplets,
  Beef,
  Cookie,
  Carrot,
  Fuel,
  RefreshCw,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { fmtDate } from "@/lib/pricing";
import { buildCatalogRows } from "@/lib/catalog";
import ProductRow from "@/components/ProductRow";

const CATEGORIES = [
  { id: "meat", name: "Kjøtt og bacon", icon: Beef },
  { id: "dairy", name: "Ost og meieri", icon: Milk },
  { id: "drinks", name: "Brus og drikke", icon: Droplets },
  { id: "coffee", name: "Kaffe og te", icon: Coffee },
  { id: "sweets", name: "Godteri", icon: Cookie },
  { id: "produce", name: "Frukt og grønt", icon: Carrot },
];

export default function Home() {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setError(false);
    base44.functions
      .invoke("searchProducts", { country: "SE", limit: 8 })
      .then((res) => {
        if (!cancelled) setCatalog(res.data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  const rows = catalog ? buildCatalogRows(catalog) : [];
  const rate = catalog?.rate;
  return (
    <div className="px-4 pt-6">
      <header className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#165D39]">
          <ShoppingBasket size={23} strokeWidth={1.7} className="text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Grensekurven
          </h1>
          <p className="text-[11px] text-slate-500">
            Din oversikt før grensehandelen
          </p>
        </div>
        <span className="ml-auto rounded-full bg-[#EBF1E6] px-3 py-1.5 text-[10px] font-semibold text-[#165D39]">
          Norge ↔ Sverige
        </span>
      </header>
      <section className="relative mt-6 overflow-hidden rounded-[28px] bg-[#165D39] p-6 text-white">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C9DFC0]">
          Litt mer oversikt. En smartere handletur.
        </span>
        <h2 className="mt-3 max-w-[310px] text-3xl font-bold leading-tight tracking-tight">
          Sjekk svenske priser før du drar.
        </h2>
        <p className="mt-3 max-w-sm text-xs leading-relaxed text-white/75">
          Finn matvarer og tilbud, se prisene i norske kroner og bygg
          handlelisten din.
        </p>
        <Link
          to="/sok"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#E4EDC8] px-5 py-3 text-xs font-bold text-[#17482E]"
        >
          Se matvarer <ArrowRight size={15} />
        </Link>
      </section>
      <button
        onClick={() => navigate("/sok")}
        className="mt-4 flex w-full items-center gap-3 rounded-full border border-[#E5E0D5] bg-white px-5 py-4 text-left shadow-sm"
      >
        <Search size={19} className="text-[#165D39]" />
        <span className="text-sm text-slate-400">
          Søk etter kaffe, ost, brus …
        </span>
      </button>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E5E0D5] bg-white px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-slate-900">
            🇸🇪 Svenske kroner → norske kroner
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {rate
              ? `Norges Bank · ${fmtDate(rate.rate_date)} · kortkurs kan avvike`
              : "NOK-beløp vises når valutakurs er tilgjengelig"}
          </p>
        </div>
        {rate && (
          <p className="shrink-0 text-sm font-bold text-[#165D39]">
            1 SEK ≈{" "}
            {(rate.rate / 100).toLocaleString("nb-NO", {
              maximumFractionDigits: 3,
            })}{" "}
            NOK
          </p>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link
          to="/drivstoff"
          className="rounded-2xl border border-[#E5E0D5] bg-white p-4"
        >
          <Fuel size={20} className="text-[#165D39]" />
          <p className="mt-2 text-sm font-bold">Bensin og diesel</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Se registrerte priser i begge land
          </p>
        </Link>
        <Link to="/handleliste" className="rounded-2xl bg-[#EAF0DC] p-4">
          <ShoppingBasket size={20} className="text-[#165D39]" />
          <p className="mt-2 text-sm font-bold text-[#17482E]">
            Din handleliste
          </p>
          <p className="mt-1 text-[11px] text-[#45614C]">
            Samle varene og få et prisoverslag
          </p>
        </Link>
      </div>
      <h2 className="mt-7 text-base font-bold text-slate-900">
        Hva skal du handle?
      </h2>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {CATEGORIES.map(({ id, name, icon: Icon }) => (
          <Link
            key={id}
            to={`/sok?kategori=${id}`}
            className="flex flex-col items-center gap-2 rounded-2xl border border-[#E5E0D5] bg-white py-4 text-center hover:border-[#ACC9B8]"
          >
            <Icon size={22} strokeWidth={1.5} className="text-[#165D39]" />
            <span className="text-[10px] font-semibold text-slate-700">
              {name}
            </span>
          </Link>
        ))}
      </div>
      <div className="mt-7 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">
          Svenske varer og tilbud
        </h2>
        <Link to="/sok" className="text-xs font-semibold text-[#165D39]">
          Se alle →
        </Link>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        Svenske priser vises også når norsk sammenligning mangler.
      </p>
      <div className="mt-3 space-y-3">
        {!catalog && !error && (
          <p className="py-6 text-center text-xs text-slate-400" role="status">
            Laster matvarer …
          </p>
        )}
        {error && (
          <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5 text-center">
            <p className="text-sm text-slate-700">
              Kunne ikke hente vareoversikten.
            </p>
            <button
              onClick={() => setAttempt((v) => v + 1)}
              className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-[#165D39]"
            >
              <RefreshCw size={14} />
              Prøv igjen
            </button>
          </div>
        )}
        {catalog && !rows.length && (
          <p className="rounded-2xl border border-[#E5E0D5] bg-white p-5 text-sm text-slate-600">
            Ingen gjeldende svenske priser å vise akkurat nå. Du kan fortsatt
            planlegge handlelisten og se drivstoffoversikten.
          </p>
        )}
        {rows.map((vm) => (
          <ProductRow
            key={vm.product.id}
            vm={vm}
            onClick={() => navigate(`/produkt/${vm.product.id}`)}
          />
        ))}
      </div>
      <p className="mt-5 pb-2 text-[10px] leading-relaxed text-slate-400">
        Prisene gjelder oppgitt butikk eller nettbutikk og kan variere.
        Tilbudsutvalget dekker ikke hele sortimentet. Besparelser krever en
        godkjent varesammenligning. Prisdata från primat.nu.
      </p>
    </div>
  );
}
