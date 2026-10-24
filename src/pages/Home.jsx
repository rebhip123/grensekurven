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
  Drumstick,
  Info,
  ArrowLeftRight,
} from "lucide-react";

// Innebygd eksempeldata – byttes ut med ekte data fra Primat/Kassalapp.
const EKSEMPLER = [
  { navn: "Matbanan", kjede: "Coop", land: "SE", pris: "11,97 kr", enhet: "300 g", ekv: "39,90 kr/kg" },
  { navn: "Fjordland Luftebiff", kjede: "MENY", land: "NO", pris: "42,90 kr", enhet: "285 g", ekv: "150,50 kr/kg" },
  { navn: "Coca-Cola 1,5 l", kjede: "ICA", land: "SE", pris: "17,90 kr", enhet: "1,5 l", ekv: "11,90 kr/l" },
  { navn: "Gullost", kjede: "Oda", land: "NO", pris: "119,00 kr", enhet: "1 kg", ekv: "119,00 kr/kg" },
];

const KATEGORIER = [
  { navn: "Meieri", icon: Milk },
  { navn: "Kaffe & te", icon: Coffee },
  { navn: "Bakverk", icon: Croissant },
  { navn: "Drikke", icon: Droplets },
  { navn: "Kjøtt", icon: Drumstick },
  { navn: "Kuponger", icon: ShoppingBasket },
];

export default function Home() {
  const navigate = useNavigate();
  const [rate, setRate] = useState(null);

  useEffect(() => {
    base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 })
      .then((r) => setRate(r.items?.[0] || null))
      .catch(() => {});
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
          <p className="text-xs text-slate-500">Planlegg, sammenlign, spar.</p>
        </div>
      </div>

      {/* Søkefelt */}
      <button
        onClick={() => navigate("/sok")}
        className="mt-6 flex w-full items-center gap-3 rounded-full border border-[#E5E0D5] bg-white px-5 py-4 text-left shadow-sm transition-shadow hover:shadow-md"
      >
        <SearchIcon size={20} strokeWidth={1.7} className="text-slate-400" />
        <span className="text-sm text-slate-400">Søk etter varer, butikker…</span>
      </button>

      {/* Valutakurs */}
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1EEE6]">
          <ArrowLeftRight size={18} strokeWidth={1.7} className="text-[#165D39]" />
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

      {/* Besparelse-banner */}
      <div className="mt-4 rounded-3xl bg-[#165D39] p-5 text-white">
        <p className="text-sm font-semibold">Se hva du kan spare i Sverige</p>
        <p className="mt-1 text-xs text-white/70">
          Sammenlign priser i norske og svenske butikker, med ekte kurs fra Norges Bank.
        </p>
        <Link
          to="/sok"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#165D39] transition-opacity hover:opacity-90"
        >
          Start sammenligning <ArrowRight size={14} />
        </Link>
      </div>

      {/* Kategorier */}
      <h2 className="mt-7 text-base font-bold text-slate-900">Kategorier</h2>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {KATEGORIER.map(({ navn, icon: Icon }) => (
          <Link
            key={navn}
            to="/sok"
            className="flex flex-col items-center gap-2 rounded-2xl border border-[#E5E0D5] bg-white py-4 transition-shadow hover:shadow-sm"
          >
            <Icon size={22} strokeWidth={1.6} className="text-[#165D39]" />
            <span className="text-[11px] font-semibold text-slate-700">{navn}</span>
          </Link>
        ))}
      </div>

      {/* Eksempelvarer */}
      <div className="mt-7 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">Populære sammenligninger</h2>
      </div>
      <div className="mb-2 mt-2 flex items-center gap-1.5 rounded-lg bg-amber-100/70 px-3 py-2">
        <Info size={13} className="shrink-0 text-amber-700" />
        <p className="text-[10px] font-medium text-amber-800">
          Eksempeldata – ikke ekte butikkpriser
        </p>
      </div>
      <div className="space-y-3">
        {EKSEMPLER.map((v) => (
          <Link
            key={v.navn}
            to="/sok"
            className="flex items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-4 transition-shadow hover:shadow-sm"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F1EEE6] text-lg">
              {v.land === "SE" ? "🇸🇪" : "🇳🇴"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{v.navn}</p>
              <p className="text-xs text-slate-500">{v.kjede} · {v.enhet}</p>
            </div>
            <div className="text-right">
              <p className="text-base font-bold text-slate-900">{v.pris}</p>
              <p className="text-[10px] text-slate-400">{v.ekv}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}