import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { formatKr } from "@/lib/pricing";
import { buildControlledPairRows } from "@/lib/controlledPairRows";
import { readControlledPages } from "@/lib/controlledPairPages";

const fmtDT = (iso) => {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return d.toLocaleString("nb-NO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

// Kontrollerte sammenligninger: par opprettet manuelt med samme merke, variant
// og størrelse på begge sider (notes starter med "Kontrollert par"). Ekte
// lagrede priser, kilde og dato vises for hver side.
export default function ControlledPairs() {
  const [rows, setRows] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    (async () => {
      const [rateRes, matches, products, obsAll, stores] = await Promise.all([
        base44.entities.ExchangeRates.list({ sort: "-rate_date", limit: 1 }),
        readControlledPages((options) => base44.entities.ProductMatches.list(options)),
        readControlledPages((options) => base44.entities.Products.list(options)),
        readControlledPages((options) => base44.entities.PriceObservations.list(options)),
        readControlledPages((options) => base44.entities.Stores.filter({ source: "primat" }, options)),
      ]);
      const rate = rateRes.items?.[0] || null;
      const prodById = Object.fromEntries((products.items || []).map((p) => [p.id, p]));
      const storeById = Object.fromEntries((stores.items || []).map((s) => [s.id, s]));
      // Gyldighetsregelen ligger i den delte modulen: en utløpt pris verken
      // velges eller gir et besparelsestall.
      setRows(
        buildControlledPairRows(
          matches.items || [],
          prodById,
          obsAll.items || [],
          storeById,
          rate,
        ),
      );
    })().catch(() => setLoadError(true));
  }, []);

  if (loadError) return <p role="status" className="mt-6 text-sm text-slate-600">Kontrollerte sammenligninger kunne ikke lastes fullstendig. Prøv å laste siden på nytt.</p>;
  if (!rows || !rows.length) return null;

  return (
    <div className="mt-6">
      <h2 className="text-sm font-bold text-slate-900">Kontrollerte sammenligninger ({rows.length})</h2>
      <p className="mt-1 text-xs text-slate-500">
        Manuelt kontrollerte par: samme merke, variant og pakningsstørrelse på begge sider. Norge = MENYs nettbutikk (lest live), Sverige = kjedens butikkpris via Primat demo-endepunktet (butikkens sted ikke identifisert). Kurs: {rows[0].nok != null ? `${formatKr((rows[0].nok / rows[0].seObs.price) * 100)} NOK per 100 SEK` : "mangler"}.
        Status: venter på manuell godkjenning.
      </p>
      <div className="mt-2 space-y-3">
        {rows.map((r) => (
          <div key={r.match.id} className="rounded-xl border border-[#E5E0D5] bg-white p-4">
            <p className="text-sm font-bold text-slate-900">{(r.match.notes || "").replace(/^Kontrollert par: /, "").split(".")[0]}</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-slate-500">NORGE · MENY (nettbutikk)</p>
                <p className="text-sm">
                  {r.noP.name}{r.noP.brand ? ` (${r.noP.brand})` : ""} · {r.noP.package_label || `${r.noP.quantity} ${r.noP.unit}`}
                  {r.noP.source_url ? (
                    <>
                      {" · "}
                      <a href={r.noP.source_url} target="_blank" rel="noreferrer" className="text-[#165D39] underline">kilde</a>
                    </>
                  ) : null}
                </p>
                <div className="text-sm font-bold text-slate-900">
                  {formatKr(r.noObs.price, 2)} NOK
                  {r.noObs.unit_price != null && (
                    <span className="ml-2 text-xs font-medium text-slate-500">{formatKr(r.noObs.unit_price, 2)}/{r.noObs.unit_price_unit || "stk"}</span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Lest live {fmtDT(r.noObs.confirmed_at)} · hentet {fmtDT(r.noObs.updated_date)} · meny.no
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">SVERGE · {r.seObs.store_name}{r.store ? ` (butikk-ID ${r.store.external_store_id})` : ""}</p>
                <p className="text-sm">
                  {r.seP.name}{r.seP.brand ? ` (${r.seP.brand})` : ""} · {r.seP.package_label || `${r.seP.quantity} ${r.seP.unit}`}
                  {r.seP.source_url ? (
                    <>
                      {" · "}
                      <a href={r.seP.source_url} target="_blank" rel="noreferrer" className="text-[#165D39] underline">kilde</a>
                    </>
                  ) : null}
                </p>
                <div className="text-sm font-bold text-slate-900">
                  {formatKr(r.seObs.price, 2)} SEK
                  {r.nok != null && <span className="ml-2 text-xs font-medium text-slate-500">≈ {formatKr(r.nok, 2)} NOK</span>}
                  {r.seObs.unit_price != null && (
                    <span className="ml-2 text-xs font-medium text-slate-500">{formatKr(r.seObs.unit_price, 2)}/{r.seObs.unit_price_unit || "stk"}</span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Butikken kontrollert {fmtDT(r.seObs.confirmed_at)} · pris uendret siden {fmtDT(r.seObs.changed_at)} (bekreftet uendret) · hentet {fmtDT(r.seObs.updated_date)} · Primat demo-endepunkt
                </p>
              </div>
            </div>
            <p className="mt-2 text-sm font-bold text-[#165D39]">
              {r.kr != null && r.pct != null
                ? `${r.guided ? "Veiledende besparelse – ikke bekreftet" : "Ca. besparelse"}: ${formatKr(r.kr, 2)} NOK (${r.pct} %) for én pakke`
                : !r.usable
                  ? `Ingen beregnet besparelse – ${r.noFresh.key === "missing" ? r.noFresh.label.toLowerCase() : r.seFresh.label.toLowerCase()}`
                  : "Kurs mangler – besparelse kan ikke beregnes"}
            </p>
            <p className="text-xs text-slate-500">
              Beregning: {formatKr(r.noObs.price, 2)} NOK − {formatKr(r.seObs.price, 2)} SEK × kurs/100 (samme størrelse, ingen enhetsprisomregning nødvendig). Venter på manuell godkjenning – inngår ikke i besparelsesanslag før godkjent.
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}