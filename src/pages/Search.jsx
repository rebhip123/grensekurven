import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Search as SearchIcon, Loader2, Download } from "lucide-react";
import ProductRow from "@/components/ProductRow";
import {
  priceInfo,
  comparePair,
  effectivePriceNok,
  unitPriceText,
  formatKr,
  packageText,
} from "@/lib/pricing";


function buildViewModels(data, rate) {
  const obsByProduct = {};
  for (const o of data.observations || []) {
    (obsByProduct[o.product_id] ||= []).push(o);
  }
  const relObsByProduct = {};
  for (const o of data.related_observations || []) {
    (relObsByProduct[o.product_id] ||= []).push(o);
  }
  const relatedById = {};
  for (const p of data.related_products || []) relatedById[p.id] = p;
  const matchByProductId = {};
  for (const m of data.matches || []) {
    matchByProductId[m.no_product_id] = m;
    matchByProductId[m.se_product_id] = m;
  }
  return (data.items || []).map((product) => {
    const ownInfo = priceInfo(obsByProduct[product.id] || [], product.country, {
      packages: 1,
      rate: rate?.rate,
    });
    const match = matchByProductId[product.id];
    let otherProduct = null;
    let otherInfo = null;
    if (match) {
      const otherId = match.no_product_id === product.id ? match.se_product_id : match.no_product_id;
      otherProduct = relatedById[otherId];
      if (otherProduct) {
        otherInfo = priceInfo(relObsByProduct[otherId] || [], otherProduct.country, {
          packages: 1,
          rate: rate?.rate,
        });
      }
    }
    const noProduct = product.country === "NO" ? product : otherProduct;
    const seProduct = product.country === "SE" ? product : otherProduct;
    const noInfo = product.country === "NO" ? ownInfo : otherInfo;
    const seInfo = product.country === "SE" ? ownInfo : otherInfo;
    const cmp =
      noProduct && seProduct
        ? comparePair(noInfo, seInfo, {
            rate: rate?.rate,
            noSize: { qty: noProduct.quantity ?? 1, unit: noProduct.unit },
            seSize: { qty: seProduct.quantity ?? 1, unit: seProduct.unit },
          })
        : { status: "missing" };
    const saving = cmp.status === "ok" && cmp.savingKr > 0 ? { kr: cmp.savingKr, pct: cmp.savingPct } : null;
    const tilsvarer = match?.match_method === "fuzzy" ? "tilsvarer" : null;
    const subtitle =
      [product.brand, packageText(product), tilsvarer].filter(Boolean).join(" · ") ||
      (product.country === "SE" ? "Sverige" : "Norge");
    return {
      product,
      flag: product.country === "SE" ? "🇸🇪" : "🇳🇴",
      subtitle,
      priceText: ownInfo?.obs ? formatKr(ownInfo.obs.price) : "Ingen pris",
      priceSub:
        ownInfo?.obs && product.country === "SE" && rate
          ? `≈ ${formatKr(effectivePriceNok(ownInfo.obs, "SE", rate.rate))} i NOK`
          : null,
      unitText: ownInfo?.obs ? unitPriceText(ownInfo.obs) : null,
      saving,
      approx: !!cmp.approx,
      status: cmp.status,
      demo: !!ownInfo?.demo,
    };
  });
}

// Matchede par med oppdaterte priser først, deretter eldre priser
function sortRows(rows) {
  const rank = (r) =>
    r.status === "ok" ? (r.approx ? 1 : 0) : r.status === "demo" ? 2 : r.status === "missing" ? 3 : 9;
  return [...rows].sort((a, b) => rank(a) - rank(b));
}

export default function Search() {
  const navigate = useNavigate();
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get("kategori") || "");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    base44.auth.me().then((u) => setIsAdmin(u?.role === "admin")).catch(() => {});
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setRows([]);
      setMessage(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setMessage(null);
    const t = setTimeout(async () => {
      try {
        const res = await base44.functions.invoke("searchProducts", { q: term });
        if (!cancelled) setRows(sortRows(buildViewModels(res.data, res.data.rate)));
      } catch {
        if (!cancelled) setMessage("Søket feilet. Prøv igjen.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  const runPrimatSync = async () => {
    const term = q.trim();
    if (!term) return;
    setSyncing(true);
    setMessage(null);
    try {
      const res = await base44.functions.invoke("importPrimat", { queries: [term] });
      const s = res.data?.summary;
      setMessage(
        s
          ? `Hentet ${s.products_fetched} varer (${s.products_created} nye, ${s.observations_created} priser) fra Primat.`
          : "Importen er ferdig."
      );
      const search = await base44.functions.invoke("searchProducts", { q: term });
      setRows(sortRows(buildViewModels(search.data, search.data.rate)));
    } catch (e) {
      setMessage("Importen feilet: " + (e?.message || "ukjent feil"));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Søk</h1>
      <p className="mt-1 text-xs text-slate-500">
        Søk etter varer for å sammenligne priser i Norge og Sverige.
      </p>

      <div className="mt-4 flex items-center gap-3 rounded-full border border-[#E5E0D5] bg-white px-5 py-4 shadow-sm">
        <SearchIcon size={20} strokeWidth={1.7} className="text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="F.eks. banan, melk, kaffe…"
          className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
        />
        {loading && <Loader2 size={18} className="shrink-0 animate-spin text-[#165D39]" />}
      </div>

      {message && (
        <div className="mt-3 rounded-xl bg-[#F1EEE6] px-4 py-3 text-xs text-slate-700">{message}</div>
      )}

      <div className="mt-4 space-y-3">
        {rows.map((vm) => (
          <ProductRow key={vm.product.id} vm={vm} onClick={() => navigate(`/produkt/${vm.product.id}`)} />
        ))}
      </div>

      {q.trim().length >= 2 && !loading && rows.length === 0 && (
        <div className="mt-6 rounded-2xl border border-[#E5E0D5] bg-white p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">Ingen treff for «{q.trim()}»</p>
          <p className="mt-1 text-xs text-slate-500">
            {isAdmin
              ? "Administratoren kan hente priser fra Primat for dette søkeordet."
              : "Prøv et annet søkeord, for eksempel «banan» eller «melk»."}
          </p>
          {isAdmin && (
            <button
              onClick={runPrimatSync}
              disabled={syncing}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#165D39] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {syncing ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {syncing ? "Henter priser…" : "Hent fra Primat"}
            </button>
          )}
        </div>
      )}

      {q.trim().length < 2 && (
        <p className="mt-6 text-center text-xs text-slate-400">Skriv minst to tegn for å søke.</p>
      )}
    </div>
  );
}