import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  ShoppingBasket,
  ArrowRight,
  Fuel,
  Tag,
  ListPlus,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { formatKr, isUsablePrice, rateStatusLine } from "@/lib/pricing";
import {
  buildShoppingRows,
  savingTotals,
  swedishEstimate,
} from "@/lib/shopping";
import OfferRow from "@/components/OfferRow";
import HomeComparisons from "@/components/home/HomeComparisons";
import CategoryIcon from "@/components/CategoryIcon";
import { Image } from "@/components/ui/image";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import { CATEGORY_LINKS } from "@/lib/categoryLinks";

// Den kontrollerte, frilagte grisen – samme motiv, lue og kr-mynt som originalen.
const PIG_URL =
  "https://media.base44.com/images/public/6adcbd4790fd01b211662fbc/65a0e71fe_Rosasparegrismedmyntogstrikkelue.png";

// Oppsummeringen regnes alltid fra råvarene som er hentet, aldri fra et lagret
// beløp. Da kan aldersgrensene vurderes på nytt uten nye nettverkskall.
function summarizeList(raw) {
  const rows = buildShoppingRows(
    raw.items,
    raw.productsById,
    raw.obsByProduct,
    raw.matchByProduct,
    raw.rateRow,
  );
  // Besparelse: samme summering som i handlelisten, det vil si bare par der
  // begge priser er nylig kontrollert, og alltid for brukerens valgte mengde.
  const totals = savingTotals(rows);
  // Prisoverslag og prisdekning regnes over de samme varene: bare dem som
  // faktisk inngår i det svenske beløpet.
  const swedish = swedishEstimate(rows);
  return {
    count: swedish.total,
    priced: swedish.coverage,
    estimate: swedish.estimate,
    saving: totals.saving != null && totals.saving > 0 ? totals.saving : null,
  };
}

