import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import {
  Search as SearchIcon,
  ShoppingBasket,
  ArrowRight,
  Milk,
  Coffee,
  Croissant,
  Droplets,
  Beef,
  Cookie,
  Fuel as FuelIcon,
  Info,
} from "lucide-react";
import { priceInfo, comparePair, formatKr, packageText, fmtDate } from "@/lib/pricing";

const KATEGORIER = [
  { navn: "Kjøtt", icon: Beef, q: "kött" },
  { navn: "Ost", icon: Milk, q: "ost" },
  { navn: "Bacon", icon: Croissant, q: "bacon" },
  { navn: "Brus", icon: Droplets, q: "cola" },
  { navn: "Kaffe", icon: Coffee, q: "kaffe" },
  { navn: "Godteri", icon: Cookie, q: "godis" },
];

function statusText(cmp) {
  if (cmp.status === "ok" && cmp.savingKr > 0)
    return cmp.approx
      ? `Ca. spart ${formatKr(cmp.savingKr)} (eldre priser)`
      : `Spar ${formatKr(cmp.savingKr)}${cmp.savingPct != null ? ` (${cmp.savingPct} %)` : ""}`;
  if (cmp.status === "ok") return "Ingen sparing i Sverige";
  if (cmp.status === "demo") return "Eksempel";
  return "Pris mangler";
}

