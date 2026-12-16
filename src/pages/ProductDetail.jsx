import ColaPacks from "@/components/product/ColaPacks";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Minus, Plus, Check, ExternalLink, ChevronDown, ShoppingCart } from "lucide-react";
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
import { takeProductDraft } from "@/lib/productDraft";
import { guestEntities, GUEST_USER } from "@/lib/guestList";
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
import ProductHero, { ProductImageCredit } from "@/components/product/ProductHero";
import ProductPriceOverview from "@/components/product/ProductPriceOverview";
import FavoriteButton from "@/components/FavoriteButton";
import PriceSide from "@/components/product/PriceSide";
import PriceFeedback from "@/components/product/PriceFeedback";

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
          ).catch(() => ({ items: [] })),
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
      const authenticated = await base44.auth.isAuthenticated();
      const me = authenticated ? await base44.auth.me() : { id: GUEST_USER };
      const entities = authenticated ? base44.entities : guestEntities(base44.entities);
      await addProductToList(entities, {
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
      <section className="mt-2 rounded-xl border border-[#E5E0D5] bg-white p-2.5 sm:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Priser</h2>
          {comparison.unit && (
            <p className="text-sm font-medium text-slate-600">
              Sammenlignes per {comparison.unit}
            </p>
          )}
        </div>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <PriceSide view={seView} />
          <PriceSide view={noView} />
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
    <div className="px-2 pt-2 sm:px-4">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <button type="button" onClick={() => navigate(-1)}
          className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
          <ArrowLeft size={16} aria-hidden="true" /> Tilbake
        </button>
        <FavoriteButton productId={product.id} iconOnly />
      </div>

      <ProductHero product={product} showCredits={false} />
      <ProductPriceOverview
        comparison={comparison}
        relation={relation}
        differences={pairDifferences}
        noProduct={noProduct}
        seProduct={seProduct}
        noView={noView}
        seView={seView}
        selectedId={product.id}
      >
      {/* Antall og legg i handleliste hører sammen med den kompakte prisoversikten. */}
      <div data-testid="product-quick-add" className="mt-2 border-t border-[#E5E0D5] pt-2">
        <p className="mb-1 text-xs font-semibold text-slate-700" data-testid="product-add-country">{product.country === "SE" ? "🇸🇪 Svensk vare" : product.country === "NO" ? "🇳🇴 Norsk vare" : "Valgt vare"} · {product.sold_by_weight ? "Antall kg" : "Hele pakker"}</p>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex shrink-0 items-center rounded-full border border-[#E5E0D5]">
            <button
              type="button"
              aria-label={product.sold_by_weight ? "Færre kg" : "Færre pakker"}
              disabled={qty <= 1 || saving}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-40"
              onClick={() => {
                setQty((v) => Math.max(1, v - 1));
                setAdded(false);
              }}
            >
              <Minus size={18} />
            </button>
            <span data-testid="product-package-quantity" className="min-w-8 text-center text-base font-bold tabular-nums">{qty}<span className="block text-[10px] font-medium leading-none text-slate-600">{product.sold_by_weight ? "kg" : "pk."}</span></span>
            <button
              type="button"
              aria-label={product.sold_by_weight ? "Flere kg" : "Flere pakker"}
              disabled={qty >= 99 || saving}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-40"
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
            className="inline-flex min-h-[48px] min-w-[130px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#165D39] px-2 py-2 text-center text-sm font-bold leading-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {added ? <Check size={16} aria-hidden="true" /> : <ShoppingCart size={16} className="shrink-0" aria-hidden="true" />}
            {saving ? "Lagrer …" : added ? "Lagt til" : "Legg i handleliste"}
          </button>
        </div>
        {product.sold_by_weight && <p className="mt-1 text-xs text-slate-600">Endre ønsket mengde i handlelisten.</p>}
        {other?.id && <Link to={`/produkt/${encodeURIComponent(other.id)}`} className="flex min-h-[44px] items-center justify-end text-xs font-semibold text-[#165D39] underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-[#165D39]">
          {other.country === "SE" ? "Åpne svensk vare" : "Åpne norsk vare"}
        </Link>}
        {actionError && (
          <p className="mt-2 text-xs text-red-700" role="alert">
            {actionError}
          </p>
        )}
      </div>
      </ProductPriceOverview>

      <details data-testid="product-price-details" className="group mt-2 rounded-xl border border-[#E5E0D5] bg-white px-3 pb-1">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] [&::-webkit-details-marker]:hidden">Prisdetaljer og vilkår <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true"/></summary>
        {details}
        <h2 className="mt-3 text-sm font-bold text-slate-800">Kilder og beregning</h2>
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
        <details data-testid="product-price-history" className="group mt-2 border-t border-[#E5E0D5]">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#165D39] [&::-webkit-details-marker]:hidden">
            Dokumenterte priser og tidligere tilbud <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true"/>
          </summary>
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
        </details>
      </details>
      <ColaPacks key={product.id} product={product} rate={rate} />
      <ProductPackOptions options={productPackOptions(product, ranked, rate)} />
      <ProductImageCredit product={product} />
      <PriceFeedback key={product.id} prices={[seInfo.preview, noInfo.preview]} />

      {/* Egen norsk pris, valgfritt felt */}
      {personalAllowed && (
        <details className="mt-2 rounded-xl border border-[#E5E0D5] bg-white px-3">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-[#165D39]">
            Legg inn egen norsk pris
          </summary>
          <label
            htmlFor="personal-no-price"
            className="mt-1 block text-sm font-semibold leading-snug text-slate-700"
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
    </div>
  );
}
