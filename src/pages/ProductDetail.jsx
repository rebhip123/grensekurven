import { colaPack, colaLabel } from "@/lib/colaPacks";
import { unitDiffText } from "@/lib/pricing";
import ColaPacks from "@/components/product/ColaPacks";
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Minus, Plus, Check, ExternalLink } from "lucide-react";
import PriceStatusBadge from "@/components/PriceStatusBadge";
import {
  priceInfo,
  comparePair,
  perPackagePrice,
  formatUnitPrice,
  formatKr,
  priceStatus,
  fmtDate,
  packageText,
  reservePrice,
  KILDE_LABELS,
  PRICE_TYPE_LABELS,
  rateStatusLine,
} from "@/lib/pricing";
import {
  amountBasisLabel,
  priceListAmount,
  sidePriceView,
} from "@/lib/productSideView";
import { saveProductDraft, takeProductDraft } from "@/lib/productDraft";
import { rankProductCounterparts } from "@/lib/productCounterparts";
import { loadAll } from "@/lib/comparisonPagination";
import { productPackOptions } from "@/lib/productPackOptions";
import ProductPackOptions from "@/components/product/ProductPackOptions";
import { addProductToList } from "@/lib/listSave";
import { claimOnce, releaseOnce } from "@/lib/uiGuards";
import {
  differences,
  resolveRelation,
  withoutBrandDifference,
} from "@/lib/comparisonPreview";
import { pairAssessment } from "@/lib/pairAssessments";
import { reviewedMeatDifference } from "@/lib/productDifferences";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import PairSummary from "@/components/product/PairSummary";
import ComparisonSaving from "@/components/product/ComparisonSaving";
import ProductHero from "@/components/product/ProductHero";
import PriceSide from "@/components/product/PriceSide";

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  // Utløpte tilbud revurderes når fanen blir aktiv igjen, uten ny henting.
  useTabActiveTick();
  const [data, setData] = useState(null);
  const [qty, setQty] = useState(1);
  const [personalPrice, setPersonalPrice] = useState("");
  const [added, setAdded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  // Settes synkront, så et raskt dobbeltklikk ikke rekker å lagre varen to ganger.
  const submitting = useRef(false);
  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    setAdded(false);
    // Etter innlogging: gjenopprett antall og egen pris brukeren hadde skrevet.
    const draft = takeProductDraft(id);
    setQty(draft?.qty || 1);
    setPersonalPrice(draft?.personalPrice || "");
    (async () => {
      try {
        const [product, obs, matches, ratePage] = await Promise.all([
          base44.entities.Products.get(id),
          loadAll(base44.entities.PriceObservations,
            { product_id: id },
            { limit: 250 },
          ),
          loadAll(base44.entities.ProductMatches,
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
            matches
              .map((m) =>
                m.no_product_id === id ? m.se_product_id : m.no_product_id,
              )
              .filter(Boolean),
          ),
        ];
        const [otherProducts, otherPrices] = otherIds.length
          ? await Promise.all([
              loadAll(base44.entities.Products,
                { id: { $in: otherIds } },
                { limit: 20 },
              ),
              loadAll(base44.entities.PriceObservations,
                { product_id: { $in: otherIds }, is_current: true },
                { limit: 250 },
              ),
            ])
          : [[], []];
        if (!cancelled)
          setData({
            product,
            obs,
            others: otherProducts,
            otherObs: otherPrices,
            matches,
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
  const { product, obs, rate } = data;
  const ranked = rankProductCounterparts({ ...data, packages: qty });
  const selected = ranked[0];
  const other = selected?.other;
  const match = selected?.match;
  const counterpartPrices = selected?.counterpartPrices || [];
  const noProduct = product.country === "NO" ? product : other;
  const seProduct = product.country === "SE" ? product : other;
  // Vurderingen gjelder selve vareparet, ikke pristypen, og vises uansett
  // hvilken av de to varene som er åpen.
  const relation =
    match && noProduct && seProduct
      ? resolveRelation(pairAssessment(match.id), noProduct, seProduct)
      : null;
  const pairDifferences = relation
    ? [...withoutBrandDifference(differences(noProduct, seProduct)), reviewedMeatDifference(noProduct, seProduct)].filter(Boolean)
    : [];
  const noInfo = priceInfo(
    product.country === "NO" ? obs : counterpartPrices,
    "NO",
    { packages: product.country === "NO" ? qty : selected?.otherPackages ?? 1, rate },
  );
  const seInfo = priceInfo(
    product.country === "SE" ? obs : counterpartPrices,
    "SE",
    { packages: product.country === "SE" ? qty : selected?.otherPackages ?? 1, rate },
  );
  const comparison = comparePair(noInfo, seInfo, {
    rate,
    noSize: { qty: noProduct?.quantity, unit: noProduct?.unit },
    seSize: { qty: seProduct?.quantity, unit: seProduct?.unit },
    noUncertain: !!(noProduct?.package_uncertain || noProduct?.is_variant_group),
    seUncertain: !!(seProduct?.package_uncertain || seProduct?.is_variant_group),
  });
  // Prisvelgeren avgjør grunnlaget. En pris den avviser, vises som
  // reservepris med forklaring – aldri i en beregning.
  const noReserve = noInfo.obs
    ? null
    : reservePrice(product.country === "NO" ? obs : counterpartPrices, "NO");
  const seReserve = seInfo.obs
    ? null
    : reservePrice(product.country === "SE" ? obs : counterpartPrices, "SE");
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
    if (!claimOnce(submitting)) return;
    setSaving(true);
    setActionError(null);
    try {
      // Handleliste er privat: gjester sendes til innlogging med retur til varen.
      if (!(await base44.auth.isAuthenticated())) {
        // Ta vare på antall og egen pris gjennom innloggingsrunden.
        saveProductDraft(id, { qty, personalPrice });
        base44.auth.redirectToLogin(
          window.location.pathname + window.location.search,
        );
        return;
      }
      const me = await base44.auth.me();
      // Samme felles lagringsflyt som forsiden bruker, med sidens antall og
      // brukerens egen norske pris. Egen liste, eksisterende rad og taket på
      // 99 pakker følger de samme reglene på begge flater.
      await addProductToList(base44.entities, {
        userId: me.id,
        productId: id,
        packages: qty,
        personalPrice: personalValid ? ownNoPrice : null,
      });
      setAdded(true);
    } catch {
      setActionError("Kunne ikke lagre varen. Prøv igjen.");
    } finally {
      releaseOnce(submitting);
      setSaving(false);
    }
  };
  // Prisfeltene bruker samme visning som Matvarer: dokumentert enhetspris i NOK,
  // «ca.» på svensk omregning, og beløpet i prisens egen valuta når prisen ikke
  // kan brukes som grunnlag.
  const noView = sidePriceView({
    label: "🇳🇴 Norge",
    country: "NO",
    info: noInfo,
    reserve: noReserve,
    product: noProduct,
    rate,
  });
  const seView = sidePriceView({
    label: "🇸🇪 Sverige",
    country: "SE",
    info: seInfo,
    reserve: seReserve,
    product: seProduct,
    rate,
  });
  const noPack = colaPack(noProduct);
  const sePack = colaPack(seProduct);
  // Only uncomplicated, confirmed regular comparisons use the compact panel.
  // Other cases keep the complete price and warning layout visible.
  const compact = relation && noProduct && seProduct &&
    [noProduct, seProduct].every(p => !p.is_demo && !p.is_sample && !p.package_uncertain && !p.is_variant_group) &&
    comparison.status === "ok" && comparison.unit &&
    [noView, seView].every(v => v.unitText && !v.statusText && !v.notice && !v.foreignNote && !v.basisNote && !v.noNokNote && !v.priceTypeLine) &&
    [noInfo, seInfo].every(({ obs }) => obs?.price_type === "regular" &&
      obs.price_basis === "package" && Number(obs.min_packages ?? 1) === 1 && !obs.is_demo && !obs.is_sample &&
      !obs.membership_required && !obs.max_packages && !obs.conditions);
  const details = (
    <>
      {/* Vareparet: begge varer med merke, navn og pakning */}
      <PairSummary
        relation={relation}
        noProduct={noProduct}
        seProduct={seProduct}
        differences={pairDifferences}
      />

      {/* Norge og Sverige side ved side, med én fremhevet prisforskjell */}
      <section className="mt-4 rounded-3xl border border-[#E5E0D5] bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Priser</h2>
          {comparison.unit && (
            <p className="text-sm font-medium text-slate-600">
              Sammenlignes per {comparison.unit}
            </p>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <PriceSide view={noView} />
          <PriceSide view={seView} />
        </div>
        {!other && (
          <p className="mt-3 break-words text-[15px] font-semibold leading-snug text-amber-800">
            {product.country === "SE"
              ? "Norsk sammenligningspris mangler"
              : "Svensk sammenligningspris mangler"}
          </p>
        )}
        <ComparisonSaving
          comparison={comparison}
          noInfo={noInfo}
          seInfo={seInfo}
          relation={relation}
          rate={rate}
        />
      </section>

    </>
  );
  return (
    <div className="px-3 pt-2 sm:px-4">
      <button
        onClick={() => navigate(-1)}
        className="flex min-h-[44px] items-center gap-1 text-sm font-semibold text-slate-600"
      >
        <ArrowLeft size={16} /> Tilbake
      </button>

      {/* Topp: bilde/kategoriikon, navn, merke og pakning */}
      <ProductHero product={product} />
      <ColaPacks key={product.id} product={product} rate={rate} />

      {compact ? (
        <section className="mt-3 rounded-2xl border bg-white p-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            {[[noView, noPack, noProduct], [seView, sePack, seProduct]].map(([view, pack, item]) => (
              <div key={view.label} className="min-w-0 break-words">
                <strong>{view.label}</strong>
                <div className="mt-1 flex items-start gap-1.5">
                  <div className="min-w-0">
                    <p className="font-semibold">{item.name}</p>
                    <p>{item.brand}</p>
                    <p>{pack && !pack.shared ? colaLabel(pack) : packageText(item)}</p>
                  </div>
                </div>
                <p className="mt-1 font-bold">{view.unitText}</p>
                <p>{view.amountText}{view.amountSuffix}</p>
                {view.original && <p className="text-slate-600">{view.original}</p>}
                <p className="text-slate-600">{view.sourceLine}</p>
                {view.dateLine && !view.dateLine.startsWith("Kontrollert ") && <p>{view.dateLine}</p>}
                {view.conditions.length > 0 && <p className="text-amber-800">{view.conditions.join(" · ")}</p>}
                {view.alternative && <p className="text-amber-800">{view.alternative}</p>}
              </div>
            ))}
          </div>
          <p className="mt-2 rounded-xl bg-emerald-50 p-2 font-bold text-emerald-900">
            {unitDiffText(comparison)}
          </p>
          <p className="mt-1 text-sm">{relation.label}{pairDifferences.length > 0 ? " · " + pairDifferences.join(" · ") : ""}</p>
          <p className="text-xs text-slate-600">Uten pant, reise og eventuelt valutapåslag.</p>
          <details>
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-[#165D39]">Se prisdetaljer</summary>
            {details}
          </details>
        </section>
      ) : details}

      {/* Antall og legg i handleliste, tidlig */}
      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 rounded-full border border-[#E5E0D5] px-2 py-1">
            <button
              type="button"
              aria-label="Færre pakker"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-700"
              onClick={() => {
                setQty((v) => Math.max(1, v - 1));
                setAdded(false);
              }}
            >
              <Minus size={18} />
            </button>
            <span className="min-w-6 text-center text-base font-bold">{qty}</span>
            <button
              type="button"
              aria-label="Flere pakker"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-700"
              onClick={() => {
                setQty((v) => Math.min(99, v + 1));
                setAdded(false);
              }}
            >
              <Plus size={18} />
            </button>
          </div>
          <button
            type="button"
            disabled={saving || added}
            onClick={addToList}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[#165D39] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {added && <Check size={16} />}
            {saving ? "Lagrer …" : added ? "Lagt til" : "Legg i handleliste"}
          </button>
        </div>
        <p className="mt-2 text-sm leading-snug text-slate-600">
          {product.sold_by_weight
            ? "Antall kg. Endre ønsket mengde i listen."
            : "Antall hele pakker. Kontroller eventuelle flerkjøpskrav."}
        </p>
        {actionError && (
          <p className="mt-2 text-xs text-red-700" role="alert">
            {actionError}
          </p>
        )}
      </div>

      <ProductPackOptions options={productPackOptions(product, ranked, rate)} />

      {/* Egen norsk pris, valgfritt felt */}
      {personalAllowed && (
        <details className="mt-4 rounded-3xl border border-[#E5E0D5] bg-white p-4">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-slate-700">
            Legg inn egen norsk pris
          </summary>
          <label
            htmlFor="personal-no-price"
            className="mt-3 block text-sm font-semibold leading-snug text-slate-700"
          >
            Hva koster samme pakke i din norske butikk?
          </label>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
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
            <span className="text-sm leading-snug text-slate-600">
              NOK per {product.sold_by_weight ? "kg" : "pakke"}
            </span>
          </div>
          {personalSaving != null && (
            <p className="mt-3 text-sm font-semibold leading-snug text-[#165D39]">
              Din prisforskjell: {formatKr(Math.abs(personalSaving))}{" "}
              {personalSaving >= 0 ? "lavere" : "høyere"} i Sverige per{" "}
              {product.sold_by_weight ? "kg" : "pakke"}.
            </p>
          )}
        </details>
      )}

      {/* Utdypende forklaringer */}
      <details className="mt-4 rounded-3xl border border-[#E5E0D5] bg-white p-4">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-slate-700">
          Kilde og vilkår
        </summary>
        <div className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
          {product.variant_description && <p>{product.variant_description}</p>}
          {[noInfo, seInfo].map(
            (info, i) =>
              info.guidedAlt &&
              info.guidedAlt.id !== info.preview?.id && (
                <p key={i}>
                  Eldre, billigere veiledende tilbud finnes:{" "}
                  {formatKr(perPackagePrice(info.guidedAlt))}{" "}
                  {info.guidedAlt.currency || ""}{" "}
                  {amountBasisLabel(
                    info.guidedAlt,
                    i === 0 ? noProduct : seProduct,
                  )}{" "}
                  (ikke bekreftet).
                </p>
              ),
          )}
          {[noInfo, seInfo].map(
            (info, i) =>
              info.preview?.source === "primat" &&
              !info.preview.location_verified && (
                <p key={`primat-${i}`}>
                  Svensk kjede-/referansepris via Primat – fysisk butikksted er
                  ikke verifisert. Dette er ikke en dokumentert pris i en
                  bestemt grensebutikk (f.eks. i Strömstad).
                </p>
              ),
          )}
          {[noInfo, seInfo].map(
            (info, i) =>
              info.preview &&
              (info.preview.channel === "online" ||
                ["meny", "oda"].includes(info.preview.source)) && (
                <p key={`nett-${i}`}>
                  Nettpris – gjelder oppgitt nettbutikk og kan avvike fra
                  lokale fysiske butikkpriser.
                </p>
              ),
          )}
          {[noInfo, seInfo].map(
            (info, i) =>
              info.preview?.is_demo && (
                <p key={`demo-${i}`}>
                  Minst én av prisene er eksempeldata, ikke ekte butikkpriser.
                </p>
              ),
          )}
          {[noInfo, seInfo].map(
            (info, i) =>
              info.preview?.source && (
                <p key={`kilde-${i}`}>
                  Kilde:{" "}
                  {KILDE_LABELS[info.preview.source] || info.preview.source}
                  {info.preview.source_url?.startsWith("https://") && (
                    <>
                      {" · "}
                      <a
                        href={info.preview.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#165D39]"
                      >
                        Se kilde og vilkår <ExternalLink size={11} />
                      </a>
                    </>
                  )}
                </p>
              ),
          )}
          {relation && (
            <p>
              GTIN: Norge {noProduct?.barcode || "ikke oppgitt"} · Sverige{" "}
              {seProduct?.barcode || "ikke oppgitt"}.
            </p>
          )}
          {Number.isFinite(comparison.savingKr) && noInfo.nok != null && seInfo.nok != null && (
            <p>
              Slik er prisforskjellen beregnet: norsk pris{" "}
              {formatKr(noInfo.nok)}{" "}
              {amountBasisLabel(noInfo.obs, noProduct)} (
              {packageText(noProduct) || "ukjent pakning"}) ={" "}
              {formatUnitPrice(comparison.noUnitNok, comparison.unit)}; svensk
              pris {formatKr(seInfo.nok)}{" "}
              {amountBasisLabel(seInfo.obs, seProduct)} omregnet til NOK (
              {packageText(seProduct) || "ukjent pakning"}) ={" "}
              {formatUnitPrice(comparison.seUnitNok, comparison.unit, {
                approximate: true,
              })}
              . Forskjellen gjelder {comparison.basisLabel}, og reise, pant og
              eventuelt valutapåslag kommer i tillegg.
            </p>
          )}
          <p>{rateStatusLine(rate)}</p>
        </div>
        <div className="mt-3">
          <p className="text-sm font-semibold text-slate-700">
            Dokumenterte priser og tidligere tilbud
          </p>
          <div className="mt-2 space-y-3">
            {[...obs, ...counterpartPrices].slice(0, 40).map((o) => (
              <div key={o.id} className="border-t border-[#F1EEE6] pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 break-words text-sm font-semibold leading-snug">
                    {o.store_name} ·{" "}
                    {priceListAmount(o, o.product_id === id ? product : other)}
                  </p>
                  <PriceStatusBadge status={priceStatus(o)} />
                </div>
                <p className="mt-1 text-[13px] leading-snug text-slate-500">
                  {PRICE_TYPE_LABELS[o.price_type]} · Kontrollert{" "}
                  {fmtDate(o.confirmed_at)}
                  {o.valid_until ? ` · Frist ${fmtDate(o.valid_until)}` : ""}
                </p>
              </div>
            ))}
          </div>
        </div>
      </details>
    </div>
  );
}
