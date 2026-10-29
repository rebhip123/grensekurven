import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Fuel as FuelIcon, Info, Plus } from "lucide-react";
import {
  CAUSE_LABELS,
  DIFF_MARKS,
  causeKey,
  formatKr,
  fmtDate,
  fuelComparison,
  RATE_GUIDED_LABEL,
  rateStatusLine,
  seToNok,
  fuelDifferenceText,
} from "@/lib/pricing";
import FuelReportForm from "@/components/FuelReportForm";

const TYPES = [
  { key: "bensin95", label: "Bensin 95" },
  { key: "diesel", label: "Diesel" },
];

const USER_REPORT_SOURCE = "Brukerrapportert – godkjent for visning";

function isUserReport(row) {
  return (row?.source || "") === USER_REPORT_SOURCE;
}

// Godkjente brukerrapporter er utdaterte etter 48 timer, andre priser etter 7 dager
function freshness(row) {
  const d = row?.price_date;
  if (!d) return { label: "Utdatert", fresh: false };
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return { label: "Utdatert", fresh: false };
  const hours = isUserReport(row) ? 48 : 7 * 24;
  return Date.now() - t <= hours * 3600 * 1000
    ? { label: "Oppdatert", fresh: true }
    : { label: "Utdatert", fresh: false };
}

// Nyeste pris per land og drivstofftype; valuta må stemme med landet
function pick(rows, country, fuel) {
  const expected = country === "NO" ? "NOK" : "SEK";
  const list = (rows || []).filter(
    (r) =>
      r.country === country &&
      r.fuel === fuel &&
      (!r.currency || r.currency === expected),
  );
  if (!list.length) return null;
  return [...list].sort(
    (a, b) => new Date(b.price_date || 0) - new Date(a.price_date || 0),
  )[0];
}

function fmtDateTime(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "–";
  return dt.toLocaleString("nb-NO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function PriceLine({ row, country, rate }) {
  const isNO = country === "NO";
  if (!row) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D8D2C4] bg-white p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
          {isNO ? "Norge 🇳🇴" : "Sverige 🇸🇪"}
        </p>
        <p className="mt-1.5 text-sm font-semibold text-slate-700">
          Ingen pris registrert ennå
        </p>
        <p className="mt-1 text-[11px] text-slate-500">
          Administrator registrerer pris i Admin-panelet.
        </p>
      </div>
    );
  }
  const fresh = freshness(row);
  // Kursen vurderes med samme vakt som varene: uten brukbar kurs vises bare
  // den opprinnelige literprisen.
  const guard = rateStatusLine(rate);
  const nok = isNO ? null : seToNok(row.price, rate);
  return (
    <div className="rounded-2xl border border-[#E5E0D5] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
          {isNO ? "Norge 🇳🇴" : "Sverige 🇸🇪"}
        </p>
        <div className="flex items-center gap-1.5">
          {row.is_average && (
            <span className="rounded-full bg-[#F1EEE6] px-2.5 py-1 text-[10px] font-semibold text-slate-600">
              Landsgjennomsnitt
            </span>
          )}
          {isUserReport(row) && (
            <span className="rounded-full bg-[#E7F2EC] px-2.5 py-1 text-[10px] font-semibold text-[#165D39]">
              Brukerrapportert
            </span>
          )}
          <span
            className={
              "rounded-full px-2.5 py-1 text-[10px] font-semibold " +
              (fresh.fresh
                ? "bg-[#E7F2EC] text-[#165D39]"
                : "bg-slate-100 text-slate-500")
            }
          >
            {fresh.label}
          </span>
        </div>
      </div>
      <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
        {formatKr(row.price)}{" "}
        <span className="text-sm font-semibold text-slate-400">
          {row.currency}/l
        </span>
      </p>
      {nok != null && (
        <p className="text-xs text-slate-500">≈ {formatKr(nok)} i NOK</p>
      )}
      {nok != null && guard.startsWith(RATE_GUIDED_LABEL) && (
        <p className="text-[10px] font-semibold text-amber-800">
          {RATE_GUIDED_LABEL}
        </p>
      )}
      {!isNO && nok == null && (
        <p className="text-[10px] text-slate-500">
          Ingen NOK-verdi – valutakursen kan ikke brukes.
        </p>
      )}
      <p className="mt-2 text-[11px] text-slate-400">
        {isUserReport(row)
          ? `${row.station_or_area || "–"} · ${USER_REPORT_SOURCE} · observert ${fmtDateTime(row.price_date)}`
          : `${[row.station_or_area, row.source].filter(Boolean).join(" · ")} · prisdato ${fmtDate(row.price_date)}`}
      </p>
    </div>
  );
}

