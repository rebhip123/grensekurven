import { Image } from "@/components/ui/image";
import {
  RATE_GUIDED_LABEL,
  formatKr,
  rateGuard,
  seToNok,
  offerConditions,
  fmtDate,
} from "@/lib/pricing";
import CategoryIcon from "@/components/CategoryIcon";

export default function OfferRow({ product, obs, rate, onClick }) {
  if (!obs) return null;
  const bundle = Number(obs.min_packages) > 1;
  const perKg = product?.sold_by_weight || obs.price_basis === "unit";
  const amount = formatKr(obs.price).replace(/ kr$/, "");
  // Valutavakten: en kurs som ikke kan brukes gir ingen NOK-verdi.
  const nok = seToNok(obs.price, rate);
  const rateKey = rateGuard(rate).key;
  const conditions = offerConditions(obs);
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-3 text-left transition-colors hover:border-[#ACC9B8]"
    >
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#F1F4EB]">
        {product?.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            className="h-14 w-14"
            fittingType="fill"
          />
        ) : (
          <div
            className="flex h-14 w-14 items-center justify-center"
            aria-label="Mangler produktbilde"
          >
            <CategoryIcon
              category={product?.category}
              size={20}
              className="text-[#165D39]"
            />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-slate-900">
          {product?.name || obs.product_id}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-slate-500">
          {[
            product?.package_label || product?.packageLabel,
            obs.store_name,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {obs.valid_until ? `Til og med ${fmtDate(obs.valid_until)}` : "Gyldighet ukjent"}
        </p>
        {conditions.length > 0 && (
          <p className="mt-0.5 text-[11px] font-medium text-slate-600">
            {conditions.join(" · ")}
          </p>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-bold text-[#165D39]">
          {bundle ? `${obs.min_packages} for ` : ""}
          {amount} SEK{perKg ? "/kg" : ""}
        </p>
        {nok != null && (
          <p className="text-[11px] text-slate-500">
            ≈ {formatKr(nok).replace(/ kr$/, "")} NOK{perKg ? "/kg" : ""}
          </p>
        )}
        {nok != null && rateKey === "guided" && (
          <p className="text-[10px] font-semibold text-amber-800">
            {RATE_GUIDED_LABEL}
          </p>
        )}
      </div>
    </button>
  );
}