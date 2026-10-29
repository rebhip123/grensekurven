import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { formatKr, seToNok } from "@/lib/pricing";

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

  useEffect(() => {
    (async () => {
      const [rateRes, matches, products, obsAll, stores] = await Promise.all([
        base44.entities.ExchangeRates.list({ sort: "-rate_date", limit: 1 }),
        base44.entities.ProductMatches.list({ limit: 1000 }),
        base44.entities.Products.list({ limit: 1000 }),
        base44.entities.PriceObservations.list({ limit: 1000 }),
        base44.entities.Stores.filter({ source: "primat" }, { limit: 200 }),
      ]);
      const rate = rateRes.items?.[0] || null;
      const prodById = Object.fromEntries((products.items || []).map((p) => [p.id, p]));
      const storeById = Object.fromEntries((stores.items || []).map((s) => [s.id, s]));
      const current = {};
      for (const o of obsAll.items || []) {
        if (!o.is_current) continue;
        (current[o.product_id] = current[o.product_id] || []).push(o);
      }
      const pick = (pid, prefer) => {
        const list = (current[pid] || []).filter((o) => o.price_type === "regular");
        return list.find((x) => x.source === prefer) || list[0] || null;
      };
      const pairs = (matches.items || [])
        .filter((m) => (m.notes || "").startsWith("Kontrollert par") && prodById[m.no_product_id] && prodById[m.se_product_id])
        .map((m) => {
          const noObs = pick(m.no_product_id, "meny");
          const seObs = pick(m.se_product_id, "primat");
          if (!noObs || !seObs) return null;
          // Valutavakten: uten dokumentert kursdato blir det ingen omregning.
          const nok = seToNok(seObs.price, rate);
          const kr = nok != null ? noObs.price - nok : null;
          const pct = kr != null && noObs.price > 0 ? Math.round((1 - nok / noObs.price) * 100) : null;
          return { m, noP: prodById[m.no_product_id], seP: prodById[m.se_product_id], noObs, seObs, nok, kr, pct, store: storeById[seObs.store_id] };
        })
        .filter(Boolean);
      setRows(pairs);
    })();
  }, []);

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
          <div key={r.m.id} className="rounded-xl border border-[#E5E0D5] bg-white p-4">
            <p className="text-sm font-bold text-slate-900">{(r.m.notes || "").replace(/^Kontrollert par: /, "").split(".")[0]}</p>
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
                ? `Ca. besparelse: ${formatKr(r.kr, 2)} NOK (${r.pct} %) for én pakke`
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