export default function Fuel() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const [rate, setRate] = useState(null);
  const [liters, setLiters] = useState("40");
  const [fuelSel, setFuelSel] = useState("bensin95");
  const [showReportForm, setShowReportForm] = useState(false);

  useEffect(() => {
    base44.entities.FuelPrices.list({ limit: 100 })
      .then((r) => setRows(r.items || []))
      .catch(() => setRows([]));
    base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 })
      .then((r) => setRate(r.items?.[0] || null))
      .catch(() => {});
  }, []);

  if (rows == null) {
    return (
      <div className="px-4 pt-10 text-center text-xs text-slate-400">
        Laster…
      </div>
    );
  }

  const noPrice = pick(rows, "NO", fuelSel);
  const sePrice = pick(rows, "SE", fuelSel);
  const litersN = parseFloat(String(liters).replace(",", "."));
  // Samme valutavakt som varene: pris og kurs må begge holde.
  const fuel = fuelComparison(noPrice, sePrice, rate, litersN);
  const { noCost, seCost } = fuel;
  const missing = noCost == null || seCost == null;
  const noGas = !noPrice || !sePrice;
  const causeText = fuel.causes.length
    ? `Kalkulatoren vises når ${CAUSE_LABELS[causeKey(fuel.causes)]} kan brukes.${
        fuel.causes.includes("rate") ? ` ${fuel.rate.description}.` : ""
      }`
    : "Fyll inn antall liter for å regne ut prisforskjellen.";

  return (
    <div className="px-4 pt-6">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#165D39]">
          <FuelIcon className="text-white" size={24} strokeWidth={1.7} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Drivstoff
          </h1>
          <p className="text-xs text-slate-500">
            Literpriser i Norge og Sverige.
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#F1EEE6] px-4 py-3">
        <Info size={14} className="mt-0.5 shrink-0 text-slate-500" />
        <p className="text-[11px] text-slate-600">
          Priser registreres av administrator med kilde og dato. Et
          landsgjennomsnitt er ikke en lokal pumpepris.
        </p>
      </div>

      {isAuthenticated ? (
        <button
          onClick={() => setShowReportForm(true)}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#165D39] px-4 py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 sm:w-auto"
        >
          <Plus size={14} />
          Rapporter drivstoffpris
        </button>
      ) : (
        <button
          onClick={() => navigate("/login")}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#165D39] px-4 py-3 text-xs font-bold text-[#165D39] transition-opacity hover:opacity-90 sm:w-auto"
        >
          <Plus size={14} />
          Logg inn for å rapportere pris
        </button>
      )}

      {isAuthenticated && showReportForm && (
        <FuelReportForm onClose={() => setShowReportForm(false)} />
      )}

      {TYPES.map((t) => (
        <section key={t.key} className="mt-6">
          <h2 className="text-sm font-bold text-slate-900">{t.label}</h2>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <PriceLine row={pick(rows, "NO", t.key)} country="NO" rate={rate} />
            <PriceLine row={pick(rows, "SE", t.key)} country="SE" rate={rate} />
          </div>
        </section>
      ))}

      <h2 className="mt-8 text-sm font-bold text-slate-900">Kalkulator</h2>
      <div className="mt-2 rounded-2xl border border-[#E5E0D5] bg-white p-5">
        <div className="inline-flex rounded-full border border-[#E5E0D5] p-0.5 text-[11px] font-bold">
          {TYPES.map((t) => (
            <button
              key={t.key}
              onClick={() => setFuelSel(t.key)}
              className={
                fuelSel === t.key
                  ? "rounded-full bg-[#F1EEE6] px-4 py-2 text-slate-900"
                  : "px-4 py-2 text-slate-400"
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="mt-4 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Antall liter
        </label>
        <input
          type="number"
          inputMode="numeric"
          min="1"
          value={liters}
          onChange={(e) => setLiters(e.target.value)}
          className="mt-1 w-32 rounded-xl border border-[#E5E0D5] px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#165D39]"
          aria-label="Antall liter"
        />

        {missing ? (
          <p className="mt-3 text-[11px] text-amber-700">
            {noGas && !fuel.causes.includes("rate")
              ? "Kalkulatoren vises når pris er registrert i begge land."
              : causeText}
          </p>
        ) : (
          <div className="mt-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>I Norge</span>
              <span className="font-bold text-slate-900">
                {formatKr(noCost)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>I Sverige (omregnet til NOK)</span>
              <span className="font-bold text-slate-900">
                {formatKr(seCost)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-[#E5E0D5] pt-2 text-sm">
              <span className="font-bold">Prisforskjell (NOK)</span>
              <span className="font-bold">
                {fuelDifferenceText(noCost, seCost)}
              </span>
            </div>
            {fuel.basis.key === "guided" && (
              <p className="text-[10px] font-semibold text-amber-800">
                {fuel.causes.includes("rate")
                  ? fuel.causes.includes("price")
                    ? DIFF_MARKS.guided_both
                    : RATE_GUIDED_LABEL
                  : DIFF_MARKS.guided}
                {" – "}inngår ikke i en bekreftet besparelse.
              </p>
            )}
            <p className="text-[10px] text-slate-400">
              {rateStatusLine(rate)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}