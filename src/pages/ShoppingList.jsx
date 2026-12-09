import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Plus, Scale, ShoppingBasket } from "lucide-react";
import { createWriteQueue } from "@/lib/saveQueue";
import { mergeReloadedItems } from "@/lib/itemsReload";
import { claimOnce, releaseOnce } from "@/lib/uiGuards";
import {
  buildShoppingRows,
  savingTotals,
  swedishEstimate,
} from "@/lib/shopping";
import { shoppingCoverage, shoppingRowView } from "@/lib/shoppingRowView";
import { useTabActiveTick } from "@/lib/useTabActiveTick";
import GuidedNote from "@/components/shopping/GuidedNote";
import NoListCard from "@/components/shopping/NoListCard";
import ShoppingOwnPrice from "@/components/shopping/ShoppingOwnPrice";
import ShoppingRow from "@/components/shopping/ShoppingRow";
import ShoppingTotals from "@/components/shopping/ShoppingTotals";
import SwedishEstimate from "@/components/shopping/SwedishEstimate";
import { swedishPriceBreakdown } from "@/lib/shoppingPriceBreakdown";
import { comparisonView } from "@/lib/listSummaryView";
import { compactNokText } from "@/lib/compactPriceDisplay";
import { formatKr } from "@/lib/pricing";

