import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  ShoppingBasket,
  ArrowRight,
  Fuel,
  RefreshCw,
  ListPlus,
  Scale,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { fmtDate, formatKr } from "@/lib/pricing";
import { buildCatalogRows } from "@/lib/catalog";
import { buildShoppingRows } from "@/lib/shopping";
import ProductRow from "@/components/ProductRow";
import ExampleBasket from "@/components/ExampleBasket";
import TopSavingsRow from "@/components/TopSavingsRow";

export default function Home() {
  const navigate = useNavigate();
  const [top, setTop] = useState(null);
  const [topError, setTopError] = useState(false);
  const [topAttempt, setTopAttempt] = useState(0);
  const [catalog, setCatalog] = useState(null);
  const [listSummary, setListSummary] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setTopError(false);
    base44.functions
      .invoke("topSavings", { limit: 4 })
      .then((res) => {
        if (!cancelled) setTop(res.data);
      })
      .catch(() => {
        if (!cancelled) setTopError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [topAttempt]);

  useEffect(() => {
    let cancelled = false;
    base44.functions
      .invoke("searchProducts", { country: "SE", limit: 6 })
      .then((res) => {
        if (!cancelled) setCatalog(res.data);
      })
      .catch(() => {
        if (!cancelled) setCatalog({ items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await base44.auth.me();
        const lists =
          (
            await base44.entities.ShoppingLists.filter(
              { created_by_id: me.id },
              { limit: 20 },
            )
          ).items || [];
        const list = lists[0];
        if (!list) {
          if (!cancelled) setListSummary({ count: 0 });
          return;
        }
        const items =
          (
            await base44.entities.ShoppingListItems.filter(
              { list_id: list.id },
              { limit: 200 },
            )
          ).items || [];
        if (!items.length) {
          if (!cancelled) setListSummary({ count: 0 });
          return;
        }
        const ids = items.map((i) => i.product_id);
        const [prods, matches, ratePage] = await Promise.all([
          base44.entities.Products.filter({ id: { $in: ids } }, { limit: 200 }),
          base44.entities.ProductMatches.filter(
            {
              $or: [
                { no_product_id: { $in: ids } },
                { se_product_id: { $in: ids } },
              ],
              status: "approved",
            },
            { limit: 100 },
          ),
          base44.entities.ExchangeRates.filter(
            { currency: "SEK" },
            { sort: "-rate_date", limit: 1 },
          ),
        ]);
        const allIds = (prods.items || []).map((p) => p.id);
        const relatedIds = [
          ...new Set(
            (matches.items || [])
              .map((m) =>
                allIds.includes(m.no_product_id)
                  ? m.se_product_id
                  : m.no_product_id,
              )
              .filter(Boolean),
          ),
        ];
        const [related, obs, rate] = await Promise.all([
          relatedIds.length
            ? base44.entities.Products.filter(
                { id: { $in: relatedIds } },
                { limit: 100 },
              )
            : Promise.resolve({ items: [] }),
          base44.entities.PriceObservations.filter(
            { product_id: { $in: [...allIds, ...relatedIds] }, is_current: true },
            { limit: 400 },
          ),
          Promise.resolve(ratePage),
        ]);
        if (cancelled) return;
        const productsById = Object.fromEntries(
          [...(prods.items || []), ...(related.items || [])].map((p) => [
            p.id,
            p,
          ]),
        );
        const obsByProduct = {};
        for (const o of obs.items || []) (obsByProduct[o.product_id] ||= []).push(o);
        const matchByProduct = {};
        for (const m of matches.items || []) {
          matchByProduct[m.no_product_id] = m;
          matchByProduct[m.se_product_id] = m;
        }
        const rows = buildShoppingRows(
          items,
          productsById,
          obsByProduct,
          matchByProduct,
          rate.items?.[0] || null,
        );
        // Vanlig besparelsessum: kun par der begge priser er nylig kontrollert.
        const okRows = rows.filter(
          (r) =>
            r.cmp.status === "ok" &&
            r.cmp.freshness?.key === "fresh" &&
            r.noCost != null &&
            r.seCost != null &&
            !r.seInfo?.demo,
        );
        const noTotal = okRows.reduce((s, r) => s + r.noCost, 0);
        const seTotal = okRows.reduce((s, r) => s + r.seCost, 0);
        const saving = noTotal - seTotal;
        setListSummary({
          count: rows.length,
          saving: saving > 0 ? saving : null,
        });
      } catch {
        if (!cancelled) setListSummary({ count: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const rate = top?.rate || null;
  const todayIso = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Oslo",
  }).format(new Date());
  const rateText = rate
    ? `1 SEK = ${(rate.rate / 100)
        .toLocaleString("nb-NO", { maximumFractionDigits: 2 })
        .replace(".", ",")} NOK • ${
        rate.rate_date === todayIso
          ? "oppdatert i dag"
          : `oppdatert ${fmtDate(rate.rate_date)}`
      }`
    : "Valutakurs mangler – svenske beløp vises i SEK";
  const rows = catalog ? buildCatalogRows(catalog) : [];
  const listSavingText =
    listSummary?.count > 0
      ? listSummary.saving != null
        ? `Ca. ${formatKr(listSummary.saving).replace(/ kr$/, "")} kr lavere i Sverige`
        : "Se prisoverslag"
      : null;

  return (
    <div className="px-4 pt-6">
      <header className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#165D39]">
          <ShoppingBasket size={23} strokeWidth={1.7} className="text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Grensekurven
          </h1>
          <p className="text-[11px] text-slate-500">
            Din oversikt før grensehandelen
          </p>
        </div>
        <span className="ml-auto rounded-full bg-[#EBF1E6] px-3 py-1.5 text-[10px] font-semibold text-[#165D39]">
          Norge ↔ Sverige
        </span>
      </header>

      <section className="mt-7">
        <h2 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900">
          Hva sparer du på svenskehandelen?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Sammenlign matprisene i Norge og Sverige – og se hva du faktisk
          sparer.
        </p>
      </section>

      <ExampleBasket />

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link
          to="/handleliste"
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#165D39] px-4 py-3.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          <ListPlus size={18} />
          Lag handleliste
        </Link>
        <Link
          to="/sok"
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#165D39] bg-white px-4 py-3.5 text-sm font-bold text-[#165D39] transition-colors hover:bg-[#EBF1E6]"
        >
          <Search size={18} />
          Sammenlign varer
        </Link>
      </div>

      {rateText && (
        <p className="mt-3 text-center text-[11px] text-slate-500">
          {rateText}
        </p>
      )}

      <section className="mt-8">
        <h2 className="text-base font-bold text-slate-900">
          Største prisforskjeller akkurat nå
        </h2>
        <p className="mt-1 text-[11px] text-slate-500">
          Godkjent sammenligning av samme vare i begge land.
        </p>
        <div className="mt-3 space-y-3">
          {!top && !topError && (
            <p className="py-5 text-center text-xs text-slate-400" role="status">
              Henter sammenligninger …
            </p>
          )}
          {topError && (
            <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5 text-center">
              <p className="text-sm text-slate-700">
                Kunne ikke hente sammenligningene.
              </p>
              <button
                onClick={() => setTopAttempt((v) => v + 1)}
                className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-[#165D39]"
              >
                <RefreshCw size={14} />
                Prøv igjen
              </button>
            </div>
          )}
          {top && !top.items.length && (
            <p className="rounded-2xl border border-[#E5E0D5] bg-white p-5 text-xs leading-relaxed text-slate-500">
              Ingen godkjente sammenligninger har besparelse akkurat nå.
              Søk opp en vare og legg den i handlelisten for å beregne din
              egen besparelse.
            </p>
          )}
          {(top?.items || []).map((row) => (
            <TopSavingsRow
              key={row.match_id}
              row={row}
              onClick={() => navigate(`/produkt/${row.product_id}`)}
            />
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-base font-bold text-slate-900">Din handleliste</h2>
        <Link
          to="/handleliste"
          className="mt-3 flex items-center gap-4 rounded-2xl border border-[#D5DFC4] bg-[#EAF0DC] p-5 transition-colors hover:border-[#ACC9B8]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#165D39]">
            <ShoppingBasket size={22} strokeWidth={1.7} className="text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#17482E]">
              {listSummary == null
                ? "Handlelisten din"
                : listSummary.count > 0
                  ? `${listSummary.count} ${listSummary.count === 1 ? "vare" : "varer"} i listen`
                  : "Handlelisten er tom"}
            </p>
            <p className="mt-0.5 text-xs text-[#45614C]">
              {listSavingText ||
                "Finn varer og se prisoverslaget for hele turen."}
            </p>
          </div>
          <ArrowRight size={18} className="shrink-0 text-[#45614C]" />
        </Link>
      </section>

      <section className="mt-8">
        <h2 className="text-base font-bold text-slate-900">
          Lønner turen seg?
        </h2>
        <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-5">
          <div className="flex items-center gap-2">
            <Fuel size={18} className="text-[#165D39]" />
            <p className="text-sm font-bold text-slate-900">
              Varebesparelse minus drivstoff
            </p>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Besparelse på varer</span>
              <span className="font-bold text-[#165D39]">+624 kr</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">
                Estimert drivstoffkostnad
              </span>
              <span className="font-bold text-amber-700">–138 kr</span>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-xl bg-[#F1F4EB] p-3">
              <span className="text-sm font-bold text-slate-900">
                Reell besparelse
              </span>
              <span className="text-lg font-bold text-[#165D39]">486 kr</span>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
            Eksempel: handleliste med ca. 20 varer og 25 liter diesel til
            Strömstad. Legg inn dine egne varer for din egen beregning.
          </p>
          <Link
            to="/drivstoff"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#165D39] px-4 py-2.5 text-xs font-bold text-[#165D39] transition-colors hover:bg-[#EBF1E6]"
          >
            Se drivstoffpriser <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Populære varer</h2>
          <Link to="/sok" className="text-xs font-semibold text-[#165D39]">
            Se alle →
          </Link>
        </div>
        <div className="mt-3 space-y-3">
          {!catalog && (
            <p className="py-5 text-center text-xs text-slate-400" role="status">
              Laster matvarer …
            </p>
          )}
          {catalog &&
            rows.slice(0, 6).map((vm) => (
              <ProductRow
                key={vm.product.id}
                vm={vm}
                onClick={() => navigate(`/produkt/${vm.product.id}`)}
              />
            ))}
          {catalog && !rows.length && (
            <p className="rounded-2xl border border-[#E5E0D5] bg-white p-5 text-xs text-slate-500">
              Ingen gjeldende svenske priser å vise akkurat nå.
            </p>
          )}
        </div>
      </section>

      <p className="mt-5 pb-2 text-[10px] leading-relaxed text-slate-400">
        Prisene gjelder oppgitt butikk eller nettbutikk og kan variere.
        Tilbudsutvalget dekker ikke hele sortimentet. Besparelser krever en
        godkjent varesammenligning. Prisdata från primat.nu.
      </p>
    </div>
  );
}