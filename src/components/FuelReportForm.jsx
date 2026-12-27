import { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, TriangleAlert, Camera, Info } from "lucide-react";
import { buildStationOptions, normalizeStationName } from "@/lib/fuelStations";

const COUNTRIES = [
  { key: "NO", label: "Norge 🇳🇴", currency: "NOK" },
  { key: "SE", label: "Sverige 🇸🇪", currency: "SEK" },
];

const FUELS = [
  { key: "bensin95", label: "Bensin 95" },
  { key: "diesel", label: "Diesel" },
];

const LIMITS = { bensin95: "10–40", diesel: "10–45" };
const CUSTOM_STATION = "__custom__";

function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function formatInitialPrice(value) {
  if (value == null || value === "") return "";
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "";
  return num.toFixed(2).replace(".", ",");
}

export default function FuelReportForm({
  onClose,
  initialValues = null,
  existingRows = [],
  defaultFuel = "bensin95",
}) {
  const initialCountry =
    initialValues?.country === "NO" || initialValues?.country === "SE"
      ? initialValues.country
      : "SE";
  const initialFuel =
    initialValues?.fuel === "diesel" || initialValues?.fuel === "bensin95"
      ? initialValues.fuel
      : defaultFuel === "diesel"
        ? "diesel"
        : "bensin95";
  const initialStationName = String(initialValues?.station_or_area || "").trim();

  const initialOptions = useMemo(
    () => buildStationOptions(existingRows, initialCountry),
    [existingRows, initialCountry]
  );

  const initialMatched = initialStationName
    ? initialOptions.find(
        (opt) => normalizeStationName(opt.name) === normalizeStationName(initialStationName)
      )
    : null;

  const [country, setCountry] = useState(initialCountry);
  const [fuel, setFuel] = useState(initialFuel);
  const [selectedOption, setSelectedOption] = useState(
    initialStationName ? (initialMatched ? initialMatched.name : CUSTOM_STATION) : ""
  );
  const [customStation, setCustomStation] = useState(
    initialStationName && !initialMatched ? initialStationName : ""
  );
  const [price, setPrice] = useState(() => formatInitialPrice(initialValues?.price));
  const [observedAt, setObservedAt] = useState(localNow);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState(null);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const stationOptions = useMemo(
    () => buildStationOptions(existingRows, country),
    [existingRows, country]
  );

  const isConfirmation = Boolean(initialValues?.isConfirmation);
  const station =
    selectedOption === CUSTOM_STATION ? customStation.trim() : selectedOption.trim();

  const handleCountryChange = (nextCountry) => {
    setCountry(nextCountry);
    setError(null);
    const nextOptions = buildStationOptions(existingRows, nextCountry);
    const stillExists = nextOptions.some(
      (opt) => normalizeStationName(opt.name) === normalizeStationName(station)
    );
    if (!stillExists && selectedOption !== CUSTOM_STATION) {
      setSelectedOption("");
    }
  };

  const handleSelectChange = (value) => {
    setSelectedOption(value);
    setError(null);
    if (value !== CUSTOM_STATION) {
      setCustomStation("");
    }
  };

  const send = async (force) => {
    const p = parseFloat(String(price).replace(",", "."));
    if (!isFinite(p) || p <= 0) {
      setError("Oppgi en gyldig pris per liter.");
      return;
    }
    if (!station) {
      setError("Velg en stasjon eller skriv inn et nytt stasjonsnavn.");
      return;
    }
    const parsedDate = new Date(observedAt);
    if (!observedAt || Number.isNaN(parsedDate.getTime())) {
      setError("Oppgi gyldig dato og klokkeslett.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let photoUri = null;
      if (photo) {
        const up = await base44.integrations.Core.UploadPrivateFile({ file: photo });
        photoUri = up.file_uri;
      }
      // Klienten sender aldri status – submitFuelReport lagrer alltid som "pending".
      const res = await base44.functions.invoke("submitFuelReport", {
        country,
        fuel,
        station_or_area: station,
        price: p,
        observed_at: parsedDate.toISOString(),
        photo_uri: photoUri,
        force: !!force,
      });
      if (res.data?.status === "warning") {
        setWarning(res.data.message);
        return;
      }
      setWarning(null);
      setDone(true);
      setTimeout(onClose, 1800);
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Innsendingen feilet.");
    } finally {
      setBusy(false);
    }
  };

  const currency = COUNTRIES.find((c) => c.key === country)?.currency;
  const labelCls = "text-xs font-semibold text-slate-700";
  const inputCls =
    "mt-1 min-h-[44px] w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        data-testid="fuel-report-dialog"
        className="max-h-[92vh] w-[calc(100vw-16px)] max-w-md overflow-y-auto rounded-2xl bg-[#F9F7F2] p-4 sm:p-5"
      >
        <DialogHeader>
          <DialogTitle className="text-left text-base font-bold text-slate-900">
            {isConfirmation ? "Bekreft drivstoffpris" : "Rapporter drivstoffpris"}
          </DialogTitle>
        </DialogHeader>

        {done ? (
          <p
            role="status"
            data-testid="fuel-report-done"
            className="rounded-xl bg-[#E7F2EC] px-4 py-3 text-sm font-semibold text-[#165D39]"
          >
            Takk! Rapporten er sendt og venter på godkjenning.
          </p>
        ) : warning ? (
          <div data-testid="fuel-report-warning">
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-3">
              <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-amber-900">{warning}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => send(true)}
                disabled={busy}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#165D39] px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                Send likevel
              </button>
              <button
                type="button"
                onClick={() => setWarning(null)}
                className="min-h-[44px] rounded-xl border border-[#E5E0D5] bg-white px-4 text-sm font-bold text-slate-700"
              >
                Tilbake
              </button>
            </div>
          </div>
        ) : (
          <div>
            {isConfirmation && (
              <div
                data-testid="fuel-confirm-banner"
                className="mb-3 flex items-start gap-2 rounded-xl border border-[#D4E2D8] bg-[#EBF1E6] px-3 py-2.5 text-xs leading-relaxed text-[#165D39]"
              >
                <Info size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>
                  Dette oppretter en <strong>ny rapport</strong> til godkjenning. Den endrer ikke
                  tidspunktet på den gamle observasjonen.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fuel-report-country" className={labelCls}>
                  Land
                </label>
                <select
                  id="fuel-report-country"
                  value={country}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className={inputCls}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fuel-report-fuel" className={labelCls}>
                  Drivstoff
                </label>
                <select
                  id="fuel-report-fuel"
                  value={fuel}
                  onChange={(e) => setFuel(e.target.value)}
                  className={inputCls}
                >
                  {FUELS.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-2">
                <label htmlFor="fuel-report-station-select" className={labelCls}>
                  Bensinstasjon
                </label>
                <select
                  id="fuel-report-station-select"
                  value={selectedOption}
                  onChange={(e) => handleSelectChange(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Velg stasjon …</option>
                  {stationOptions.map((opt) => (
                    <option key={`${opt.country}-${opt.name}`} value={opt.name}>
                      {opt.name}
                      {opt.source === "existing" ? " (tidligere rapportert)" : ""}
                    </option>
                  ))}
                  <option value={CUSTOM_STATION}>+ Foreslå ny stasjon / annet sted …</option>
                </select>
              </div>

              {selectedOption === CUSTOM_STATION && (
                <div className="col-span-2">
                  <label htmlFor="fuel-report-station-custom" className={labelCls}>
                    Navn på ny stasjon eller område
                  </label>
                  <input
                    id="fuel-report-station-custom"
                    value={customStation}
                    onChange={(e) => setCustomStation(e.target.value)}
                    placeholder={
                      country === "SE" ? "F.eks. Preem Nordby" : "F.eks. Uno-X Halden"
                    }
                    maxLength={100}
                    className={inputCls}
                  />
                </div>
              )}

              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="fuel-report-price" className={labelCls}>
                  Pris ({currency}/l)
                </label>
                <input
                  id="fuel-report-price"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="F.eks. 18,49"
                  className={inputCls + " tabular-nums"}
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="fuel-report-time" className={labelCls}>
                  Observert
                </label>
                <input
                  id="fuel-report-time"
                  type="datetime-local"
                  value={observedAt}
                  max={localNow()}
                  onChange={(e) => setObservedAt(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="col-span-2">
                <span className={labelCls}>Dokumentasjonsbilde (valgfritt)</span>
                <label className="mt-1 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#D8D2C4] bg-white px-3 py-2 text-xs text-slate-700 focus-within:ring-2 focus-within:ring-[#165D39]">
                  <Camera size={16} className="shrink-0 text-slate-500" aria-hidden="true" />
                  <span className="truncate">
                    {photo ? photo.name : "Legg ved bilde av pristavlen"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                  />
                </label>
                <p className="mt-1.5 text-xs text-slate-600">
                  Bildet er kun synlig for administrator. Tillatt pris: {LIMITS[fuel]} {currency}/l.
                  Alle rapporter kontrolleres før visning.
                </p>
              </div>
            </div>

            {error && (
              <p role="alert" className="mt-3 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={() => send(false)}
              disabled={busy}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#165D39] px-4 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              {isConfirmation ? "Send ny bekreftelse" : "Send inn rapport"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
