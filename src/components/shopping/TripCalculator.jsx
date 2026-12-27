import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { formatKr } from "@/lib/pricing";

// Sammenleggbart turregnskap plassert nederst slik at matbesparelse og kassesum
// alltid står først øverst på handlelisten.
export default function TripCalculator({ confirmedFoodSaving = null }) {
  const [kmRoundTrip, setKmRoundTrip] = useState("180");
  const [consumption, setConsumption] = useState("0,65");
  const [fuelPrice, setFuelPrice] = useState("21,50");
  const [tolls, setTolls] = useState("0");

  const num = (v) => {
    const n = Number(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const liters = (num(kmRoundTrip) / 10) * num(consumption);
  const drivingCost = liters * num(fuelPrice) + num(tolls);
  const net =
    confirmedFoodSaving != null ? confirmedFoodSaving - drivingCost : null;

  return (
    <details
      data-testid="trip-calculator"
      className="group mt-4 rounded-2xl border border-[#E5E0D5] bg-white"
    >
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-bold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
        <span>Drivstoff og turregnskap</span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className="shrink-0 text-[#165D39] transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="space-y-3 border-t border-[#F1EEE6] px-3 pb-3 pt-2.5 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-semibold text-slate-700">
            Tur-retur (km)
            <input
              type="text"
              inputMode="decimal"
              value={kmRoundTrip}
              onChange={(e) => setKmRoundTrip(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E5E0D5] px-2.5 text-sm font-semibold tabular-nums text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Forbruk (l/mil)
            <input
              type="text"
              inputMode="decimal"
              value={consumption}
              onChange={(e) => setConsumption(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E5E0D5] px-2.5 text-sm font-semibold tabular-nums text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Drivstoffpris (kr/l)
            <input
              type="text"
              inputMode="decimal"
              value={fuelPrice}
              onChange={(e) => setFuelPrice(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E5E0D5] px-2.5 text-sm font-semibold tabular-nums text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Bompenger (kr)
            <input
              type="text"
              inputMode="decimal"
              value={tolls}
              onChange={(e) => setTolls(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E5E0D5] px-2.5 text-sm font-semibold tabular-nums text-slate-900"
            />
          </label>
        </div>

        <div className="space-y-1 border-t border-[#F1EEE6] pt-2 tabular-nums">
          <div className="flex justify-between gap-2 text-slate-700">
            <span>Estimert kjørekostnad</span>
            <span className="font-bold text-slate-900">{formatKr(drivingCost)}</span>
          </div>
          <div className="flex justify-between gap-2 text-slate-700">
            <span>Bekreftet matbesparelse</span>
            <span className="font-bold text-[#165D39]">
              {confirmedFoodSaving != null ? formatKr(confirmedFoodSaving) : "Ikke beregnet"}
            </span>
          </div>
          <div className="flex justify-between gap-2 border-t border-[#F1EEE6] pt-1.5 font-bold">
            <span>Netto etter kjøring</span>
            <span className={net == null ? "text-amber-800" : net >= 0 ? "text-[#165D39]" : "text-amber-900"}>
              {net != null ? formatKr(net) : "Uten grunnlag"}
            </span>
          </div>
        </div>
        <p className="text-xs text-slate-600">
          Manuelt estimat adskilt fra matbesparelsen. Beregnes kun mot bekreftet matbesparelse.
        </p>
      </div>
    </details>
  );
}