export default function ShoppingList() {
  const [lists, setLists] = useState([]);
  const [list, setList] = useState(null);
  const [items, setItems] = useState([]);
  const [productsById, setProductsById] = useState({});
  const [obsByProduct, setObsByProduct] = useState({});
  const [matchByProduct, setMatchByProduct] = useState({});
  const [rate, setRate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [message, setMessage] = useState(null);
  const [savingIds, setSavingIds] = useState({});
  const [creating, setCreating] = useState(false);
  // Sannheten for raske trykk: raden oppdateres lokalt med en gang, og skrives
  // gjennom en kø som garanterer at siste antall vinner – også når svar kommer
  // tilbake i en annen rekkefølge enn de ble sendt.
  const itemsRef = useRef([]);
  const listRef = useRef(null);
  const submitting = useRef(false);
  // En gjeninnlasting er bare sann på hentetidspunktet: rader som er endret
  // etterpå beholder den lokale mengden, og det eldste svaret forkastes.
  const localSeq = useRef(0);
  const localVersions = useRef({});
  const reloadToken = useRef(0);
  // Priser og valutakurs vurderes på nytt når fanen blir aktiv igjen. Radene
  // regnes fra råvarene som allerede ligger i minnet, så dette gir bare en ny
  // rendring: mengder, ulagrede inndata og rader i skrivekøen beholdes.
  useTabActiveTick();

  const setLoadedItems = (next) => {
    itemsRef.current = next;
    setItems(next);
  };

  const applyLocal = (id, patch) => {
    localSeq.current += 1;
    localVersions.current[id] = localSeq.current;
    itemsRef.current = itemsRef.current.map((row) =>
      row.id === id ? { ...row, ...patch } : row,
    );
    setItems(itemsRef.current);
  };

  const clearSaving = (id) =>
    setSavingIds((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });

  const reloadItems = async () => {
    const current = listRef.current;
    if (!current) return;
    const token = ++reloadToken.current;
    const startedAt = localSeq.current;
    const rows =
      (
        await base44.entities.ShoppingListItems.filter(
          { list_id: current.id },
          { limit: 200 },
        )
      ).items || [];
    // En nyere gjeninnlasting har allerede tatt over svaret.
    if (token !== reloadToken.current) return;
    setLoadedItems(
      mergeReloadedItems(rows, itemsRef.current, {
        startedAt,
        versionOf: (id) => localVersions.current[id] || 0,
        busy: (id) =>
          Boolean(writes.current?.saving(id) || writes.current?.pending(id)),
      }),
    );
  };

  const writes = useRef(null);
  if (!writes.current) {
    writes.current = createWriteQueue({
      save: (id, patch) => base44.entities.ShoppingListItems.update(id, patch),
      onStatus: (id, status, detail) => {
        if (status === "saving")
          setSavingIds((prev) => ({ ...prev, [id]: true }));
        if (status === "saved" && !detail?.more) clearSaving(id);
        if (status === "idle") clearSaving(id);
        if (status === "error") {
          clearSaving(id);
          setMessage(
            "Endringen ble ikke lagret. Antallet er hentet på nytt fra listen.",
          );
          reloadItems().catch(() => {});
        }
      },
    });
  }

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        const listItems =
          (
            await base44.entities.ShoppingLists.filter(
              { created_by_id: me.id },
              { limit: 20 },
            )
          ).items || [];
        setLists(listItems);
        const current = listItems[0] || null;
        listRef.current = current;
        setList(current);
      } catch {
        setMessage(
          "Kunne ikke laste handlelisten. Last siden på nytt for å prøve igjen.",
        );
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!list) {
      setLoadedItems([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const its =
        (
          await base44.entities.ShoppingListItems.filter(
            { list_id: list.id },
            { limit: 200 },
          )
        ).items || [];
      const ids = its.map((i) => i.product_id);
      const prods = ids.length
        ? (
            await base44.entities.Products.filter(
              { id: { $in: ids } },
              { limit: 200 },
            )
          ).items || []
        : [];
      const allIds = prods.map((p) => p.id);
      const matches = allIds.length
        ? (
            await base44.entities.ProductMatches.filter(
              {
                $or: [
                  { no_product_id: { $in: allIds } },
                  { se_product_id: { $in: allIds } },
                ],
                status: "approved",
              },
              { limit: 100 },
            )
          ).items || []
        : [];
      const relatedIds = [
        ...new Set(
          matches
            .map((m) =>
              allIds.includes(m.no_product_id)
                ? m.se_product_id
                : m.no_product_id,
            )
            .filter(Boolean),
        ),
      ];
      const related = relatedIds.length
        ? (
            await base44.entities.Products.filter(
              { id: { $in: relatedIds } },
              { limit: 100 },
            )
          ).items || []
        : [];
      const allProductIds = [...allIds, ...relatedIds];
      const obs = allProductIds.length
        ? (
            await base44.entities.PriceObservations.filter(
              { product_id: { $in: allProductIds }, is_current: true },
              { limit: 400 },
            )
          ).items || []
        : [];
      if (cancelled) return;
      const grouped = {};
      for (const o of obs) (grouped[o.product_id] ||= []).push(o);
      const matchByProduct = {};
      for (const m of matches) {
        matchByProduct[m.no_product_id] = m;
        matchByProduct[m.se_product_id] = m;
      }
      setLoadedItems(its);
      setProductsById(
        Object.fromEntries([...prods, ...related].map((p) => [p.id, p])),
      );
      setObsByProduct(grouped);
      setMatchByProduct(matchByProduct);
    })().catch(() => {
      if (!cancelled)
        setMessage(
          "Kunne ikke laste varene i listen. Last siden på nytt for å prøve igjen.",
        );
    });
    return () => {
      cancelled = true;
    };
  }, [list]);

  useEffect(() => {
    base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 })
      .then((r) => setRate(r.items?.[0] || null))
      .catch(() => {});
  }, []);

  const createList = async () => {
    // Et dobbeltklikk skal aldri gi to lister.
    if (!claimOnce(submitting)) return;
    setCreating(true);
    try {
      const created = await base44.entities.ShoppingLists.create({
        name: "Min handleliste",
        destination_country: "SE",
      });
      setLists((prev) => [created, ...prev]);
      listRef.current = created;
      setList(created);
    } catch {
      setMessage("Kunne ikke opprette listen. Prøv igjen.");
    } finally {
      releaseOnce(submitting);
      setCreating(false);
    }
  };

  // Skjermen oppdateres med en gang, skrivingen går gjennom køen. Da teller
  // hvert aksepterte trykk, og den nyeste verdien er den som lagres.
  const updateItem = (id, patch) => {
    applyLocal(id, patch);
    setMessage(null);
    writes.current.queue(id, patch);
  };

  const updateQty = (item, delta) => {
    const current = itemsRef.current.find((row) => row.id === item.id) || item;
    const next = Math.max(1, Math.min(99, (current.quantity || 1) + delta));
    if (next === (current.quantity || 1)) return;
    updateItem(item.id, { quantity: next });
  };

  const setMode = (item, mode) => {
    const product = productsById[item.product_id];
    if (mode === "amount") {
      updateItem(item.id, {
        desired_quantity:
          item.desired_quantity ??
          (item.quantity || 1) * (product?.quantity || 1),
        desired_unit: product?.unit || "stk",
      });
    } else {
      updateItem(item.id, { desired_quantity: null, desired_unit: null });
    }
  };

  const commitAmount = (item) => {
    const raw = drafts[item.id];
    if (raw == null) return;
    const v = parseFloat(String(raw).replace(",", "."));
    if (!isFinite(v) || v <= 0) return;
    setDrafts((prev) => ({ ...prev, [item.id]: undefined }));
    updateItem(item.id, { desired_quantity: v });
  };

  const commitPersonalPrice = (item) => {
    const draft = drafts[`no-${item.id}`];
    if (draft == null) return;
    const value = Number(String(draft).replace(",", "."));
    if (String(draft).trim() === "")
      updateItem(item.id, {
        personal_no_price: null,
        personal_no_price_recorded_at: null,
      });
    else if (Number.isFinite(value) && value > 0 && value < 100000)
      updateItem(item.id, {
        personal_no_price: value,
        personal_no_price_recorded_at: new Date().toISOString(),
      });
    else
      setMessage(
        "Oppgi en norsk pris over 0, eller tøm feltet for å fjerne referanseprisen.",
      );
  };

  const removeItem = async (item) => {
    try {
      await base44.entities.ShoppingListItems.delete(item.id);
      setLoadedItems(itemsRef.current.filter((i) => i.id !== item.id));
    } catch {
      setMessage("Varen ble ikke fjernet. Prøv igjen.");
    }
  };

  if (loading) {
    return (
      <p className="px-4 pt-10 text-center text-sm text-slate-500" role="status">
        Laster …
      </p>
    );
  }

  if (!list) {
    return (
      <div className="px-2 pt-2 sm:px-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Handleliste
        </h1>
        {message && (
          <p
            role="alert"
            className="mt-3 break-words rounded-xl bg-amber-50 p-3 text-sm text-amber-800"
          >
            {message}
          </p>
        )}
        <NoListCard creating={creating} onCreate={createList} />
      </div>
    );
  }

  const rows = buildShoppingRows(
    items,
    productsById,
    obsByProduct,
    matchByProduct,
    rate,
  );
  // Samme summering som forsiden bruker, slik at de to aldri kan vise ulike tall.
  const okTotals = savingTotals(rows);
  const comparable = (r) =>
    r.noReferenceCost != null && r.seReferenceCost != null;
  const okRows = rows.filter((r) => r.cmp.status === "ok" && comparable(r));
  const guidedRows = rows.filter(
    (r) => r.cmp.status === "guided" && comparable(r),
  );
  const demoRows = rows.filter(
    (r) => r.cmp.status === "demo" && comparable(r),
  );
  const approxRows = okRows.filter((r) => r.cmp.approx);
  // Svensk prisoverslag gjelder hele pakker; sammenligningen gjelder valgt mengde.
  const estimate = swedishEstimate(rows);
  const coverage = shoppingCoverage(rows);
  const demoNoTotal = demoRows.reduce((s, r) => s + r.noReferenceCost, 0);
  const demoSeTotal = demoRows.reduce((s, r) => s + r.seReferenceCost, 0);
  const demoPct =
    demoNoTotal > 0 ? Math.round((1 - demoSeTotal / demoNoTotal) * 100) : null;

  return (
    <div className="px-4 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Handleliste
        </h1>
        <Link
          to="/sok"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#165D39] px-4 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
        >
          <Plus size={16} /> Legg til varer
        </Link>
      </div>

      {message && (
        <p
          role="alert"
          className="mt-3 break-words rounded-xl bg-amber-50 p-3 text-sm text-amber-800"
        >
          {message}
        </p>
      )}

      {rows.length > 0 && (
        <section className="mt-2 rounded-xl border border-[#D5DFC4] bg-[#EAF0DC] px-3 py-2">
          <p className="text-xs font-semibold text-[#17482E]">{rows.length} {rows.length === 1 ? "vare" : "varer"} i handlelisten</p>
          {estimate.estimate != null ? <p className="break-words text-lg font-bold text-[#17482E]">
            {compactNokText("ca. " + formatKr(estimate.estimate))} i Sverige
          </p> : <p className="text-sm font-semibold text-slate-700">Svensk prisoverslag mangler</p>}
          <p className="text-xs text-[#45614C]">Hele pakker · {estimate.coverage} av {estimate.total} varer med pris · uten pant, medlemspriser og reise</p>
          <p className="mt-1 break-words text-xs font-semibold text-slate-700">{comparisonView({ saving: okTotals.saving, count: okTotals.count, total: rows.length }).headline} for valgt mengde · {okTotals.count}/{rows.length} sammenlignet</p>
          {guidedRows.length > 0 && <p className="text-xs text-amber-800">{guidedRows.length} veiledende – ikke inkludert i bekreftet besparelse</p>}
          {demoRows.length > 0 && <p className="text-xs text-amber-800">{demoRows.length} eksempelvarer – ikke ekte besparelse</p>}
          <details className="mt-1">
            <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">Se prisoppsummering og vilkår</summary>
      {/* Sammenligningen for valgt mengde står først; pakkeoverslaget er et
          utlegg for hele pakker og kommer etter. */}
      {rows.length > 0 && (
        <ShoppingTotals
          okTotals={okTotals}
          demo={{
            count: demoRows.length,
            noTotal: demoNoTotal,
            seTotal: demoSeTotal,
            pct: demoPct,
          }}
          totalRows={rows.length}
          approxCount={approxRows.length}
          missing={coverage.withoutComparison}
          rate={rate}
        />
      )}

      {estimate.estimate != null && (
        <SwedishEstimate
          estimate={estimate.estimate}
          count={estimate.coverage}
          total={estimate.total}
          missing={coverage.withoutSwedishPrice}
          demoCount={coverage.demoSwedish}
          breakdown={swedishPriceBreakdown(rows)}
        />
      )}

      {demoRows.length > 0 && okRows.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-100/80 px-4 py-3">
          <ShoppingBasket size={16} className="mt-0.5 shrink-0 text-amber-700" />
          <p className="break-words text-sm text-amber-900">
            {demoRows.length} av {rows.length} varer er eksempelberegning og
            inngår ikke i totalsummen.
          </p>
        </div>
      )}

      <GuidedNote guidedRows={guidedRows} totalRows={rows.length} />

      {approxRows.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-[#F1EEE6] px-4 py-3">
          <Scale size={16} className="mt-0.5 shrink-0 text-slate-500" />
          <p className="break-words text-sm leading-snug text-slate-600">
            Sammenligningen gjelder {okRows.length} av {rows.length} varer.
            Egenregistrerte norske priser gjelder bare din liste. Valutakurs,
            pakningsstørrelser og butikkvalg påvirker prisoverslaget.
          </p>
        </div>
      )}

          </details>
        </section>
      )}

      <div className="mt-2 space-y-1.5">
        {rows.map((r) => {
          const view = shoppingRowView(r, { obsByProduct, rate });
          return (
            <ShoppingRow
              key={r.item.id}
              view={view}
              saving={Boolean(savingIds[r.item.id])}
              onRemove={() => removeItem(r.item)}
              controls={{
                mode: r.mode,
                quantity: r.item.quantity,
                amountValue: drafts[r.item.id] ?? r.item.desired_quantity ?? "",
                unit: r.item.desired_unit || "stk",
                saving: Boolean(savingIds[r.item.id]),
                onMode: (mode) => setMode(r.item, mode),
                onQty: (delta) => updateQty(r.item, delta),
                onAmountChange: (value) =>
                  setDrafts((previous) => ({
                    ...previous,
                    [r.item.id]: value,
                  })),
                onCommitAmount: () => commitAmount(r.item),
                onUnitChange: (unit) =>
                  updateItem(r.item.id, { desired_unit: unit }),
              }}
              ownPrice={
                view.canRecordOwnPrice ? (
                  <ShoppingOwnPrice
                    id={r.item.id}
                    unitLabel={r.product?.sold_by_weight ? "kg" : "samme pakke"}
                    value={
                      drafts[`no-${r.item.id}`] ??
                      r.item.personal_no_price ??
                      ""
                    }
                    onChange={(event) =>
                      setDrafts((previous) => ({
                        ...previous,
                        [`no-${r.item.id}`]: event.target.value,
                      }))
                    }
                    onBlur={() => commitPersonalPrice(r.item)}
                    recorded={Boolean(r.personal)}
                  />
                ) : null
              }
            />
          );
        })}

        {rows.length === 0 && (
          <div className="rounded-3xl border border-dashed border-[#D8D2C4] bg-white p-8 text-center">
            <p className="text-base font-semibold text-slate-900">
              Listen er tom
            </p>
            <p className="mt-1 break-words text-sm text-slate-600">
              Søk etter varer og legg dem til.
            </p>
            <Link
              to="/sok"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#165D39] px-5 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2"
            >
              Søk etter varer
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}