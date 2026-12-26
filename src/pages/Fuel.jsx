import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { CheckCircle2, ChevronDown, Fuel as FuelIcon, Plus } from "lucide-react";
import {
  formatKr,
  fmtDate,
  rateStatusLine,
  FUEL_USER_REPORT_SOURCE,
} from "@/lib/pricing";
import {
  FUEL_TYPES,
  fuelCalculatorView,
  fuelStationsOverview,
} from "@/lib/fuelView";
import { loadFuelOverviewWithMeta } from "@/lib/fuelPriceFeed";
import FuelReportForm from "@/components/FuelReportForm";
import { useTabActiveTick } from "@/lib/useTabActiveTick";

const amount = (value) => formatKr(value).replace(/ kr$/, "");
const countryName = (country) => (country === "SE" ? "Sverige" : "Norge");
const flagOf = (country) => (country === "SE" ? "🇸🇪" : "🇳🇴");

const fmtDateTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "–"
    : date.toLocaleString("nb-NO", {
        timeZone: "Europe/Stockholm",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const fmtShortTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "–"
    : date.toLocaleString("nb-NO", {
        timeZone: "Europe/Stockholm",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
};

function StationRow({ entry, isCheapest, showCheapestLabel, onConfirm, outdated = false }) {
  const swedish = entry.country === "SE";
  const showArea =
    entry.area &&
    !entry.station.toLowerCase().includes(entry.area.toLowerCase());

  return (
    <li
      data-testid={outdated ? "fuel-outdated-row" : "fuel-station-row"}
      className="px-3 py-2"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm font-bold leading-snug text-slate-900 break-words">
            <span aria-hidden="true">{flagOf(entry.country)}</span>
            <span>{entry.station}</span>
            {showCheapestLabel && isCheapest && !outdated && (
              <span className="text-xs font-bold text-[#165D39]">· Billigst</span>
            )}
          </p>
          <p className="mt-0.5 text-xs leading-snug text-slate-600">
            {showArea ? `${entry.area} · ` : ""}
            {entry.reported
              ? fmtShortTime(entry.row.price_date)
              : fmtDate(entry.row.price_date)}
            {outdated ? " · " : ""}
            {outdated && (
              <span className="font-semibold text-amber-800">{entry.fresh.label}</span>
            )}
          </p>
          {!outdated && entry.rateGuided && (
            <p className="mt-0.5 text-xs font-semibold text-amber-800">
              Veiledende valutakurs
            </p>
          )}
          {!outdated && entry.fresh.key === "guided" && (
            <p className="mt-0.5 text-xs font-semibold text-amber-800">
              {entry.fresh.label}
            </p>
          )}
          {outdated && entry.fresh.description && (
            <p className="mt-0.5 text-xs text-slate-600">{entry.fresh.description}</p>
          )}
        </div>

        <div className="shrink-0 text-right tabular-nums">
          {entry.price != null && entry.currency ? (
            <>
              <p
                className={
                  "text-base font-bold leading-tight " +
                  (outdated
                    ? "text-slate-600"
                    : isCheapest && showCheapestLabel
                      ? "text-[#165D39]"
                      : "text-slate-900")
                }
              >
                {amount(entry.price)}{" "}
                <span className="text-xs font-semibold">{entry.currency}/l</span>
              </p>
              {swedish && (
                <p className="mt-0.5 text-xs font-medium text-slate-600">
                  {entry.nok == null
                    ? "Ingen NOK-verdi"
                    : `≈ ${amount(entry.nok)} NOK/l`}
                </p>
              )}
            </>
          ) : (
            <p className="text-xs font-semibold text-amber-800">
              {entry.currency ? "Pris mangler" : "Valuta mangler"}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500">{entry.reported ? "Brukerrapportert" : entry.row.source || "Lokal pris"}</span>
        <button
          type="button"
          data-testid={outdated ? "fuel-outdated-confirm-btn" : "fuel-confirm-btn"}
          onClick={() => onConfirm(entry)}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
        >
          <CheckCircle2 size={15} aria-hidden="true" className="shrink-0" />
          {outdated ? "Oppdater eller bekreft pris" : "Fortsatt samme pris"}
        </button>
      </div>
    </li>
  );
}

function AverageSide({ side, guard }) {
  const { country, row, price, currency, fresh, nok } = side;
  const swedish = country === "SE";
  return (
    <div data-testid={"fuel-side-" + country} className="min-w-0 break-words">
      <p className="text-xs font-bold text-slate-700">
        {swedish ? "🇸🇪 Sverige" : "🇳🇴 Norge"}
      </p>
      {row ? (
        <>
          <p
            data-testid="fuel-liter-price"
            className={
              "mt-0.5 flex flex-wrap items-baseline gap-x-1 leading-tight tabular-nums " +
              (swedish && fresh.key !== "missing" ? "text-[#165D39]" : "text-slate-900")
            }
          >
            <span className="text-xl font-bold tracking-tight">
              {price == null ? "–" : amount(price)}
            </span>
            {currency && <span className="text-xs font-semibold">{currency}/l</span>}
          </p>
          {swedish && (
            <p className="text-xs font-medium text-slate-600">
              {nok == null ? "Ingen NOK-verdi" : "≈ " + amount(nok) + " NOK/l"}
            </p>
          )}
          {swedish && nok != null && guard.key === "guided" && (
            <p className="text-xs font-semibold text-amber-800">Veiledende valutakurs</p>
          )}
          <p
            data-testid="fuel-price-status"
            className={
              "mt-1 text-xs font-semibold leading-tight " +
              (fresh.key === "fresh" ? "text-[#165D39]" : "text-amber-800")
            }
          >
            {fresh.label}
          </p>
          <p className="text-xs leading-tight text-slate-600">
            {fmtDate(row.price_date)}
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm font-medium text-slate-600">Pris mangler</p>
      )}
    </div>
  );
}

function PriceDetails({ side }) {
  const { row, country, reported, fresh } = side;
  if (!row) return null;
  return (
    <div className="min-w-0 break-words">
      <p className="font-semibold text-slate-800">{countryName(country)}</p>
      {row.station_or_area && <p>{row.station_or_area}</p>}
      <p>Kilde: {reported ? FUEL_USER_REPORT_SOURCE : row.source || "Ikke oppgitt"}</p>
      <p>
        {reported
          ? "Observert " + fmtDateTime(row.price_date)
          : "Prisdato " + fmtDate(row.price_date)}
      </p>
      {fresh.description && <p>{fresh.description}</p>}
    </div>
  );
}

export default function Fuel() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const [completeness, setCompleteness] = useState(null);
  const [rate, setRate] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [liters, setLiters] = useState("40");
  const [fuelSel, setFuelSel] = useState("bensin95");
  const [reportDraft, setReportDraft] = useState(null);

  // Re-evaluate elapsed time on focus, without new writes or imports.
  useTabActiveTick();

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setCompleteness(null);
    setRate(null);
    setError(false);
    loadFuelOverviewWithMeta(base44.entities.FuelPrices)
      .then(({ rows: loadedRows, completeness: meta }) => {
        if (!cancelled) {
          setRows(loadedRows);
          setCompleteness(meta);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRows([]);
          setCompleteness(null);
          setError(true);
        }
      });
    base44.entities.ExchangeRates.filter(
      { currency: "SEK" },
      { sort: "-rate_date", limit: 1 }
    )
      .then((result) => {
        if (!cancelled) setRate(result.items?.[0] || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [retry]);

  const openReport = (initialValues = null) => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    setReportDraft(initialValues || {});
  };

  const handleConfirmEntry = (entry) => {
    openReport({
      country: entry.country,
      fuel: entry.fuel,
      station_or_area: entry.station,
      price: entry.price,
      isConfirmation: true,
    });
  };

  const now = Date.now();
  const activeFuelLabel =
    FUEL_TYPES.find((t) => t.key === fuelSel)?.label || "Bensin 95";
  const isComplete =
    completeness == null
      ? true
      : Boolean(completeness.byFuel?.[fuelSel] ?? completeness.complete);
  const overview = fuelStationsOverview(rows, fuelSel, rate, now, { isComplete });
  const showCheapestLabel = overview.canShowCheapestLabel;

  const litersNum = parseFloat(String(liters).replace(",", "."));
  const calc = fuelCalculatorView(overview, fuelSel, rate, litersNum, now);

  const avgPair = overview.averages;
  const hasAnyAverage = Boolean(avgPair.se.row || avgPair.no.row);

  return (
    <div className="px-2 pb-4 pt-2 sm:px-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="flex min-w-0 items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
          <FuelIcon size={22} className="shrink-0 text-[#165D39]" aria-hidden="true" />
          Drivstoff
        </h1>
        <button
          type="button"
          data-testid="fuel-report-open-btn"
          onClick={() => openReport(null)}
          aria-label={
            isAuthenticated
              ? "Rapporter drivstoffpris"
              : "Logg inn for å rapportere pris"
          }
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#165D39] px-3 text-xs font-bold text-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
        >
          <Plus size={16} aria-hidden="true" />
          Rapporter pris
        </button>
      </header>

      <div
        role="group"
        aria-label="Velg drivstoff"
        data-testid="fuel-type-toggle"
        className="mt-2.5 grid grid-cols-2 gap-1 rounded-xl border border-[#E5E0D5] bg-white p-1"
      >
        {FUEL_TYPES.map((type) => {
          const active = type.key === fuelSel;
          return (
            <button
              type="button"
              key={type.key}
              data-testid={"fuel-toggle-" + type.key}
              aria-pressed={active}
              onClick={() => setFuelSel(type.key)}
              className={
                "min-h-[44px] rounded-lg text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] " +
                (active
                  ? "bg-[#165D39] text-white"
                  : "text-slate-700 hover:bg-[#F9F7F2]")
              }
            >
              {type.label}
            </button>
          );
        })}
      </div>

      {isAuthenticated && reportDraft != null && (
        <FuelReportForm
          onClose={() => setReportDraft(null)}
          initialValues={reportDraft}
          existingRows={rows || []}
          defaultFuel={fuelSel}
        />
      )}

      {rows == null ? (
        <p role="status" className="mt-4 text-sm text-slate-600">
          Henter drivstoffpriser …
        </p>
      ) : error ? (
        <div
          role="status"
          className="mt-3 rounded-xl border border-[#E5E0D5] bg-white p-3.5"
        >
          <p className="text-sm text-slate-700">Kunne ikke hente drivstoffpriser.</p>
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="mt-2 min-h-[44px] rounded-lg bg-[#EBF1E6] px-4 text-sm font-bold text-[#165D39]"
          >
            Prøv igjen
          </button>
        </div>
      ) : (
        <>
          <section
            aria-label="Lokale pumpepriser"
            data-testid="fuel-local-section"
            className="mt-3"
          >
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 px-0.5">
              <h2 className="text-sm font-bold text-slate-900">Lokale pumpepriser</h2>
              <p className="text-xs text-slate-600">
                {overview.freshStations.length > 0
                  ? `${activeFuelLabel} · ≤ 48 t · billigst først`
                  : "Strömstad · Nordby · Svinesund · Halden"}
              </p>
            </div>

            {overview.freshStations.length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-[#E5E0D5] bg-white">
                <ul className="divide-y divide-[#E5E0D5]">
                  {overview.freshStations.map((entry, idx) => (
                    <StationRow
                      key={entry.id}
                      entry={entry}
                      isCheapest={idx === 0 && entry.nok != null}
                      showCheapestLabel={showCheapestLabel}
                      onConfirm={handleConfirmEntry}
                    />
                  ))}
                </ul>
              </div>
            ) : (
              <div
                data-testid="fuel-local-empty"
                className="rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-3.5"
              >
                <p className="text-sm font-semibold text-slate-800">
                  Ingen ferske lokale priser for {activeFuelLabel.toLowerCase()}.
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Godkjente brukerrapporter vises her i 48 timer. Del gjerne prisen hvis
                  du er ved grensen.
                </p>
                <button
                  type="button"
                  onClick={() => openReport({ fuel: fuelSel })}
                  className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#165D39] bg-white px-3.5 text-xs font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
                >
                  <Plus size={15} aria-hidden="true" />
                  Rapporter {activeFuelLabel.toLowerCase()}
                </button>
              </div>
            )}

            {!overview.isComplete && (
              <p data-testid="fuel-incomplete-warning" className="mt-1.5 px-0.5 text-xs font-medium text-amber-800">
                Ikke alle lokale stasjonspriser ble hentet. Ingen stasjon merkes som bekreftet billigst.
              </p>
            )}
            {overview.hasUnratedSwedishFresh && (
              <p data-testid="fuel-rate-warning" className="mt-1.5 px-0.5 text-xs font-medium text-amber-800">
                Uten brukbar valutakurs vises svenske priser kun i SEK og kan ikke
                rangeres mot norske priser.
              </p>
            )}
            {!overview.hasUnratedSwedishFresh && overview.hasGuidedSwedishFresh && (
              <p data-testid="fuel-rate-warning" className="mt-1.5 px-0.5 text-xs font-medium text-amber-800">
                Valutakursen er veiledende (8–30 dager gammel). Ingen stasjon merkes
                som bekreftet billigst.
              </p>
            )}
          </section>

          <section
            aria-label="Landsgjennomsnitt"
            data-testid="fuel-averages-section"
            className="mt-3"
          >
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 px-0.5">
              <h2 className="text-sm font-bold text-slate-900">Landsgjennomsnitt</h2>
              <p className="text-xs text-slate-600">Ikke lokale pumpepriser</p>
            </div>

            {hasAnyAverage ? (
              <div
                data-testid="fuel-card"
                className="rounded-xl border border-[#E5E0D5] bg-white px-3 pt-2.5"
              >
                <div
                  data-testid="fuel-pair"
                  className="grid grid-cols-2 gap-2 divide-x divide-[#E5E0D5]"
                >
                  <AverageSide side={avgPair.se} guard={avgPair.guard} />
                  <div className="min-w-0 pl-2">
                    <AverageSide side={avgPair.no} guard={avgPair.guard} />
                  </div>
                </div>
                {avgPair.differenceText ? (
                  <div
                    className={
                      "mt-2 rounded-lg px-2.5 py-1.5 " +
                      (avgPair.guidedNote ? "bg-amber-50" : "bg-[#EBF1E6]")
                    }
                  >
                    <p
                      data-testid="fuel-difference"
                      className={
                        "text-sm font-bold leading-tight " +
                        (avgPair.guidedNote ? "text-amber-900" : "text-[#165D39]")
                      }
                    >
                      {avgPair.differenceText} per liter
                    </p>
                    {avgPair.guidedNote && (
                      <p className="mt-0.5 text-xs font-semibold text-amber-800">
                        {avgPair.guidedNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <p
                    data-testid="fuel-missing"
                    className="mt-2 text-xs font-medium text-amber-800"
                  >
                    {avgPair.missingNote}
                  </p>
                )}
                <details className="group mt-1 border-t border-[#E5E0D5]">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-1 text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
                    Priskilder og dato
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <div className="space-y-2 pb-3 text-xs text-slate-600">
                    <PriceDetails side={avgPair.se} />
                    <PriceDetails side={avgPair.no} />
                    <p>{rateStatusLine(avgPair.guard)}</p>
                  </div>
                </details>
              </div>
            ) : (
              <p className="rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-3 text-xs text-slate-600">
                Ingen landsgjennomsnitt registrert for {activeFuelLabel.toLowerCase()}.
              </p>
            )}
          </section>

          <section
            aria-label="Drivstoffkalkulator"
            data-testid="fuel-calculator"
            className="mt-3 rounded-xl border border-[#E5E0D5] bg-white p-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <h2 className="text-sm font-bold text-slate-900">Hva koster en tank?</h2>
              <p className="text-xs text-slate-600">{calc.basisLabel}</p>
            </div>
            <label className="mt-2 flex min-h-[44px] items-center justify-between gap-2 text-sm font-semibold text-slate-700">
              <span>Antall liter ({activeFuelLabel})</span>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                value={liters}
                onChange={(event) => setLiters(event.target.value)}
                className="min-h-[44px] w-24 min-w-0 rounded-lg border border-[#E5E0D5] px-2 text-right text-base font-bold tabular-nums text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
                aria-label="Antall liter"
              />
            </label>
            {calc.differenceText ? (
              <div className="mt-2 space-y-1">
                <div className="flex flex-wrap justify-between gap-x-2 text-sm text-slate-700">
                  <span className="min-w-0 break-words">
                    🇸🇪 {calc.se.scope || "Sverige"} (NOK)
                  </span>
                  <strong
                    data-testid="fuel-tank-se"
                    className="shrink-0 tabular-nums text-[#165D39]"
                  >
                    {formatKr(calc.comparison.seCost)}
                  </strong>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2 text-sm text-slate-700">
                  <span className="min-w-0 break-words">
                    🇳🇴 {calc.no.scope || "Norge"}
                  </span>
                  <strong
                    data-testid="fuel-tank-no"
                    className="shrink-0 tabular-nums text-slate-900"
                  >
                    {formatKr(calc.comparison.noCost)}
                  </strong>
                </div>
                <div
                  className={
                    "rounded-lg px-2.5 py-2 text-sm font-bold " +
                    (calc.guidedNote || calc.mixedScope || calc.incompleteNote
                      ? "bg-amber-50 text-amber-900"
                      : "bg-[#EBF1E6] text-[#165D39]")
                  }
                >
                  <p data-testid="fuel-tank-difference">{calc.differenceText}</p>
                  {calc.guidedNote && (
                    <p className="mt-1 text-xs font-semibold">{calc.guidedNote}</p>
                  )}
                  {calc.scopeNote && (
                    <p className="mt-1 text-xs font-medium">{calc.scopeNote}</p>
                  )}
                  {calc.incompleteNote && (
                    <p data-testid="fuel-calculator-incomplete" className="mt-1 text-xs font-medium">{calc.incompleteNote}</p>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  Beregnet prisforskjell, uten reiseutgifter.
                </p>
              </div>
            ) : (
              <p
                data-testid="fuel-calculator-missing"
                className="mt-2 text-xs font-medium text-amber-800"
              >
                {calc.missingNote}
              </p>
            )}
          </section>

          {overview.outdatedStations.length > 0 && (
            <details
              data-testid="fuel-outdated-section"
              className="group mt-3 overflow-hidden rounded-xl border border-[#E5E0D5] bg-white"
            >
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
                <span className="min-w-0">
                  Utdaterte lokale priser ({overview.outdatedStations.length})
                  <span className="block text-xs font-normal text-amber-800">
                    Utdatert · ikke med i rangering eller sammenligning
                  </span>
                </span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className="shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                />
              </summary>
              <ul className="divide-y divide-[#E5E0D5] border-t border-[#E5E0D5]">
                {overview.outdatedStations.map((entry) => (
                  <StationRow
                    key={entry.id}
                    entry={entry}
                    isCheapest={false}
                    showCheapestLabel={false}
                    onConfirm={handleConfirmEntry}
                    outdated
                  />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
