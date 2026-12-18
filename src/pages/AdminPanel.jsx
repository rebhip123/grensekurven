import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { RefreshCw, Loader2, CheckCircle2, XCircle, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { fmtDate } from "@/lib/pricing";
import FuelPriceAdmin from "@/components/FuelPriceAdmin";
import FuelReportAdmin from "@/components/FuelReportAdmin";
import GroceryFeedbackAdmin from "@/components/admin/GroceryFeedbackAdmin";
import MmeSourcePanel from "@/components/admin/MmeSourcePanel";
import PriceMonitorAdmin from "@/components/admin/PriceMonitorAdmin";
import ExchangeRatePreview from "@/components/admin/ExchangeRatePreview";

const STATUS_LABELS = {
  ok: "OK",
  partial: "Delvis",
  error: "Feil",
  not_configured: "Ikke konfigurert",
};

export default function AdminPanel() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checked, setChecked] = useState(false);
  const [status, setStatus] = useState(null);
  const [rate, setRate] = useState(null);
  const [logs, setLogs] = useState([]);
  const [pending, setPending] = useState([]);
  const [productNames, setProductNames] = useState({});
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [primatQuery, setPrimatQuery] = useState("banan, mjölk, kaffe");
  const [kassalQuery, setKassalQuery] = useState("melk");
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
        await Promise.all([
          loadStatus(),
          loadRate(),
          loadLogs(),
          loadPending(),
        ]);
      } finally {
        setChecked(true);
      }
    })();
  }, []);

  const loadStatus = async () => {
    const res = await base44.functions.invoke("integrationStatus", {});
    setStatus(res.data);
  };
  const loadRate = async () => {
    const r =
      (
        await base44.entities.ExchangeRates.filter(
          { currency: "SEK" },
          { limit: 1 },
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
    const p =
      (
        await base44.entities.ProductMatches.filter(
          { status: "pending" },
          { limit: 50 },
        )
      ).items || [];
    setPending(p);
    const ids = [
      ...new Set(p.flatMap((m) => [m.no_product_id, m.se_product_id])),
    ];
    if (ids.length) {
      const prods =
        (
          await base44.entities.Products.filter(
            { id: { $in: ids } },
            { limit: 100 },
          )
        ).items || [];
      setProductNames(Object.fromEntries(prods.map((pr) => [pr.id, pr.name])));
    }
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

  const runPrimat = () =>
    run("primat", async () => {
      const queries = primatQuery
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5);
      const res = await base44.functions.invoke("importPrimat", { queries });
      const s = res.data?.summary;
      setMessage(
        `Primat-import ferdig: ${s?.products_fetched} varer, ${s?.products_created} nye produkter, ${s?.observations_created} priser, ${s?.matches_created} koblinger.`,
      );
      await loadLogs();
      await loadPending();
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

  const runKassal = () =>
    run("kassal", async () => {
      const res = await base44.functions.invoke("syncKassalapp", {
        query: kassalQuery.trim(),
      });
      if (res.data?.status === "not_configured") {
        setMessage(res.data.message);
      } else {
        setMessage(
          `Kassalapp ferdig: ${res.data.products_fetched} varer, ${res.data.products_created} nye produkter, ${res.data.observations_created} priser, ${res.data.matches_created} koblinger.`,
        );
      }
      await loadLogs();
      await loadPending();
    });

  const decideMatch = (match, decision) =>
    run(`match-${match.id}`, async () => {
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

  const StatusCard = ({ title, connected, note }) => (
    <div className="flex items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
      {connected ? (
        <CheckCircle2 size={20} className="shrink-0 text-[#165D39]" />
      ) : (
        <XCircle size={20} className="shrink-0 text-amber-500" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500">{note}</p>
      </div>
      <span
        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${connected ? "bg-[#E7F2EC] text-[#165D39]" : "bg-amber-100 text-amber-800"}`}
      >
        {connected ? "Tilkoblet" : "Mangler nøkkel"}
      </span>
    </div>
  );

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

      <PriceMonitorAdmin logs={logs} />
      <MmeSourcePanel loadPreview={() => base44.functions.invoke("previewMmeSources", {})} />

      <h2 className="mt-6 text-sm font-bold text-slate-900">API-status</h2>
      <div className="mt-3 space-y-2.5">
        <StatusCard
          title="Primat (åpent demo-endepunkt)"
          connected={status?.primat_demo}
          note="Begrenset svensk utvalg. Butikksted er ikke bekreftet; endepunktet kan endres."
        />
        <StatusCard
          title="Primat API-nøkkel (valgfri)"
          connected={status?.primat_key}
          note="Ingen prøveperiode eller betaling aktiveres av appen. Butikkdekning må kontrolleres."
        />
        <StatusCard
          title="Kassalapp (valgfri)"
          connected={status?.kassalapp}
          note="Trengs ikke for MENY-importen nedenfor."
        />
      </div>

      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Automatisk oppdatering
      </h2>
      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <p className="text-sm text-slate-900">
          Kodeoppsett: daglig kl. 06.00 for valutakurs, svenske butikktilbud og et avgrenset MENY-utvalg. Sjekk faktisk aktiv jobb i Base44.
        </p>
        <p className="mt-1 text-[10px] text-slate-500">
          Kontroller jobbens kjøringer i Base44. Logger og kildefeil vises
          nedenfor; en manglende kilde erstattes aldri med oppdiktede priser.
        </p>
        <ActionButton id="all" onClick={runAll}>
          Kjør prissynk nå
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
        <ExchangeRatePreview />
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
      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Hent flere svenske priser (Primat)
      </h2>
      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <input
          value={primatQuery}
          onChange={(e) => setPrimatQuery(e.target.value)}
          placeholder="Søkeord, kommaseparert (maks 5)"
          className="w-full rounded-xl border border-[#E5E0D5] px-3 py-2.5 text-sm outline-none focus:border-[#165D39]"
        />
        <ActionButton id="primat" onClick={runPrimat}>
          Importer priser
        </ActionButton>
      </div>

      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Hent norske priser (Kassalapp)
      </h2>
      <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-4">
        <input
          value={kassalQuery}
          onChange={(e) => setKassalQuery(e.target.value)}
          placeholder="Søkeord, f.eks. melk"
          className="w-full rounded-xl border border-[#E5E0D5] px-3 py-2.5 text-sm outline-none focus:border-[#165D39]"
        />
        <ActionButton id="kassal" onClick={runKassal}>
          Hent norske priser
        </ActionButton>
        {!status?.kassalapp && (
          <p className="mt-2 text-[10px] text-amber-700">
            Krever Kassalapp API-nøkkel (legges inn under Hemmeligheter).
          </p>
        )}
      </div>

      <FuelPriceAdmin />

      <FuelReportAdmin />
      <GroceryFeedbackAdmin />

      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Ventende produktkoblinger ({pending.length})
      </h2>
      <div className="mt-3 space-y-2.5">
        {pending.length === 0 && (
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
              🇳🇴 {productNames[m.no_product_id] || m.no_product_id}
            </p>
            <p className="text-xs text-slate-500">
              🇸🇪 {productNames[m.se_product_id] || m.se_product_id}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">
              {m.match_method === "gtin" ? "Lik GTIN/EAN" : "Navnelikhet"} ·
              tillit {m.confidence ?? "–"} {m.notes ? `· ${m.notes}` : ""}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => decideMatch(m, "approved")}
                disabled={busy !== null}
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

      <h2 className="mt-6 text-sm font-bold text-slate-900">
        Synkroniseringslogg
      </h2>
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
              <p className="mt-1 truncate text-[10px] text-red-500">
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
    </div>
  );
}
