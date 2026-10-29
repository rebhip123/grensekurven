import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, AlertTriangle, Info, Database } from "lucide-react";
import {
  formatKr,
  seToNok,
  PRICE_TYPE_LABELS,
  KILDE_LABELS,
  campaignStatus,
  perPackagePrice,
  offerConditions,
} from "@/lib/pricing";
import ControlledPairs from "@/components/ControlledPairs";
import ComparisonPreview from "@/components/comparison/ComparisonPreview";

const fmtDateTime = (iso) => {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return d.toLocaleString("nb-NO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const fmtDay = (iso) => {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return d.toLocaleDateString("nb-NO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function pickCurrentObs(obsList, productId, preferType) {
  const all = obsList.filter((o) => o.product_id === productId && o.is_current);
  const regular = all.find((o) => o.price_type === (preferType || "regular"));
  return (
    regular || all.find((o) => o.price_type === "regular") || all[0] || null
  );
}

function PriceCell({ obs, rate, valutaNote }) {
  if (!obs) return <span className="text-slate-400">Ingen pris</span>;
  const packagePrice = perPackagePrice(obs);
  const nok =
    obs.currency === "SEK" ? seToNok(packagePrice, rate?.rate) : packagePrice;
  return (
    <div>
      <div className="font-bold text-slate-900">
        {formatKr(packagePrice, 2)} {obs.currency} per pakke
        {obs.currency === "SEK" && nok != null && (
          <span className="ml-2 text-xs font-medium text-slate-500">
            ≈ {formatKr(nok, 2)} NOK
          </span>
        )}
      </div>
      <div className="text-xs text-slate-500">
        {obs.unit_price != null &&
          `${formatKr(obs.unit_price, 2)}/${obs.unit_price_unit || "stk"} · `}
        {PRICE_TYPE_LABELS[obs.price_type] || obs.price_type}
        {valutaNote && valutaNote !== obs.currency
          ? ` · omregnet med Norges Bank-kurs ${valutaNote}`
          : ""}
      </div>
    </div>
  );
}

export default function PriceTest() {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        if (me?.role !== "admin") return;
        setIsAdmin(true);

        const [rateRes, products, obsAll, matches, logs] = await Promise.all([
          base44.entities.ExchangeRates.list({ sort: "-rate_date", limit: 1 }),
          base44.entities.Products.list({ limit: 1000 }),
          base44.entities.PriceObservations.list({ limit: 1000 }),
          base44.entities.ProductMatches.list({ limit: 1000 }),
          base44.entities.SyncLogs.list({ sort: "-created_date", limit: 40 }),
        ]);
        const rate = rateRes.items?.[0] || null;
        const prodById = Object.fromEntries(
          (products.items || []).map((p) => [p.id, p]),
        );
        const currentObs = (obsAll.items || []).filter(
          (o) => o.is_current && campaignStatus(o) === "active",
        );
        const obsByProduct = {};
        for (const o of currentObs)
          (obsByProduct[o.product_id] = obsByProduct[o.product_id] || []).push(
            o,
          );

        const sourceCounts = {};
        for (const p of products.items || [])
          sourceCounts[p.source] = (sourceCounts[p.source] || 0) + 1;

        const isReal = (p) => p && !p.is_demo;
        const realMatches = (matches.items || []).filter(
          (m) =>
            isReal(prodById[m.no_product_id]) &&
            isReal(prodById[m.se_product_id]),
        );
        const approved = realMatches.filter((m) => m.status === "approved");
        const pending = realMatches.filter((m) => m.status === "pending");

        const approvedPairs = approved
          .map((m) => ({
            match: m,
            noP: prodById[m.no_product_id],
            seP: prodById[m.se_product_id],
            noObs: pickCurrentObs(currentObs, m.no_product_id),
            seObs: pickCurrentObs(currentObs, m.se_product_id),
          }))
          .filter((r) => r.noObs && r.seObs);

        const pendingSuggestions = pending
          .map((m) => ({
            match: m,
            noP: prodById[m.no_product_id],
            seP: prodById[m.se_product_id],
            noObs: pickCurrentObs(currentObs, m.no_product_id),
            seObs: pickCurrentObs(currentObs, m.se_product_id),
          }))
          .filter(
            (r) =>
              r.noP &&
              r.seP &&
              !(r.match.notes || "").startsWith("Kontrollert par"),
          );

        const seSample = currentObs
          .filter((o) => o.store_country === "SE" && !o.is_demo)
          .sort((a, b) =>
            (a.store_name || "").localeCompare(b.store_name || ""),
          )
          .slice(0, 15);
        const noSample = currentObs
          .filter((o) => o.source === "meny" && !o.is_demo)
          .sort((a, b) =>
            (a.store_name || "").localeCompare(b.store_name || ""),
          )
          .slice(0, 15);

        const lastMeny =
          (logs.items || []).find((l) => l.source === "meny") || null;
        const lastPrimat =
          (logs.items || []).find((l) => l.source === "primat") || null;

        setData({
          rate,
          sourceCounts,
          obsNo: currentObs.filter((o) => o.source === "meny" && !o.is_demo)
            .length,
          obsSe: currentObs.filter(
            (o) => o.store_country === "SE" && !o.is_demo,
          ).length,
          approvedPairs,
          pendingSuggestions,
          seSample,
          noSample,
          lastMeny,
          lastPrimat,
        });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-[#165D39]" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <p className="py-20 text-center text-slate-500">Kun for administrator.</p>
    );
  }
  if (!data) return null;

  const {
    rate,
    sourceCounts,
    obsNo,
    obsSe,
    approvedPairs,
    pendingSuggestions,
    seSample,
    noSample,
    lastMeny,
    lastPrimat,
  } = data;

  return (
    <div className="py-6">
      <div className="flex items-center gap-2">
        <Database className="h-5 w-5 text-[#165D39]" />
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Pristest
        </h1>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Databasebasert testvisning med ekte lagrede priser. Kurs:{" "}
        {rate
          ? `${formatKr(rate.rate)} per 100 SEK (${fmtDay(rate.rate_date)}, Norges Bank)`
          : "mangler"}
        .
      </p>

      {/* Statuskort */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E5E0D5] bg-white p-3">
          <p className="text-xs text-slate-500">Norske varer (MENY)</p>
          <p className="text-xl font-bold text-slate-900">
            {sourceCounts.meny || 0}
          </p>
          <p className="text-xs text-slate-500">{obsNo} prisobservasjoner</p>
        </div>
        <div className="rounded-xl border border-[#E5E0D5] bg-white p-3">
          <p className="text-xs text-slate-500">
            Svenske varer (Primat + butikktilbud)
          </p>
          <p className="text-xl font-bold text-slate-900">
            {(sourceCounts.primat || 0) + (sourceCounts.store_offers || 0)}
          </p>
          <p className="text-xs text-slate-500">{obsSe} prisobservasjoner</p>
        </div>
        <div className="rounded-xl border border-[#E5E0D5] bg-white p-3">
          <p className="text-xs text-slate-500">Godkjente koblinger</p>
          <p className="text-xl font-bold text-[#165D39]">
            {approvedPairs.length}
          </p>
          <p className="text-xs text-slate-500">
            GTIN-basert:{" "}
            {
              approvedPairs.filter((pair) => pair.match.match_method === "gtin")
                .length
            }
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E0D5] bg-white p-3">
          <p className="text-xs text-slate-500">Forslag til godkjenning</p>
          <p className="text-xl font-bold text-amber-700">
            {pendingSuggestions.length}
          </p>
          <p className="text-xs text-slate-500">navnelikhet – ubekreftet</p>
        </div>
      </div>

      {lastMeny && (
        <p className="mt-3 text-xs text-slate-500">
          Siste MENY-import: {lastMeny.status === "ok" ? "OK" : lastMeny.status}{" "}
          · {lastMeny.products_fetched} hentet, {lastMeny.products_created} nye
          · {fmtDateTime(lastMeny.created_date)}. Siste Primat-import:{" "}
          {lastPrimat
            ? `${lastPrimat.status} · ${fmtDateTime(lastPrimat.created_date)}`
            : "ingen"}
          .
        </p>
      )}

      <ComparisonPreview />

      <ControlledPairs />

      {/* Godkjente sammenligninger */}
      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Godkjente sammenligninger ({approvedPairs.length})
      </h2>
      {approvedPairs.length === 0 ? (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Ingen godkjente koblinger mellom ekte norske og svenske varer ennå.
            GTIN-overlapp kan mangle i det hentede utvalget, og null overlapp
            kan skyldes utvalget – samme varetype kan ha lik EAN på tvers av
            land (prøvesatt: ingen treff i dette utvalget). Samme variant
            kontrolleres derfor på merke, variant og størrelse, jf. de
            kontrollerte parene over. Navnelikhet gir kun forslag til manuell
            godkjenning.
          </p>
        </div>
      ) : (
        <div className="mt-2 space-y-3">
          {approvedPairs.map((r) => (
            <div
              key={r.match.id}
              className="rounded-xl border border-[#E5E0D5] bg-white p-4"
            >
              <p className="text-sm font-bold text-slate-900">
                {r.noP.name} ↔ {r.seP.name}
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">NORGE</p>
                  <p className="text-sm">
                    {r.noObs.store_name} · nettpris (ikke lokal butikkpris)
                  </p>
                  <PriceCell obs={r.noObs} rate={rate} />
                  <p className="mt-1 text-xs text-slate-500">
                    Størrelse: {r.noP.package_label || "–"} · Observert:{" "}
                    {fmtDateTime(r.noObs.confirmed_at)} · Hentet:{" "}
                    {fmtDateTime(r.noObs.updated_date)} · Kilde:{" "}
                    {KILDE_LABELS[r.noObs.source] || r.noObs.source}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">SVERGE</p>
                  <p className="text-sm">
                    {r.seObs.store_name} (
                    {KILDE_LABELS[r.seObs.source] || r.seObs.source})
                  </p>
                  <PriceCell
                    obs={r.seObs}
                    rate={rate}
                    valutaNote={rate ? fmtDay(rate.rate_date) : null}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Størrelse: {r.seP.package_label || "–"} · Observert:{" "}
                    {fmtDateTime(r.seObs.confirmed_at)} · Hentet:{" "}
                    {fmtDateTime(r.seObs.updated_date)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Forslag til manuell godkjenning */}
      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Forslag til manuell godkjenning ({pendingSuggestions.length})
      </h2>
      <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#E5E0D5] bg-white p-3 text-xs text-slate-600">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          Ubekreftede koblinger brukes ikke til besparelse. Sjekk merke,
          variant, innhold, pakningsstørrelse og enhetspris før godkjenning.
        </p>
      </div>
      {pendingSuggestions.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Ingen forslag å vise.</p>
      ) : (
        <div className="mt-2 space-y-3">
          {pendingSuggestions.map((r) => (
            <div
              key={r.match.id}
              className="rounded-xl border border-[#E5E0D5] bg-white p-4"
            >
              <p className="text-xs font-medium text-slate-400">
                Tillit {r.match.confidence ?? "–"} · {r.match.match_method}
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {r.noP.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    Merke: {r.noP.brand || "–"} · Størrelse:{" "}
                    {r.noP.package_label || "–"} · Kategori:{" "}
                    {r.noP.category || "–"}
                  </p>
                  <PriceCell obs={r.noObs} rate={rate} />
                  <p className="mt-1 text-xs text-slate-500">
                    {r.noObs
                      ? `${r.noObs.store_name} · nettpris · observert ${fmtDateTime(r.noObs.confirmed_at)} · hentet ${fmtDateTime(r.noObs.updated_date)}`
                      : "Ingen pris registrert"}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {r.seP.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    Merke: {r.seP.brand || "–"} · Størrelse:{" "}
                    {r.seP.package_label || "–"} · Kategori:{" "}
                    {r.seP.category || "–"}
                  </p>
                  <PriceCell obs={r.seObs} rate={rate} />
                  <p className="mt-1 text-xs text-slate-500">
                    {r.seObs
                      ? `${r.seObs.store_name} · butikken kontrollert ${fmtDateTime(r.seObs.confirmed_at)} · prisen uendret siden ${fmtDateTime(r.seObs.changed_at)} · hentet ${fmtDateTime(r.seObs.updated_date)}`
                      : "Ingen pris registrert"}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Svenske priser */}
      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Svenske priser (utvalg fra databasen)
      </h2>
      <p className="mt-1 text-xs text-slate-500">
        Tidsstempler (Primat): butikken kontrollert = confirmed_at (når butikken
        sist ble kontrollert); pris uendret siden = changed_at (når prisen sist
        endret seg). Uendret siden changed_at betyr bekreftet uendret, ikke
        umålt – ferskhet vurderes alltid etter bekreftelsestid.
      </p>
      <div className="mt-2 space-y-2">
        {seSample.map((o) => (
          <div
            key={o.id}
            className="rounded-xl border border-[#E5E0D5] bg-white p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {o.store_name || o.store_chain}
                </p>
                <p className="text-xs text-slate-500">
                  {PRICE_TYPE_LABELS[o.price_type] || o.price_type} · butikken
                  kontrollert {fmtDateTime(o.confirmed_at)} · pris uendret siden{" "}
                  {fmtDateTime(o.changed_at)} · hentet{" "}
                  {fmtDateTime(o.fetched_at || o.updated_date)} ·{" "}
                  {KILDE_LABELS[o.source] || o.source}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-slate-900">
                  {formatKr(perPackagePrice(o), 2)} {o.currency} per pakke
                </p>
                {offerConditions(o).length > 0 && (
                  <p className="text-xs text-amber-800">
                    {offerConditions(o).join(" · ")}
                  </p>
                )}
                {o.valid_until && (
                  <p className="text-xs text-slate-500">
                    Til og med {fmtDay(o.valid_until)}
                  </p>
                )}
                {seToNok(perPackagePrice(o), rate?.rate) != null && (
                  <p className="text-xs text-slate-500">
                    ≈ {formatKr(seToNok(perPackagePrice(o), rate?.rate), 2)} NOK
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Norske priser */}
      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Norske priser (utvalg fra databasen)
      </h2>
      <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#E5E0D5] bg-white p-3 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#165D39]" />
        <p>
          Prisene gjelder MENYs nettbutikk. De representerer ikke lokale,
          fysiske butikkpriser.
        </p>
      </div>
      <div className="mt-2 space-y-2">
        {noSample.map((o) => (
          <div
            key={o.id}
            className="rounded-xl border border-[#E5E0D5] bg-white p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {o.store_name}
                </p>
                <p className="text-xs text-slate-500">
                  Nettpris · {PRICE_TYPE_LABELS[o.price_type] || o.price_type} ·
                  lest live {fmtDateTime(o.confirmed_at)} · hentet{" "}
                  {fmtDateTime(o.fetched_at || o.updated_date)} ·{" "}
                  {KILDE_LABELS[o.source] || o.source}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-slate-900">
                  {formatKr(perPackagePrice(o), 2)} {o.currency} per pakke
                </p>
                {o.unit_price != null && (
                  <p className="text-xs text-slate-500">
                    {formatKr(o.unit_price, 2)}/{o.unit_price_unit || "stk"}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Primat-tilgang */}
      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Primat-tilgang (dokumentert)
      </h2>
      <div className="mt-2 rounded-xl border border-[#E5E0D5] bg-white p-4 text-sm text-slate-700">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Endpoint: https://primat.nu/api/v3/demo/products (GET, ?q=søkeord),
            API-versjon v3. Flaten er udokumentert (står ikke i OpenAPI-listen)
            og kan endres eller forsvinne uten varsel. Ingen API-nøkkel, ingen
            konto, ingen betaling.
          </li>
          <li>
            Innhold: ekte, identifiserbare butikkvarer per butikk – GTIN, merke,
            kategori og butikk-ID hos ICA, Coop, Willys, Hemköp og City Gross.
            Ikke generiske eksempler og ikke frosne v1/v2-data: butikkene
            kontrolleres daglig (confirmed_at 0–2 dager gamle), mens changed_at
            viser når prisen sist endret seg (noe flere måneder tilbake – da er
            prisen bekreftet uendret siden).
          </li>
          <li>
            Begrensninger: noen varer mangler GTIN og har generiske navn
            («Nötfärs», «Banan ca») – disse presenteres aldri som merkevarer
            eller bekreftede priser. Butikk-ID er kjedens egen id, men butikkens
            fysiske sted er ikke identifisert – vises aldri som en bekreftet
            pris ved en bestemt grensebutikk.
          </li>
          <li>
            Gratisnivå forutsetter attribusjon «Prisdata från primat.nu» med
            lenke til primat.nu; data kan ikke selges videre som datasett.
            Tjenesten er under utvikling og struktur/priser kan endres.
          </li>
          <li>
            Ekte butikkpriser krever nøkkel: 1-times testnøkkel umiddelbart,
            deretter 30 dager gratis prøveperiode (kort må registreres,
            kanselleres før utløp), deretter App-nivå 249 SEK/mnd (250 kall/min,
            100 000 rader/dag, uten prishistorikk). Ingen betaling eller
            oppgradering er aktivert fra appens side.
          </li>
        </ul>
      </div>
    </div>
  );
}