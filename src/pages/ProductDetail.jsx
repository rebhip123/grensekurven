import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import {
  ArrowLeft,
  Minus,
  Plus,
  Check,
  Info,
  ExternalLink,
} from "lucide-react";
import PriceStatusBadge from "@/components/PriceStatusBadge";
import {
  priceInfo,
  comparePair,
  perPackagePrice,
  bundlePrice,
  seToNok,
  unitPriceText,
  formatKr,
  priceStatus,
  fmtDate,
  packageText,
  offerConditions,
  KILDE_LABELS,
  PRICE_TYPE_LABELS,
} from "@/lib/pricing";

function PriceCard({ country, info, rate, product }) {
  const obs = info.preview;
  const swedish = country === "SE";
  if (!obs)
    return (
      <div className="rounded-2xl border border-dashed border-[#D8D2C4] bg-white p-5">
        <p className="text-xs font-bold text-slate-500">
          {swedish ? "🇸🇪 Sverige" : "🇳🇴 Norge"}
        </p>
        <p className="mt-2 text-sm font-semibold">Ingen dokumentert pris</p>
        <p className="mt-1 text-xs text-slate-500">
          {swedish
            ? "Vi mangler en gjeldende svensk pris."
            : "Norsk sammenligning er ikke tilgjengelig for denne varen ennå."}
        </p>
      </div>
    );
  const multiple = Number(obs.min_packages) > 1;
  const price = multiple ? bundlePrice(obs) : perPackagePrice(obs);
  const nok = swedish ? seToNok(price, rate?.rate) : null;
  const url = obs.source_url || product?.source_url;
  return (
    <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-500">
          {swedish ? "🇸🇪 Sverige" : "🇳🇴 Norge"}
        </p>
        <PriceStatusBadge status={priceStatus(obs)} />
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
        {multiple ? `${obs.min_packages} for ` : ""}
        {formatKr(price).replace(/ kr$/, "")}{" "}
        <span className="text-base">
          {obs.currency}
          {product?.sold_by_weight ? "/kg" : ""}
        </span>
      </p>
      {nok != null && (
        <p className="mt-1 text-sm text-slate-500">
          ≈ {formatKr(nok).replace(/ kr$/, "")} NOK{multiple ? " totalt" : ""}
        </p>
      )}
      {unitPriceText(obs) && (
        <p className="mt-1 text-xs text-slate-500">{unitPriceText(obs)}</p>
      )}
      {info.guidedAlt && info.guidedAlt.id !== obs.id && (
        <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
          Eldre, billigere veiledende tilbud finnes:{" "}
          {formatKr(perPackagePrice(info.guidedAlt))}{" "}
          {info.guidedAlt.currency || ""} per pakke (ikke bekreftet).
        </p>
      )}
      <p className="mt-3 text-xs font-semibold text-slate-700">
        {obs.store_name} · {PRICE_TYPE_LABELS[obs.price_type] || "Pris"}
      </p>
      {(obs.channel === "online" || ["meny", "oda"].includes(obs.source)) && (
        <p className="mt-1 text-xs text-slate-500">
          Nettpris – lokal butikkpris kan avvike.
        </p>
      )}
      {obs.source === "primat" && !obs.location_verified && (
        <p className="mt-1 text-xs text-slate-500">
          Svensk kjede-/referansepris via Primat – fysisk butikksted er ikke
          verifisert. Dette er ikke en dokumentert pris i en bestemt
          grensebutikk (f.eks. i Strömstad).
        </p>
      )}
      {offerConditions(obs).length > 0 && (
        <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
          {offerConditions(obs).map((condition) => (
            <p key={condition}>{condition}</p>
          ))}
          {!info.obs && (
            <p className="mt-2 font-semibold">
              Tilbudsvilkåret er ikke oppfylt for valgt antall. Prisen inngår
              ikke i beregningen.
            </p>
          )}
        </div>
      )}
      <p className="mt-3 text-[11px] text-slate-500">
        {obs.valid_until
          ? `Tilbud til og med ${fmtDate(obs.valid_until)} · `
          : ""}
        {obs.confirmed_at
          ? `Kontrollert ${fmtDate(obs.confirmed_at)}`
          : "Kontrolldato ukjent"}
      </p>
      <p className="mt-1 text-[10px] text-slate-400">
        {KILDE_LABELS[obs.source] || obs.source}
      </p>
      {url?.startsWith("https://") && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#165D39]"
        >
          Se kilde og vilkår <ExternalLink size={12} />
        </a>
      )}
    </div>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [qty, setQty] = useState(1);
  const [personalPrice, setPersonalPrice] = useState("");
  const [added, setAdded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    setQty(1);
    setPersonalPrice("");
    setAdded(false);
    (async () => {
      try {
        const [product, obsPage, matchPage, ratePage] = await Promise.all([
          base44.entities.Products.get(id),
          base44.entities.PriceObservations.filter(
            { product_id: id },
            { limit: 250 },
          ),
          base44.entities.ProductMatches.filter(
            {
              $or: [{ no_product_id: id }, { se_product_id: id }],
              status: "approved",
            },
            { limit: 20 },
          ),
          base44.entities.ExchangeRates.filter(
            { currency: "SEK" },
            { sort: "-rate_date", limit: 1 },
          ),
        ]);
        const otherIds = [
          ...new Set(
            (matchPage.items || [])
              .map((m) =>
                m.no_product_id === id ? m.se_product_id : m.no_product_id,
              )
              .filter(Boolean),
          ),
        ];
        const [otherProducts, otherPrices] = otherIds.length
          ? await Promise.all([
              base44.entities.Products.filter(
                { id: { $in: otherIds } },
                { limit: 20 },
              ),
              base44.entities.PriceObservations.filter(
                { product_id: { $in: otherIds }, is_current: true },
                { limit: 250 },
              ),
            ])
          : [{ items: [] }, { items: [] }];
        if (!cancelled)
          setData({
            product,
            obs: obsPage.items || [],
            others: otherProducts.items || [],
            otherObs: otherPrices.items || [],
            rate: ratePage.items?.[0] || null,
          });
      } catch {
        if (!cancelled) setError("Klarte ikke å laste varen.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);
  if (error)
    return (
      <div className="px-4 pt-6">
        <p role="alert">{error}</p>
        <button
          onClick={() => navigate(-1)}
          className="mt-3 text-sm text-[#165D39]"
        >
          Tilbake
        </button>
      </div>
    );
  if (!data)
    return (
      <p
        className="px-4 pt-10 text-center text-xs text-slate-400"
        role="status"
      >
        Laster vare …
      </p>
    );
  const { product, obs, others, otherObs, rate } = data;
  const other = others[0];
  // Never attribute another approved SKU's price to the selected counterpart.
  const counterpartPrices = otherObs.filter((o) => o.product_id === other?.id);
  const noProduct = product.country === "NO" ? product : other;
  const seProduct = product.country === "SE" ? product : other;
  const noInfo = priceInfo(
    product.country === "NO" ? obs : counterpartPrices,
    "NO",
    { packages: qty, rate: rate?.rate },
  );
  const seInfo = priceInfo(
    product.country === "SE" ? obs : counterpartPrices,
    "SE",
    { packages: qty, rate: rate?.rate },
  );
  const comparison = comparePair(noInfo, seInfo, {
    noSize: { qty: noProduct?.quantity, unit: noProduct?.unit },
    seSize: { qty: seProduct?.quantity, unit: seProduct?.unit },
    noUncertain: !!noProduct?.package_uncertain,
    seUncertain: !!seProduct?.package_uncertain,
  });
  const ownNoPrice = Number(personalPrice.replace(",", "."));
  const personalAllowed =
    product.country === "SE" &&
    !product.is_variant_group &&
    product.quantity > 0 &&
    !!product.unit;
  const personalValid =
    personalAllowed &&
    Number.isFinite(ownNoPrice) &&
    ownNoPrice > 0 &&
    ownNoPrice < 100000;
  const personalSaving =
    personalValid && seInfo.nok != null ? ownNoPrice - seInfo.nok : null;
  const addToList = async () => {
    setSaving(true);
    setActionError(null);
    try {
      // Handleliste er privat: gjester sendes til innlogging med retur til varen.
      if (!(await base44.auth.isAuthenticated())) {
        base44.auth.redirectToLogin(
          window.location.pathname + window.location.search,
        );
        return;
      }
      const me = await base44.auth.me();
      const lists =
        (
          await base44.entities.ShoppingLists.filter(
            { created_by_id: me.id },
            { limit: 1 },
          )
        ).items || [];
      const list =
        lists[0] ||
        (await base44.entities.ShoppingLists.create({
          name: "Min handleliste",
          destination_country: "SE",
        }));
      const existing = (
        await base44.entities.ShoppingListItems.filter(
          { list_id: list.id, product_id: id },
          { limit: 20 },
        )
      ).items?.find((item) => !item.desired_unit);
      const fields = {
        list_id: list.id,
        product_id: id,
        quantity: Math.min(99, qty + (existing?.quantity || 0)),
        ...(personalValid
          ? {
              personal_no_price: ownNoPrice,
              personal_no_price_recorded_at: new Date().toISOString(),
            }
          : {}),
      };
      if (existing)
        await base44.entities.ShoppingListItems.update(existing.id, fields);
      else await base44.entities.ShoppingListItems.create(fields);
      setAdded(true);
    } catch {
      setActionError("Kunne ikke lagre varen. Prøv igjen.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="px-4 pt-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-xs font-semibold text-slate-500"
      >
        <ArrowLeft size={16} /> Tilbake
      </button>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
        {product.name}
      </h1>
      <p className="mt-1 text-xs text-slate-500">
        {[product.brand, packageText(product)].filter(Boolean).join(" · ")}
      </p>
      {product.variant_description && (
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          {product.variant_description}
        </p>
      )}
      {product.is_variant_group && (
        <p className="mt-2 rounded-xl bg-[#F1EEE6] p-3 text-xs text-slate-600">
          Tilbudet omfatter flere varianter eller størrelser. Kontroller pakken
          i butikken.
        </p>
      )}
      <div className="mt-5 space-y-3">
        {product.country === "SE" ? (
          <>
            <PriceCard
              country="SE"
              info={seInfo}
              rate={rate}
              product={seProduct}
            />
            <PriceCard
              country="NO"
              info={noInfo}
              rate={rate}
              product={noProduct}
            />
          </>
        ) : (
          <>
            <PriceCard
              country="NO"
              info={noInfo}
              rate={rate}
              product={noProduct}
            />
            <PriceCard
              country="SE"
              info={seInfo}
              rate={rate}
              product={seProduct}
            />
          </>
        )}
      </div>
      {["ok", "guided"].includes(comparison.status) &&
        (comparison.savingKr > 0 ? (
          comparison.status === "ok" ? (
            <div className="mt-4 rounded-2xl bg-[#165D39] p-5 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C9DFC0]">
                Du sparer
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight">
                Ca. {formatKr(comparison.savingKr)}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#C9DFC0]">
                {comparison.savingPct} % billigere i Sverige
              </p>
              <p className="mt-2 text-[10px] leading-relaxed text-white/60">
                Kontrollert: Norge {fmtDate(noInfo.obs?.confirmed_at)} ·
                Sverige {fmtDate(seInfo.obs?.confirmed_at)} (
                {comparison.freshness.description.toLowerCase()}). Beregnet{" "}
                {comparison.basisLabel}. Gjelder butikkene og vilkårene over.{" "}
                {rate ? `Kurs fra Norges Bank ${fmtDate(rate.rate_date)}.` : ""}{" "}
                Pant, reise og eventuell valutapåslag kommer i tillegg.
              </p>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-[#E5E0D5] bg-[#F1EEE6] p-5">
              <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
                Veiledende besparelse
              </span>
              <p className="mt-2 text-3xl font-bold tracking-tight text-[#17482E]">
                Ca. {formatKr(comparison.savingKr)}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#45614C]">
                {comparison.savingPct} % billigere i Sverige (veiledende)
              </p>
              <p className="mt-2 text-[10px] leading-relaxed text-[#45614C]/80">
                Kontrollert: Norge {fmtDate(noInfo.obs?.confirmed_at)} ·
                Sverige {fmtDate(seInfo.obs?.confirmed_at)} (
                {comparison.freshness.description.toLowerCase()}). Beregnet{" "}
                {comparison.basisLabel}. Minst én av prisene er eldre enn 7
                dager, så besparelsen er veiledende og inngår ikke i bekreftede
                summer.{" "}
                {rate ? `Kurs fra Norges Bank ${fmtDate(rate.rate_date)}.` : ""}{" "}
                Pant, reise og eventuell valutapåslag kommer i tillegg.
              </p>
            </div>
          )
        ) : (
          <div className="mt-4 rounded-2xl bg-[#EAF0DC] p-5">
            <p className="text-sm font-bold text-[#17482E]">
              Norsk referansepris er like lav eller lavere
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#45614C]">
              Beregnet {comparison.basisLabel}.{" "}
              {rate ? `Kurs fra Norges Bank ${fmtDate(rate.rate_date)}.` : ""}
            </p>
          </div>
        ))}
      {comparison.status === "demo" && comparison.savingKr > 0 && (
        <div className="mt-4 rounded-2xl bg-[#EAF0DC] p-5">
          <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
            Eksempelberegning – ikke ekte butikkpriser
          </span>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#17482E]">
            Ca. {formatKr(comparison.savingKr)}
          </p>
          <p className="mt-1 text-sm font-semibold text-[#45614C]">
            {comparison.savingPct} % billigere i Sverige (eksempel)
          </p>
          <p className="mt-2 text-[10px] leading-relaxed text-[#45614C]/80">
            Kontrollert: Norge {fmtDate(noInfo.obs?.confirmed_at)} · Sverige{" "}
            {fmtDate(seInfo.obs?.confirmed_at)}. Beregnet{" "}
            {comparison.basisLabel}. Minst én av prisene er eksempeldata, ikke
            ekte butikkpriser.
          </p>
        </div>
      )}
      {!["ok", "guided", "demo"].includes(comparison.status) && (
        <div className="mt-4 flex gap-2 rounded-xl bg-[#F1EEE6] p-4">
          <Info size={16} className="shrink-0 text-slate-500" />
          <p className="text-xs leading-relaxed text-slate-600">
            Besparelse vises når varer er godkjent som sammenlignbare, prisene
            er gyldige og nødvendige tilbudsvilkår er oppfylt.
          </p>
        </div>
      )}
      {personalAllowed && (
        <div className="mt-5 rounded-2xl border border-[#E5E0D5] bg-white p-5">
          <label
            htmlFor="personal-no-price"
            className="text-sm font-bold text-slate-900"
          >
            Hva koster samme pakke i din norske butikk?
          </label>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Valgfritt. Bruk samme merke, variant og mengde. Prisen lagres bare i
            din handleliste.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <input
              id="personal-no-price"
              inputMode="decimal"
              value={personalPrice}
              onChange={(e) => {
                setPersonalPrice(e.target.value);
                setAdded(false);
              }}
              placeholder="F.eks. 49,90"
              className="min-w-0 w-36 rounded-xl border border-[#E5E0D5] px-3 py-3 text-sm outline-none focus:border-[#165D39]"
            />
            <span className="text-xs text-slate-500">
              NOK per {product.sold_by_weight ? "kg" : "pakke"}
            </span>
          </div>
          {personalSaving != null && (
            <p className="mt-3 text-xs font-semibold text-[#165D39]">
              Din prisforskjell: {formatKr(Math.abs(personalSaving))}{" "}
              {personalSaving >= 0 ? "lavere" : "høyere"} i Sverige per{" "}
              {product.sold_by_weight ? "kg" : "pakke"}.
            </p>
          )}
        </div>
      )}
      <div className="mt-5 rounded-2xl border border-[#E5E0D5] bg-white p-5">
        <p className="text-sm font-bold">Legg i handleliste</p>
        <p className="mt-1 text-xs text-slate-500">
          {product.sold_by_weight
            ? "Antall kg. Endre ønsket mengde i listen."
            : "Antall hele pakker. Kontroller eventuelle flerkjøpskrav."}
        </p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 rounded-full border border-[#E5E0D5] px-3 py-2">
            <button
              aria-label="Færre pakker"
              onClick={() => {
                setQty((v) => Math.max(1, v - 1));
                setAdded(false);
              }}
            >
              <Minus size={16} />
            </button>
            <span className="min-w-5 text-center text-sm font-bold">{qty}</span>
            <button
              aria-label="Flere pakker"
              onClick={() => {
                setQty((v) => Math.min(99, v + 1));
                setAdded(false);
              }}
            >
              <Plus size={16} />
            </button>
          </div>
          <button
            disabled={saving || added}
            onClick={addToList}
            className="inline-flex items-center gap-2 rounded-full bg-[#165D39] px-5 py-3 text-xs font-bold text-white disabled:opacity-60"
          >
            {added && <Check size={15} />}
            {saving ? "Lagrer …" : added ? "Lagt til" : "Legg til"}
          </button>
        </div>
        {actionError && (
          <p className="mt-3 text-xs text-red-700" role="alert">
            {actionError}
          </p>
        )}
      </div>
      <details className="mt-5 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <summary className="cursor-pointer text-xs font-semibold text-slate-700">
          Dokumenterte priser og tidligere tilbud
        </summary>
        <div className="mt-3 space-y-3">
          {[...obs, ...counterpartPrices].slice(0, 40).map((o) => (
            <div key={o.id} className="border-t border-[#F1EEE6] pt-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold">
                  {o.store_name} · {formatKr(perPackagePrice(o))} {o.currency}{" "}
                  per pakke
                </p>
                <PriceStatusBadge status={priceStatus(o)} />
              </div>
              <p className="mt-1 text-[10px] text-slate-500">
                {PRICE_TYPE_LABELS[o.price_type]} · Kontrollert{" "}
                {fmtDate(o.confirmed_at)}
                {o.valid_until ? ` · Frist ${fmtDate(o.valid_until)}` : ""}
              </p>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}