export default function Home() {
  const navigate = useNavigate();
  const [rate, setRate] = useState(null);
  const [pairs, setPairs] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = (await base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 })).items?.[0] || null;
        if (!cancelled) setRate(r);
        const matches = (await base44.entities.ProductMatches.filter({ status: "approved" }, { limit: 8 })).items || [];
        const ids = [...new Set(matches.flatMap((m) => [m.no_product_id, m.se_product_id]))];
        const prods = ids.length
          ? (await base44.entities.Products.filter({ id: { $in: ids } }, { limit: 50 })).items || []
          : [];
        const byId = Object.fromEntries(prods.map((p) => [p.id, p]));
        const obs = ids.length
          ? (await base44.entities.PriceObservations.filter({ product_id: { $in: ids }, is_current: true }, { limit: 300 })).items || []
          : [];
        const obsByProduct = {};
        for (const o of obs) (obsByProduct[o.product_id] ||= []).push(o);
        const built = [];
        for (const m of matches) {
          const noP = byId[m.no_product_id];
          const seP = byId[m.se_product_id];
          if (!noP || !seP) continue;
          const noInfo = priceInfo(obsByProduct[noP.id] || [], "NO", { rate: r?.rate });
          const seInfo = priceInfo(obsByProduct[seP.id] || [], "SE", { rate: r?.rate });
          const cmp = comparePair(noInfo, seInfo, {
            rate: r?.rate,
            noSize: { qty: noP.quantity ?? 1, unit: noP.unit },
            seSize: { qty: seP.quantity ?? 1, unit: seP.unit },
          });
          built.push({ noP, seP, noInfo, seInfo, cmp, method: m.match_method });
        }
        built.sort((a, b) => (b.cmp.status === "ok" ? 1 : 0) - (a.cmp.status === "ok" ? 1 : 0));
        if (!cancelled) setPairs(built);
      } catch {
        if (!cancelled) setPairs([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="px-4 pt-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#165D39]">
          <ShoppingBasket className="text-white" size={24} strokeWidth={1.7} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Grensekurven</h1>
          <p className="text-xs text-slate-500">Se hvor mye billigere det er i Sverige.</p>
        </div>
      </div>

      {/* Søkefelt */}
      <button
        onClick={() => navigate("/sok")}
        className="mt-6 flex w-full items-center gap-3 rounded-full border border-[#E5E0D5] bg-white px-5 py-4 text-left shadow-sm transition-shadow hover:shadow-md"
      >
        <SearchIcon size={20} strokeWidth={1.7} className="text-slate-400" />
        <span className="text-sm text-slate-400">Søk etter varer, f.eks. kaffe eller ost…</span>
      </button>

      {/* Valutakurs */}
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1EEE6]">
          <ArrowRight size={18} strokeWidth={1.7} className="hidden" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-900">Svensk krone (SEK)</p>
          {rate ? (
            <p className="text-xs text-slate-500">
              1 SEK = {(rate.rate / 100).toLocaleString("nb-NO", { maximumFractionDigits: 4 })} kr · Norges Bank
            </p>
          ) : (
            <p className="text-xs text-slate-500">Kurs hentes fra Norges Bank</p>
          )}
        </div>
        {rate ? (
          <span className="rounded-full bg-[#E7F2EC] px-2.5 py-1 text-[10px] font-semibold text-[#165D39]">
            Ekte kurs
          </span>
        ) : (
          <span className="rounded-full bg-[#F1EEE6] px-2.5 py-1 text-[10px] font-semibold text-slate-500">
            Kobles til
          </span>
        )}
      </div>

      {/* Sammenlign mat og drivstoff */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-[#165D39] p-5 text-white">
          <p className="text-sm font-bold">Mat</p>
          <p className="mt-1 text-xs text-white/70">Sammenlign MENY i Norge med Willys i Sverige.</p>
          <Link
            to="/sok"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#165D39] transition-opacity hover:opacity-90"
          >
            Sammenlign mat <ArrowRight size={14} />
          </Link>
        </div>
        <Link
          to="/drivstoff"
          className="flex flex-col rounded-3xl border border-[#E5E0D5] bg-white p-5 transition-shadow hover:shadow-sm"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F1EEE6]">
            <FuelIcon size={18} strokeWidth={1.7} className="text-[#165D39]" />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-900">Drivstoff</p>
          <p className="mt-1 text-xs text-slate-500">Bensin 95 og diesel, med literkalkulator.</p>
        </Link>
      </div>

      {/* Kategorier – vanlige grensehandelsvarer */}
      <h2 className="mt-7 text-base font-bold text-slate-900">Populære grensevarer</h2>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {KATEGORIER.map(({ navn, icon: Icon, q }) => (
          <Link
            key={navn}
            to={`/sok?kategori=${encodeURIComponent(q)}`}
            className="flex flex-col items-center gap-2 rounded-2xl border border-[#E5E0D5] bg-white py-4 transition-shadow hover:shadow-sm"
          >
            <Icon size={22} strokeWidth={1.6} className="text-[#165D39]" />
            <span className="text-[11px] font-semibold text-slate-700">{navn}</span>
          </Link>
        ))}
      </div>

      {/* Populære sammenligninger – ekte data fra databasen */}
      <h2 className="mt-7 text-base font-bold text-slate-900">Populære sammenligninger</h2>
      <div className="mt-3 space-y-3">
        {pairs == null && <p className="py-4 text-center text-xs text-slate-400">Laster…</p>}
        {pairs != null &&
          pairs.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#D8D2C4] bg-white p-6 text-center">
              <Info size={16} className="mx-auto text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-900">Ingen sammenligninger ennå</p>
              <p className="mt-1 text-xs text-slate-500">
                Administrator kan hente priser fra MENY og Willys i Admin-panelet.
              </p>
            </div>
          )}
        {pairs != null &&
          pairs.map((p) => {
            const saving = p.cmp.status === "ok" && p.cmp.savingKr > 0;
            const demo = p.cmp.status === "demo";
            return (
              <Link
                key={p.noP.id}
                to={`/produkt/${p.noP.id}`}
                className="flex items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-4 transition-shadow hover:shadow-sm"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F1EEE6]">
                  <ShoppingBasket size={20} strokeWidth={1.6} className="text-[#165D39]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{p.noP.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    🇸🇪 {p.seP.name}
                    {p.method === "fuzzy" ? " · tilsvarer" : ""}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {packageText(p.noP) || "–"} · {p.noInfo.obs?.store_name || "MENY"} /{" "}
                    {p.seInfo.obs?.store_name || "Willys"}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {[
                      p.noInfo.obs ? fmtDate(p.noInfo.obs.confirmed_at || p.noInfo.obs.price_date) : null,
                      p.seInfo.obs ? fmtDate(p.seInfo.obs.confirmed_at || p.seInfo.obs.price_date) : null,
                    ]
                      .filter(Boolean)
                      .join(" / ") || "Ukjent dato"}
                  </p>
                  {demo && <p className="text-[10px] font-semibold text-amber-700">Eksempeldata</p>}
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400">🇳🇴 {formatKr(p.noInfo.nok)}</p>
                  <p className="text-[10px] text-slate-400">🇸🇪 {formatKr(p.seInfo.nok)}</p>
                  <p
                    className={
                      "mt-0.5 text-[11px] font-bold " +
                      (saving
                        ? p.cmp.approx
                          ? "text-amber-700"
                          : "text-[#165D39]"
                        : demo
                          ? "text-amber-700"
                          : "text-slate-500")
                    }
                  >
                    {statusText(p.cmp)}
                  </p>
                </div>
              </Link>
            );
          })}
      </div>
    </div>
  );
}