export default function Home() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [rate, setRate] = useState(null);
  const [offers, setOffers] = useState(null);
  const [listSummary, setListSummary] = useState(null);
  // Råvarene bak oppsummeringen, slik at beløpet kan regnes på nytt når fanen
  // blir aktiv – uten ny henting og uten å miste noe.
  const listRaw = useRef(null);
  const tabTick = useTabActiveTick();

  // Ukens tilbud: gjeldende tilbud fra verifiserte lokale butikker
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [ratePage, offerPage] = await Promise.all([
          base44.entities.ExchangeRates.filter(
            { currency: "SEK" },
            { sort: "-rate_date", limit: 1 },
          ),
          base44.entities.PriceObservations.filter(
            { price_type: "offer", is_current: true },
            { limit: 200 },
          ),
        ]);
        if (cancelled) return;
        const rateRow = ratePage.items?.[0] || null;
        setRate(rateRow);
        // Samme regler som varesøket: startdato, sluttdato, dokumentert
        // kontrolltidspunkt og eksempeldata. Fremtidige og ugyldige tilbud
        // regnes aldri som gjeldende.
        const valid = (offerPage.items || []).filter(
          (o) =>
            o.store_country === "SE" &&
            o.location_verified === true &&
            o.channel !== "online" &&
            isUsablePrice(o),
        );
        const ids = [...new Set(valid.map((o) => o.product_id))];
        const prods = ids.length
          ? (
              await base44.entities.Products.filter(
                { id: { $in: ids } },
                { limit: 100 },
              )
            ).items
          : [];
        if (cancelled) return;
        const byId = Object.fromEntries(prods.map((p) => [p.id, p]));
        // Fordel tilbudene jevnt mellom butikkene, maks to fra hver
        const byStore = {};
        for (const o of valid)
          (byStore[o.store_name || "Ukjent butikk"] ||= []).push(o);
        const picked = [];
        for (const list of Object.values(byStore))
          picked.push(...list.slice(0, 2));
        setOffers({
          items: picked
            .slice(0, 6)
            .map((obs) => ({ obs, product: byId[obs.product_id] })),
          total: valid.length,
        });
      } catch {
        if (!cancelled) setOffers({ items: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Handlelisteoppsummering: antall varer, prisdekning, overslag og gyldig besparelse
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
        const [related, obs] = await Promise.all([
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
        ]);
        if (cancelled) return;
        const rateRow = ratePage.items?.[0] || null;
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
        const raw = {
          items,
          productsById,
          obsByProduct,
          matchByProduct,
          rateRow,
        };
        listRaw.current = raw;
        setListSummary(summarizeList(raw));
      } catch {
        if (!cancelled) setListSummary({ count: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Blir fanen aktiv igjen, vurderes de samme råvarene på nytt. Har en pris
  // eller kurs passert aldersgrensen mens fanen lå i bakgrunnen, forsvinner
  // besparelsen i stedet for å stå igjen som bekreftet.
  useEffect(() => {
    if (!tabTick || !listRaw.current) return;
    setListSummary(summarizeList(listRaw.current));
  }, [tabTick]);

  const shortcuts = [
    { label: "Matvarer", icon: Search, action: () => navigate("/sok") },
    {
      label: "Ukens tilbud",
      icon: Tag,
      action: () =>
        document
          .getElementById("ukens-tilbud")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    },
    { label: "Handleliste", icon: ListPlus, action: () => navigate("/handleliste") },
    { label: "Drivstoff", icon: Fuel, action: () => navigate("/drivstoff") },
  ];

  const hasList = (listSummary?.count || 0) > 0;
  const estimateText =
    hasList && listSummary.estimate != null
      ? `Svensk prisoverslag: ca. ${formatKr(listSummary.estimate).replace(/ kr$/, "")} NOK`
      : "Svensk prisoverslag mangler";

  const submitSearch = (e) => {
    e.preventDefault();
    navigate(
      query.trim() ? `/sok?q=${encodeURIComponent(query.trim())}` : "/sok",
    );
  };

  return (
    <div className="px-4 pt-5">
      {/* 1. Kompakt topp: grisen frittstående på krembakgrunnen */}
      <header className="flex items-center gap-3">
        <Image
          src={PIG_URL}
          alt="Grensekurven-gris med kr-mynt og strikkelue"
          className="h-14 w-14 shrink-0"
          fittingType="fit"
        />
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Grensekurven
          </h1>
          <p className="text-sm font-medium text-[#165D39]">
            Planlegg. Sammenlign. Spar.
          </p>
        </div>
      </header>

      {/* 2. Søk høyt på siden – samme søkeflyt som før */}
      <form onSubmit={submitSearch} role="search" className="mt-4">
        <div className="flex items-center gap-2 rounded-2xl border border-[#E5E0D5] bg-white px-4 py-2.5 shadow-sm focus-within:border-[#165D39]">
          <Search size={20} className="shrink-0 text-[#165D39]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Søk etter vare eller merke"
            aria-label="Søk etter vare eller merke"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-slate-900 outline-none placeholder:text-slate-400"
          />
          <button
            type="submit"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#165D39] text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
            aria-label="Søk"
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </form>

      {/* 3. Kategorier fra det eksisterende utvalget */}
      <section aria-label="Kategorier" className="mt-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {CATEGORY_LINKS.map((category) => (
            <Link
              key={category.id}
              to={`/sok?kategori=${category.id}`}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white px-3.5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
            >
              <CategoryIcon
                category={category.id}
                size={16}
                className="text-[#165D39]"
              />
              {category.name}
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Fire utvalgte sammenligninger (godkjente varepar) */}
      <HomeComparisons />

      {/* 5. Fire snarveier i to kolonner */}
      <section className="mt-6 grid grid-cols-2 gap-3">
        {shortcuts.map(({ label, icon: Icon, action }) => (
          <button
            key={label}
            onClick={action}
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white px-4 py-3 text-left transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF1E6]">
              <Icon size={17} strokeWidth={1.8} className="text-[#165D39]" />
            </span>
            <span className="text-sm font-bold text-slate-900">{label}</span>
          </button>
        ))}
      </section>

      {/* 6. Din handleliste – samme tall og prisdekning som før */}
      <section className="mt-6">
        <h2 className="text-base font-bold text-slate-900">Din handleliste</h2>
        {listSummary == null ? (
          <p className="mt-3 py-4 text-center text-xs text-slate-400" role="status">
            Henter handlelisten …
          </p>
        ) : !hasList ? (
          <Link
            to="/handleliste"
            className="mt-3 flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-[#165D39] px-4 py-3.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
          >
            <ListPlus size={18} />
            Lag din første handleliste
          </Link>
        ) : (
          <Link
            to="/handleliste"
            className="mt-3 flex items-center gap-4 rounded-2xl border border-[#E5E0D5] bg-white p-4 transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#165D39]">
              <ShoppingBasket size={20} strokeWidth={1.7} className="text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">
                {listSummary.count} {listSummary.count === 1 ? "vare" : "varer"}
                {" · "}
                {estimateText}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {listSummary.priced != null
                  ? `Prisdekning: ${listSummary.priced} av ${listSummary.count} varer har gjeldende pris`
                  : "Prisdekning mangler"}
                {listSummary.saving != null && (
                  <>
                    {" · "}
                    <span className="font-semibold text-[#165D39]">
                      Ca. {formatKr(listSummary.saving).replace(/ kr$/, "")} kr lavere i Sverige
                    </span>
                  </>
                )}
              </p>
            </div>
            <ArrowRight size={18} className="shrink-0 text-slate-400" />
          </Link>
        )}
      </section>

      {/* 7. Ukens tilbud */}
      <section id="ukens-tilbud" className="mt-8 scroll-mt-4">
        <h2 className="text-base font-bold text-slate-900">Ukens tilbud</h2>
        <p className="mt-1 text-[11px] text-slate-500">
          Gjeldende tilbud fra verifiserte lokale butikker.
        </p>
        <div className="mt-3 space-y-3">
          {offers == null && (
            <p className="py-4 text-center text-xs text-slate-400" role="status">
              Henter tilbud …
            </p>
          )}
          {offers && offers.items?.length > 0 && (
            <>
              {offers.items.map(({ obs, product }, i) => (
                <OfferRow
                  key={`${obs.id}-${i}`}
                  product={product}
                  obs={obs}
                  rate={rate}
                  onClick={() =>
                    product ? navigate(`/produkt/${product.id}`) : navigate("/sok")
                  }
                />
              ))}
              <p className="text-[10px] leading-relaxed text-slate-500">
                Beløp i SEK med omtrentlig NOK-verdi. Svenske kjedepriser uten
                verifisert sted vises ikke her, kun i Matvarer.
              </p>
            </>
          )}
          {offers && (!offers.items || !offers.items.length) && (
            <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
              <p className="text-xs leading-relaxed text-slate-500">
                Ingen gjeldende tilbud fra verifiserte lokale butikker akkurat
                nå. Vanlige priser, inkludert kjedereferanser, finner du i
                varesøket.
              </p>
              <Link
                to="/sok"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#165D39]"
              >
                Gå til Matvarer <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </div>
      </section>

      <p className="mt-5 pb-2 text-[10px] leading-relaxed text-slate-400">
        {rateStatusLine(rate)} Prisene gjelder oppgitt butikk eller nettbutikk
        og kan variere.
        Tilbudsutvalget dekker ikke hele sortimentet. Besparelser krever en
        godkjent og nylig kontrollert varesammenligning.
      </p>
    </div>
  );
}