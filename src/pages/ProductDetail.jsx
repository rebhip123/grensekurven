import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Minus, Plus, Check, Info } from "lucide-react";
import PriceStatusBadge from "@/components/PriceStatusBadge";
import {
  priceInfo,
  comparePair,
  perPackagePrice,
  seToNok,
  unitPriceText,
  formatKr,
  priceStatus,
  fmtDate,
  packageText,
  KILDE_LABELS,
  PRICE_TYPE_LABELS,
} from "@/lib/pricing";

function PriceCard({ country, obs, rate, otherStore }) {
  const isSE = country === "SE";
  if (!obs) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D8D2C4] bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
          {isSE ? "Sverige 🇸🇪" : "Norge 🇳🇴"}
        </p>
        <p className="mt-2 text-sm font-semibold text-slate-700">Ingen dokumentert pris</p>
        <p className="mt-1 text-xs text-slate-500">
          {isSE
            ? "Ingen gjeldende svensk pris er hentet for denne varen."
            : "Norske priser kommer når Kassalapp er koblet til."}
        </p>
      </div>
    );
  }
  const perPkg = perPackagePrice(obs);
  const nok = isSE ? seToNok(perPkg, rate?.rate) : perPkg;
  const minPkgs = Number(obs.min_packages) || 1;
  return (
    <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
          {isSE ? "Sverige 🇸🇪" : "Norge 🇳🇴"}
        </p>
        <PriceStatusBadge status={priceStatus(obs)} />
        {otherStore && (
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-800">
            Fra annen butikk
          </span>
        )}
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{formatKr(obs.price)}</p>
      {obs.price_type === "multiprice" && minPkgs > 1 && (
        <p className="text-xs text-slate-500">
          {formatKr(perPkg)} per pakke ({minPkgs} pakker)
        </p>
      )}
      {isSE && nok != null && (
        <p className="text-xs text-slate-500">≈ {formatKr(nok)} i NOK</p>
      )}
      {unitPriceText(obs) && <p className="mt-1 text-xs text-slate-500">{unitPriceText(obs)}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[#F1EEE6] px-2.5 py-1 text-[10px] font-semibold text-slate-600">
          {PRICE_TYPE_LABELS[obs.price_type] || "Pris"}
        </span>
      </div>
      <p className="mt-3 text-[11px] text-slate-400">
        {obs.store_name} · {KILDE_LABELS[obs.source] || obs.source} · {fmtDate(obs.confirmed_at || obs.price_date)}
      </p>
    </div>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const product = await base44.entities.Products.get(id);
        const obs = (await base44.entities.PriceObservations.filter({ product_id: id }, { limit: 200 })).items || [];
        const matches =
          (await base44.entities.ProductMatches.filter(
            { $or: [{ no_product_id: id }, { se_product_id: id }], status: "approved" },
            { limit: 20 }
          )).items || [];
        const otherIds = matches
          .map((m) => (m.no_product_id === id ? m.se_product_id : m.no_product_id))
          .filter(Boolean);
        const others = otherIds.length
          ? (await base44.entities.Products.filter({ id: { $in: otherIds } }, { limit: 20 })).items || []
          : [];
        const otherObs = otherIds.length
          ? (await base44.entities.PriceObservations.filter(
              { product_id: { $in: otherIds }, is_current: true },
              { limit: 200 }
            )).items || []
          : [];
        const rate = (await base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 })).items?.[0] || null;
        if (!cancelled) setData({ product, obs, others, otherObs, rate });
      } catch (e) {
        if (!cancelled) setError("Klarte ikke å laste produktet.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <div className="px-4 pt-6 text-center">
        <p className="text-sm text-slate-700">{error}</p>
        <button onClick={() => navigate(-1)} className="mt-3 text-xs font-bold text-[#165D39]">
          Tilbake
        </button>
      </div>
    );
  }
  if (!data) {
    return <div className="px-4 pt-10 text-center text-xs text-slate-400">Laster…</div>;
  }

  const { product, obs, others, otherObs, rate } = data;
  const other = others[0];
  const noList = product.country === "NO" ? obs : otherObs;
  const seList = product.country === "SE" ? obs : otherObs;
  const noProduct = product.country === "NO" ? product : other;
  const seProduct = product.country === "SE" ? product : other;
  const noInfo = priceInfo(noList, "NO", { packages: qty, rate: rate?.rate });
  const seInfo = priceInfo(seList, "SE", { packages: qty, rate: rate?.rate });
  const cmp = comparePair(noInfo, seInfo, {
    rate: rate?.rate,
    noSize: noProduct ? { qty: noProduct.quantity ?? 1, unit: noProduct.unit } : null,
    seSize: seProduct ? { qty: seProduct.quantity ?? 1, unit: seProduct.unit } : null,
  });
  const allObs = [...obs, ...otherObs];

  const addToList = async () => {
    setSaving(true);
    try {
      const me = await base44.auth.me();
      let lists = (await base44.entities.ShoppingLists.filter({ created_by_id: me.id }, { limit: 1 })).items || [];
      let list = lists[0];
      if (!list) {
        list = await base44.entities.ShoppingLists.create({ name: "Min handleliste", destination_country: "SE" });
      }
      await base44.entities.ShoppingListItems.create({ list_id: list.id, product_id: product.id, quantity: qty });
      setAdded(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 pt-6">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-xs font-semibold text-slate-500">
        <ArrowLeft size={16} /> Tilbake
      </button>

      <div className="mt-3">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{product.name}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {[product.brand, packageText(product), product.category].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="mt-5 space-y-3">
        <PriceCard country="NO" obs={noInfo.obs} rate={rate} otherStore={noInfo.otherStore} />
        <PriceCard country="SE" obs={seInfo.obs} rate={rate} otherStore={seInfo.otherStore} />
      </div>

      {cmp.status === "ok" && !cmp.approx && cmp.savingKr != null && (
        <div className="mt-4 rounded-2xl bg-[#165D39] p-5 text-white">
          {cmp.savingKr > 0 ? (
            <>
              <p className="text-sm font-bold">
                Du sparer {formatKr(cmp.savingKr)} ({cmp.savingPct} %) i Sverige
              </p>
              <p className="mt-1 text-xs text-white/70">
                {cmp.perUnit
                  ? "Pakningsstørrelsene er ulike, så besparelsen er beregnet per " + cmp.perUnit + ". "
                  : ""}
                SEK er omregnet med kurs {rate?.rate} ({rate?.rate_date}) fra Norges Bank.
              </p>
            </>
          ) : (
            <p className="text-sm font-bold">Prisen er like lav eller lavere i Norge</p>
          )}
        </div>
      )}

      {cmp.status === "demo" && (
        <div className="mt-4 rounded-2xl bg-amber-100 p-5">
          <p className="text-sm font-bold text-amber-900">Eksempelberegning – ikke ekte besparelse</p>
          <p className="mt-1 text-xs text-amber-800">
            Minst én av prisene er eksempeldata, ikke ekte butikkpriser.
            {cmp.savingKr != null && (
              <> Forskjellen i eksempelet er {formatKr(cmp.savingKr)}{cmp.savingPct != null ? ` (${cmp.savingPct} %)` : ""}.</>
            )}
          </p>
        </div>
      )}

      {cmp.status === "ok" && cmp.approx && (
        <div className="mt-4 rounded-2xl bg-[#F1EEE6] p-5">
          <p className="text-sm font-bold text-slate-900">Ca. besparelse – basert på eldre priser</p>
          <p className="mt-1 text-xs text-slate-600">
            Minst én av prisene er 8–30 dager gammel, så besparelsen er veiledende.
          </p>
          <p className="mt-2 text-[11px] text-slate-500">
            Norsk pris: {noInfo?.obs ? fmtDate(noInfo.obs.confirmed_at || noInfo.obs.price_date) : "–"} · Svensk
            pris: {seInfo?.obs ? fmtDate(seInfo.obs.confirmed_at || seInfo.obs.price_date) : "–"}
          </p>
        </div>
      )}

      {cmp.status === "missing" && (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3">
          <Info size={14} className="mt-0.5 shrink-0 text-amber-700" />
          <p className="text-[11px] text-amber-800">
            Besparelse vises når prisen er dokumentert i begge land (nyere enn 30 dager). Norske priser mangler til
            Kassalapp-nøkkelen er lagt inn.
          </p>
        </div>
      )}

      {/* Medlemspriser – vises separat, inngår ikke i beregningen */}
      {(noInfo.member || seInfo.member) && (
        <div className="mt-3 rounded-xl bg-[#F1EEE6] px-4 py-3">
          <p className="text-[11px] font-semibold text-slate-700">
            Medlemspris – vises separat og inngår ikke i beregningen
          </p>
          {noInfo.member && (
            <p className="mt-1 text-[11px] text-slate-600">
              🇳🇴 {noInfo.member.store_name}: {formatKr(noInfo.member.price)}
            </p>
          )}
          {seInfo.member && (
            <p className="mt-1 text-[11px] text-slate-600">
              🇸🇪 {seInfo.member.store_name}: {formatKr(seInfo.member.price)}
              {seToNok(perPackagePrice(seInfo.member), rate?.rate) != null
                ? ` (≈ ${formatKr(seToNok(perPackagePrice(seInfo.member), rate?.rate))} i NOK)`
                : ""}
            </p>
          )}
        </div>
      )}

      {/* Alle priser */}
      {allObs.length > 0 && (
        <>
          <h2 className="mt-7 text-sm font-bold text-slate-900">Alle dokumenterte priser</h2>
          <div className="mt-3 space-y-2">
            {allObs
              .slice()
              .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
              .map((o) => (
                <div key={o.id} className="flex items-center gap-3 rounded-xl border border-[#E5E0D5] bg-white px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {o.store_country === "SE" ? "🇸🇪" : "🇳🇴"} {o.store_name}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {PRICE_TYPE_LABELS[o.price_type] || o.price_type} · {fmtDate(o.confirmed_at || o.price_date)}
                    </p>
                  </div>
                  <PriceStatusBadge status={priceStatus(o)} />
                  <p className="text-sm font-bold text-slate-900">{formatKr(o.price)}</p>
                </div>
              ))}
          </div>
        </>
      )}

      {/* Legg i handleliste */}
      <div className="mt-7 rounded-2xl border border-[#E5E0D5] bg-white p-5">
        <p className="text-sm font-bold text-slate-900">Legg i handleliste</p>
        <p className="mt-1 text-xs text-slate-500">Antall hele pakker.</p>
        <div className="mt-3 flex items-center gap-4">
          <div className="flex items-center gap-3 rounded-full border border-[#E5E0D5] px-3 py-2">
            <button onClick={() => setQty((v) => Math.max(1, v - 1))} className="text-slate-600" aria-label="Færre">
              <Minus size={16} />
            </button>
            <span className="min-w-6 text-center text-sm font-bold text-slate-900">{qty}</span>
            <button onClick={() => setQty((v) => Math.min(99, v + 1))} className="text-slate-600" aria-label="Flere">
              <Plus size={16} />
            </button>
          </div>
          <button
            onClick={addToList}
            disabled={saving || added}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#165D39] px-4 py-3 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {added ? (
              <>
                <Check size={14} /> Lagt i handlelisten
              </>
            ) : (
              "Legg i handleliste"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}