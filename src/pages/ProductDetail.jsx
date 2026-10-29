import { useEffect, useRef, useState } from "react";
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
import CategoryIcon from "@/components/CategoryIcon";
import { Image } from "@/components/ui/image";
import {
  priceInfo,
  comparePair,
  perPackagePrice,
  bundlePrice,
  seToNok,
  unitPriceText,
  formatUnitPrice,
  unitDiffText,
  formatKr,
  priceStatus,
  fmtDate,
  packageText,
  offerConditions,
  KILDE_LABELS,
  PRICE_TYPE_LABELS,
} from "@/lib/pricing";
import { saveProductDraft, takeProductDraft } from "@/lib/productDraft";
import { claimOnce, releaseOnce } from "@/lib/uiGuards";
import {
  differences,
  resolveRelation,
  withoutBrandDifference,
} from "@/lib/comparisonPreview";
import { pairAssessment } from "@/lib/pairAssessments";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import PairSummary from "@/components/product/PairSummary";

function PriceField({ country, info, rate, product }) {
  const obs = info.preview;
  const swedish = country === "SE";
  if (!obs)
    return (
      <div className="rounded-2xl border border-dashed border-[#D8D2C4] bg-white p-4">
        <p className="text-[11px] font-bold text-slate-500">
          {swedish ? "🇸🇪 Sverige" : "🇳🇴 Norge"}
        </p>
        <p className="mt-1 text-sm font-semibold text-slate-600">
          Ingen dokumentert pris
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {swedish
            ? "Ingen gjeldende svensk pris akkurat nå."
            : "Norsk sammenligning er ikke tilgjengelig for denne varen ennå."}
        </p>
      </div>
    );
  const multiple = Number(obs.min_packages) > 1;
  const price = multiple ? bundlePrice(obs) : perPackagePrice(obs);
  const nok = swedish ? seToNok(price, rate?.rate) : null;
  const conditions = offerConditions(obs);
  return (
    <div className="rounded-2xl border border-[#E5E0D5] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold text-slate-500">
          {swedish ? "🇸🇪 Sverige" : "🇳🇴 Norge"}
        </p>
        <PriceStatusBadge status={priceStatus(obs)} />
      </div>
      <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
        {multiple ? `${obs.min_packages} for ` : ""}
        {formatKr(price).replace(/ kr$/, "")}{" "}
        <span className="text-sm font-bold">
          {obs.currency}
          {product?.sold_by_weight ? "/kg" : ""}
        </span>
      </p>
      {nok != null && (
        <p className="text-[11px] text-slate-500">
          ≈ {formatKr(nok).replace(/ kr$/, "")} NOK{multiple ? " totalt" : ""}
        </p>
      )}
      {unitPriceText(obs) && (
        <p className="mt-0.5 text-[11px] text-slate-500">
          {unitPriceText(obs)}
        </p>
      )}
      <p className="mt-1.5 truncate text-[11px] font-semibold text-slate-700">
        {obs.store_name} · {PRICE_TYPE_LABELS[obs.price_type] || "Pris"}
      </p>
      {(obs.channel === "online" || ["meny", "oda"].includes(obs.source)) && (
        <p className="text-[11px] text-slate-500">
          Nettpris – lokal butikkpris kan avvike.
        </p>
      )}
      {obs.source === "primat" && !obs.location_verified && (
        <p className="text-[11px] font-medium text-slate-600">
          Svensk kjedepris · sted ikke verifisert
        </p>
      )}
      {conditions.length > 0 && (
        <p className="mt-1 text-[11px] font-medium text-amber-800">
          {conditions.join(" · ")}
        </p>
      )}
      {!info.obs && (
        <p className="mt-1 text-[11px] font-semibold text-amber-800">
          Tilbudsvilkåret er ikke oppfylt for valgt antall – prisen inngår ikke
          i beregningen.
        </p>
      )}
      <p className="mt-1 text-[10px] text-slate-400">
        {obs.valid_until ? `Til og med ${fmtDate(obs.valid_until)} · ` : ""}
        {obs.confirmed_at
          ? `Kontrollert ${fmtDate(obs.confirmed_at)}`
          : "Kontrolldato ukjent"}
      </p>
    </div>
  );
}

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
            match: matchPage.items?.[0] || null,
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
  const { product, obs, others, otherObs, rate, match } = data;
  const other = others[0];
  // Never attribute another approved SKU's price to the selected counterpart.
  const counterpartPrices = otherObs.filter((o) => o.product_id === other?.id);
  const noProduct = product.country === "NO" ? product : other;
  const seProduct = product.country === "SE" ? product : other;
  // Vurderingen gjelder selve vareparet, ikke pristypen, og vises uansett
  // hvilken av de to varene som er åpen.
  const relation =
    match && noProduct && seProduct
      ? resolveRelation(pairAssessment(match.id), noProduct, seProduct)
      : null;
  const pairDifferences = relation
    ? withoutBrandDifference(differences(noProduct, seProduct))
    : [];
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
      releaseOnce(submitting);
      setSaving(false);
    }
  };
  const pairInfo = product.country === "NO" ? seInfo : noInfo;
  return (
    <div className="px-4 pt-4">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-xs font-semibold text-slate-500"
      >
        <ArrowLeft size={16} /> Tilbake
      </button>

      {/* Topp: bilde/kategoriikon, navn og pakning */}
      <div className="mt-3 flex items-start gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#F1F4EB]">
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt={product.name}
              className="h-16 w-16"
              fittingType="fit"
            />
          ) : (
            <CategoryIcon
              category={product.category || "other"}
              size={26}
              className="text-[#165D39]"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold leading-tight tracking-tight text-slate-900">
            {product.name}
          </h1>
          <p className="mt-1 text-[11px] text-slate-500">
            {[product.brand, packageText(product)].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      {product.is_variant_group && (
        <p className="mt-3 rounded-xl bg-[#F1EEE6] px-3 py-2 text-[11px] text-slate-600">
          Tilbudet omfatter flere varianter eller størrelser. Kontroller pakken
          i butikken.
        </p>
      )}

      {/* Vareparet: begge varer med merke, navn og pakning */}
      <PairSummary
        relation={relation}
        noProduct={noProduct}
        seProduct={seProduct}
        differences={pairDifferences}
      />

      {/* To kompakte prisfelt */}
      <div className="mt-4 space-y-3">
        {product.country === "SE" ? (
          <>
            <PriceField
              country="SE"
              info={seInfo}
              rate={rate}
              product={seProduct}
            />
            <PriceField
              country="NO"
              info={noInfo}
              rate={rate}
              product={noProduct}
            />
          </>
        ) : (
          <>
            <PriceField
              country="NO"
              info={noInfo}
              rate={rate}
              product={noProduct}
            />
            <PriceField
              country="SE"
              info={seInfo}
              rate={rate}
              product={seProduct}
            />
          </>
        )}
      </div>

      {/* Antall og legg i handleliste, tidlig */}
      <div className="mt-4 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <div className="flex items-center justify-between gap-3">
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
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#165D39] px-5 py-3 text-xs font-bold text-white disabled:opacity-60"
          >
            {added && <Check size={15} />}
            {saving ? "Lagrer …" : added ? "Lagt til" : "Legg i handleliste"}
          </button>
        </div>
        <p className="mt-2 text-[10px] text-slate-500">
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

      {/* Besparelse */}
      {["ok", "guided"].includes(comparison.status) &&
        (comparison.savingKr > 0 ? (
          comparison.status === "ok" ? (
            <div className="mt-4 rounded-2xl bg-[#165D39] p-4 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C9DFC0]">
                {relation?.kind === "similar"
                  ? "Ca. prisforskjell"
                  : "Du sparer"}
              </p>
              <p className="mt-1 text-xl font-bold leading-snug tracking-tight">
                {unitDiffText(comparison)}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#C9DFC0]">
                Norge {formatUnitPrice(comparison.noUnitNok, comparison.unit)} ·
                Sverige{" "}
                {formatUnitPrice(comparison.seUnitNok, comparison.unit, {
                  approximate: true,
                })}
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
            <div className="mt-4 rounded-2xl border border-[#E5E0D5] bg-[#F1EEE6] p-4">
              <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
                Veiledende besparelse
              </span>
              <p className="mt-2 text-xl font-bold leading-snug tracking-tight text-[#17482E]">
                {unitDiffText(comparison)}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#45614C]">
                Norge {formatUnitPrice(comparison.noUnitNok, comparison.unit)} ·
                Sverige{" "}
                {formatUnitPrice(comparison.seUnitNok, comparison.unit, {
                  approximate: true,
                })}{" "}
                (veiledende)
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
          <div className="mt-4 rounded-2xl bg-[#EAF0DC] p-4">
            <p className="text-sm font-bold text-[#17482E]">
              {unitDiffText(comparison)}
            </p>
            <p className="mt-1 text-[11px] text-[#45614C]">
              Norge {formatUnitPrice(comparison.noUnitNok, comparison.unit)} ·
              Sverige{" "}
              {formatUnitPrice(comparison.seUnitNok, comparison.unit, {
                approximate: true,
              })}
              . Beregnet {comparison.basisLabel}.{" "}
              {rate ? `Kurs fra Norges Bank ${fmtDate(rate.rate_date)}.` : ""}
            </p>
          </div>
        ))}
      {comparison.status === "demo" && comparison.savingKr > 0 && (
        <div className="mt-4 rounded-2xl bg-[#EAF0DC] p-4">
          <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
            Eksempelberegning – ikke ekte butikkpriser
          </span>
          <p className="mt-2 text-xl font-bold leading-snug tracking-tight text-[#17482E]">
            {unitDiffText(comparison)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#45614C]">
            Norge {formatUnitPrice(comparison.noUnitNok, comparison.unit)} ·
            Sverige{" "}
            {formatUnitPrice(comparison.seUnitNok, comparison.unit, {
              approximate: true,
            })}{" "}
            (eksempel)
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
          <p className="text-[11px] leading-relaxed text-slate-600">
            Besparelse vises når varer er godkjent som sammenlignbare, prisene
            er gyldige og nødvendige tilbudsvilkår er oppfylt.
          </p>
        </div>
      )}

      {/* Egen norsk pris, valgfritt felt */}
      {personalAllowed && (
        <details className="mt-4 rounded-2xl border border-[#E5E0D5] bg-white p-4">
          <summary className="cursor-pointer text-xs font-bold text-slate-700">
            Legg inn egen norsk pris
          </summary>
          <label
            htmlFor="personal-no-price"
            className="mt-3 block text-[11px] font-semibold text-slate-600"
          >
            Hva koster samme pakke i din norske butikk?
          </label>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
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
            <span className="text-[11px] text-slate-500">
              NOK per {product.sold_by_weight ? "kg" : "pakke"}
            </span>
          </div>
          {personalSaving != null && (
            <p className="mt-3 text-[11px] font-semibold text-[#165D39]">
              Din prisforskjell: {formatKr(Math.abs(personalSaving))}{" "}
              {personalSaving >= 0 ? "lavere" : "høyere"} i Sverige per{" "}
              {product.sold_by_weight ? "kg" : "pakke"}.
            </p>
          )}
        </details>
      )}

      {/* Utdypende forklaringer */}
      <details className="mt-4 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <summary className="cursor-pointer text-xs font-bold text-slate-700">
          Kilde og vilkår
        </summary>
        <div className="mt-3 space-y-2 text-[11px] leading-relaxed text-slate-500">
          {product.variant_description && <p>{product.variant_description}</p>}
          {[noInfo, seInfo].map(
            (info, i) =>
              info.guidedAlt &&
              info.guidedAlt.id !== info.preview?.id && (
                <p key={i}>
                  Eldre, billigere veiledende tilbud finnes:{" "}
                  {formatKr(perPackagePrice(info.guidedAlt))}{" "}
                  {info.guidedAlt.currency || ""} per pakke (ikke bekreftet).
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
              {formatKr(noInfo.nok)} per pakke (
              {packageText(noProduct) || "ukjent pakning"}) ={" "}
              {formatUnitPrice(comparison.noUnitNok, comparison.unit)}; svensk
              pris {formatKr(seInfo.nok)} per pakke omregnet til NOK (
              {packageText(seProduct) || "ukjent pakning"}) ={" "}
              {formatUnitPrice(comparison.seUnitNok, comparison.unit, {
                approximate: true,
              })}
              . Forskjellen gjelder {comparison.basisLabel}, og reise, pant og
              eventuelt valutapåslag kommer i tillegg.
            </p>
          )}
          {rate && (
            <p>
              Kurs fra Norges Bank {fmtDate(rate.rate_date)}: 100 SEK ={" "}
              {rate.rate} NOK.
            </p>
          )}
        </div>
        <div className="mt-3">
          <p className="text-xs font-semibold text-slate-700">
            Dokumenterte priser og tidligere tilbud
          </p>
          <div className="mt-2 space-y-3">
            {[...obs, ...counterpartPrices].slice(0, 40).map((o) => (
              <div key={o.id} className="border-t border-[#F1EEE6] pt-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold">
                    {o.store_name} · {formatKr(perPackagePrice(o))}{" "}
                    {o.currency} per pakke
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
        </div>
      </details>
    </div>
  );
}