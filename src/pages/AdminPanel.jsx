import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { RefreshCw, Loader2, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { fmtDate } from "@/lib/pricing";
import FuelPriceAdmin from "@/components/FuelPriceAdmin";
import FuelSyncPreview from "@/components/admin/FuelSyncPreview";
import FuelReportAdmin from "@/components/FuelReportAdmin";
import { LOCAL_FUEL_REPORTS_ENABLED } from "../../base44/shared/fuelReportFeature.js";
import MmeSourcePanel from "@/components/admin/MmeSourcePanel";

const STATUS_LABELS = {
  ok: "OK",
  partial: "Delvis",
  error: "Feil",
  not_configured: "Ikke konfigurert",
};

export default function AdminPanel() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checked, setChecked] = useState(false);
  const [rate, setRate] = useState(null);
  const [logs, setLogs] = useState([]);
  const [pending, setPending] = useState([]);
  const [productNames, setProductNames] = useState({});
  const [matchLoadError, setMatchLoadError] = useState(false);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [offerSources, setOfferSources] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        if (me?.role !== "admin") {
          setIsAdmin(false);
          setChecked(true);
          return;
        }
        setIsAdmin(true);
        await Promise.allSettled([
          loadRate(),
          loadLogs(),
          loadPending(),
        ]);
      } finally {
        setChecked(true);
      }
    })();
  }, []);

  const loadRate = async () => {
    const r =
      (
        await base44.entities.ExchangeRates.filter(
          { currency: "SEK" },
          { sort: "-rate_date", limit: 1 },
        )
      ).items?.[0] || null;
    setRate(r);
  };
  const loadLogs = async () => {
    const l =
      (
        await base44.entities.SyncLogs.list({
          sort: "-created_date",
          limit: 15,
        })
      ).items || [];
    setLogs(l);
  };
  const loadPending = async () => {
    setProductNames({});
    setMatchLoadError(false);
    try {
      const response = await base44.entities.ProductMatches.filter({ status: "pending" }, { limit: 50 });
      const p = Array.isArray(response) ? response : response?.items;
      if (!Array.isArray(p)) throw Error("Uleselig koblingsliste");
      setPending(p);
      const ids = [...new Set(p.flatMap(m => [m.no_product_id, m.se_product_id]).filter(Boolean))];
      const products = {};
      // Individual reads in small batches also work when the bulk filter omits an ID.
      for (let i = 0; i < ids.length; i += 6) {
        const results = await Promise.allSettled(ids.slice(i, i + 6).map(id => base44.entities.Products.get(id)));
        for (const result of results) {
          if (result.status !== "fulfilled") continue;
          const pr = result.value;
          if (pr?.id && ids.includes(pr.id) && typeof pr.name === "string" && pr.name.trim()) {
            products[pr.id] = pr;
          }
        }
      }
      setProductNames(products);
      setMatchLoadError(ids.some(id => !products[id]));
    } catch {
      setMatchLoadError(true);
    }
  };

  const productLabel = (id) => {
    const p = productNames[id];
    if (!p) return "Produkt ikke tilgjengelig – " + id;
    const pack = p.package_label || (p.quantity && p.unit ? p.quantity + " " + p.unit : "");
    return [p.name, p.brand, pack].filter(Boolean).join(" · ");
  };
  const canApprove = (m) => {
    const no = productNames[m.no_product_id], se = productNames[m.se_product_id];
    return no?.country === "NO" && se?.country === "SE" && !no.is_demo && !se.is_demo && !no.package_uncertain && !se.package_uncertain;
  };

  const run = async (key, fn) => {
    setBusy(key);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setMessage("Feilet: " + (e?.message || "ukjent feil"));
    } finally {
      setBusy(null);
    }
  };

  const refreshRate = () =>
    run("rate", async () => {
      const res = await base44.functions.invoke("fetchExchangeRate", {});
      setMessage(
        `Valutakurs oppdatert: 100 SEK = ${res.data.rate} NOK (${res.data.rate_date}).`,
      );
      await loadRate();
    });

  const runAll = () =>
    run("all", async () => {
      const res = await base44.functions.invoke("syncAllPrices", {});
      const d = res.data;
      setMessage(
        d?.errors?.length
          ? `Oppdatering ferdig med feil (status: ${d.status}). ${d.errors_text}`
          : `Oppdatering ferdig (status: ${d?.status}). Kurs: ${d?.rate || "–"}.`,
      );
      await Promise.all([loadRate(), loadLogs(), loadPending()]);
    });

  const runOffers = () =>
    run("offers", async () => {
      const response = await base44.functions.invoke("importSwedishOffers", {});
      const summary = response.data.summary;
      setOfferSources(summary.sources || []);
      setMessage(
        `Svenske butikktilbud: ${summary.products_fetched} varer, ${summary.products_created} nye. ${summary.errors?.join(" · ") || "Import ferdig."}`,
      );
      await loadLogs();
    });

  const runMeny = () =>
    run("meny", async () => {
      const response = await base44.functions.invoke("importNorwegianPrices", {
        max_products: 60,
      });
      const summary = response.data.summary || response.data;
      setMessage(
        `MENY: ${summary.products_fetched || 0} varer hentet. ${summary.errors?.join(" · ") || "Import ferdig."}`,
      );
      await Promise.all([loadLogs(), loadPending()]);
    });

  const decideMatch = (match, decision) =>
    run(`match-${match.id}`, async () => {
      if (decision === "approved" && !canApprove(match)) throw Error("Kontroller begge produktene før godkjenning.");
      await base44.entities.ProductMatches.update(match.id, {
        status: decision,
      });
      await loadPending();
    });

  if (checked && !isAdmin) {
    return (
      <div className="px-4 pt-10 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Kun for administratorer
        </p>
      </div>
    );
  }
  if (!checked) {
    return (
      <div className="px-4 pt-10 text-center text-xs text-slate-400">
        Laster…
      </div>
    );
  }

  const ActionButton = ({ id, onClick, children }) => (
    <button
      onClick={onClick}
      disabled={busy !== null}
      className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#165D39] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
    >
      {busy === id ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        <RefreshCw size={14} />
      )}
      {children}
    </button>
  );

  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        Admin
      </h1>
      <Link
        to="/pristest"
        className="mt-2 inline-block text-sm font-medium text-[#165D39] underline"
      >
        Åpne pristesten
      </Link>
      <p className="mt-1 text-xs text-slate-500">
        Datakilder, valutakurs og produktkoblinger.
      </p>

      {message && (
        <div className="mt-4 rounded-xl bg-[#F1EEE6] px-4 py-3 text-xs text-slate-700">
          {message}
        </div>
      )}

      <FuelSyncPreview />

      <MmeSourcePanel loadPreview={() => base44.functions.invoke("previewMmeSources", {})} />

      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Automatisk oppdatering
      </h2>
      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <p className="text-sm text-slate-900">
          Planlagt dagsjobb: Norges Bank, svenske butikktilbud og et avgrenset MENY-utvalg. Primat og Kassalapp brukes ikke av denne utviklingsversjonen.
        </p>
        <p className="mt-1 text-[10px] text-slate-500">
          Aktivering og siste automatiske kjøring må bekreftes i Base44. Manuell oppdatering kan lagre nye priser.
        </p>
        <ActionButton id="all" onClick={runAll}>
          Oppdater gratis matkilder og kurs
        </ActionButton>
      </div>

      <h2 className="mt-6 text-sm font-bold text-slate-900">Valutakurs</h2>
      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        {rate ? (
          <p className="text-sm text-slate-900">
            100 SEK = <span className="font-bold">{rate.rate} NOK</span>
            <span className="text-slate-400">
              {" "}
              · {fmtDate(rate.rate_date)} · Norges Bank
            </span>
          </p>
        ) : (
          <p className="text-sm text-slate-500">Ingen kurs hentet ennå.</p>
        )}
        <ActionButton id="rate" onClick={refreshRate}>
          Oppdater kurs fra Norges Bank
        </ActionButton>
      </div>

      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Svenske butikktilbud uten API-abonnement
      </h2>
      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <p className="text-sm font-semibold text-slate-900">
          Nordby Supermarket · MaxiMat Nordby · MaxiMat Svinesund
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Leser offentlige tilbudssider. Lagrer butikk, tilbudsfrist, flerkjøp,
          appkrav og pant. Dette er kampanjevarer, ikke hele sortimentet. Bilder
          kopieres ikke. Avklar vilkår for systematisk gjenbruk med butikkene
          før kommersiell lansering.
        </p>
        <ActionButton id="offers" onClick={runOffers}>
          Hent svenske butikktilbud
        </ActionButton>
        {offerSources.map((source) => (
          <p key={source.id} className="mt-2 text-xs text-slate-600">
            {source.name}:{" "}
            {source.status === "ok"
              ? `${source.offers} gjeldende tilbud · frist ${fmtDate(source.valid_until)}`
              : "Kilden feilet – se loggen"}
          </p>
        ))}
      </div>
      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Norske nettpriser uten Kassalapp
      </h2>
      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <p className="text-xs leading-relaxed text-slate-500">
          Henter et avgrenset vareutvalg fra MENYs produktsider. Merkes som
          nettpris og representerer ikke lavprisbutikker eller en bestemt lokal
          butikk.
        </p>
        <ActionButton id="meny" onClick={runMeny}>
          Hent MENY-priser
        </ActionButton>
      </div>
      <FuelPriceAdmin />

      {LOCAL_FUEL_REPORTS_ENABLED && <FuelReportAdmin />}

      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Ventende produktkoblinger ({pending.length})
      </h2>
      <div className="mt-3 space-y-2.5">
        {matchLoadError && <p role="alert" className="text-xs text-amber-800">Kunne ikke hente alle varenavn. Manglende eller usikre produktopplysninger må kontrolleres før godkjenning.</p>}
        {pending.length === 0 && !matchLoadError && (
          <p className="rounded-xl bg-white px-4 py-3 text-xs text-slate-500">
            Ingen koblinger venter på godkjenning.
          </p>
        )}
        {pending.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl border border-[#E5E0D5] bg-white p-4"
          >
            <p className="text-xs font-semibold text-slate-900">
              🇳🇴 {productLabel(m.no_product_id)}
            </p>
            <p className="text-xs text-slate-500">
              🇸🇪 {productLabel(m.se_product_id)}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">
              {m.match_method === "gtin" ? "Lik GTIN/EAN" : "Navnelikhet"} ·
              tillit {m.confidence ?? "–"} {m.notes ? `· ${m.notes}` : ""}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => decideMatch(m, "approved")}
                disabled={busy !== null || !canApprove(m)}
                className="rounded-full bg-[#165D39] px-3.5 py-2 text-[11px] font-bold text-white disabled:opacity-50"
              >
                {busy === `match-${m.id}` ? "…" : "Godkjenn"}
              </button>
              <button
                onClick={() => decideMatch(m, "rejected")}
                disabled={busy !== null}
                className="rounded-full bg-slate-100 px-3.5 py-2 text-[11px] font-bold text-slate-600 disabled:opacity-50"
              >
                Avvis
              </button>
            </div>
          </div>
        ))}
      </div>

      <details className="my-6 rounded-xl border border-[#E5E0D5] p-3">
      <summary className="cursor-pointer text-sm font-bold text-slate-900">Synkroniseringslogg ({logs.length})</summary>
      <div className="mb-2 mt-3 space-y-2">
        {logs.map((l) => (
          <div
            key={l.id}
            className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-900">{l.source}</p>
              <span className="flex items-center gap-1 text-[10px] text-slate-400">
                <Clock size={11} /> {fmtDate(l.created_date)}
              </span>
            </div>
            <p className="truncate text-[10px] text-slate-500">
              {l.query || "–"}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">
              {STATUS_LABELS[l.status] || l.status} · {l.products_fetched || 0}{" "}
              varer · {l.observations_created || 0} priser ·{" "}
              {l.matches_created || 0} koblinger
            </p>
            {l.errors && (
              <p className="mt-1 break-words text-[10px] text-red-500">
                {l.errors}
              </p>
            )}
          </div>
        ))}
        {logs.length === 0 && (
          <p className="rounded-xl bg-white px-4 py-3 text-xs text-slate-500">
            Ingen synkroniseringer ennå.
          </p>
        )}
      </div>
      </details>
    </div>
  );
}
