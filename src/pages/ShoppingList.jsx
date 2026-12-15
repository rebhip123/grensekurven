import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { guestEntities, GUEST_USER } from "@/lib/guestList";
import { addCustomShoppingItem, normalizeCustomName } from "@/lib/customShoppingItem";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Plus, Scale, ShoppingBasket } from "lucide-react";
import { createWriteQueue } from "@/lib/saveQueue";
import { loadShoppingData } from "@/lib/homeListSummary";
import { loadAll } from "@/lib/comparisonPagination";
import { mergeReloadedItems } from "@/lib/itemsReload";
import { claimOnce, releaseOnce } from "@/lib/uiGuards";
import { removedItemSnapshot, restoreRemovedItem } from "@/lib/shoppingUndo";
import { guestChecklistRows, readGuestNames, rememberGuestNames } from "@/lib/guestChecklist";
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
import { shoppingStoreGroups } from "@/lib/shoppingStoreGroups";
import { comparisonView } from "@/lib/listSummaryView";
import { compactNokText } from "@/lib/compactPriceDisplay";
import { formatKr } from "@/lib/pricing";

export default function ShoppingList() {
  const { user, isAuthenticated, authChecked, authError } = useAuth();
  const guest = !isAuthenticated;
  const entities = useMemo(() => guest ? guestEntities(base44.entities) : base44.entities, [guest]);
  if (authError || !authChecked) return <p role="status" className="p-4 text-sm">Kunne ikke kontrollere økten. Last siden på nytt for å prøve igjen.</p>;
  return <ShoppingListBody key={guest ? GUEST_USER : user?.id} entities={entities} guest={guest} />;
}

function ShoppingListBody({ entities, guest }) {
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
  const [groupByStore, setGroupByStore] = useState(false);
  const [hideChecked, setHideChecked] = useState(false);
  const [itemsReady, setItemsReady] = useState(false);
  const [priceState, setPriceState] = useState("loading");
  const [guestNames, setGuestNames] = useState({});
  const [customName, setCustomName] = useState("");
  const [addingCustom, setAddingCustom] = useState(false);
  const customSubmit = useRef(false);
  const [lastRemoved, setLastRemoved] = useState(null);
  const [removing, setRemoving] = useState(false);
  const mutationLock = useRef(false);
  const deletingId = useRef(null);
  const removedVersions = useRef({});
  const [listReadError, setListReadError] = useState(false);
  const [itemsReadError, setItemsReadError] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const [listAttempt, setListAttempt] = useState(0);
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
    const rows = await loadAll(entities.ShoppingListItems, { list_id: current.id }, { limit: 100 });
    // En nyere gjeninnlasting har allerede tatt over svaret.
    if (token !== reloadToken.current) return;
    setLoadedItems(
      mergeReloadedItems(rows.filter(row => (removedVersions.current[row.id] || 0) <= startedAt), itemsRef.current, {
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
      save: (id, patch) => entities.ShoppingListItems.update(id, patch),
      onStatus: (id, status, detail) => {
        if (status === "saving")
          setSavingIds((prev) => ({ ...prev, [id]: true }));
        if (status === "saved" && !detail?.more) clearSaving(id);
        if (status === "idle") clearSaving(id);
        if (status === "error") {
          clearSaving(id);
          setMessage(
            "Endringen ble ikke lagret. Handlelisten hentes på nytt.",
          );
          reloadItems().catch(() => setMessage("Endringen er ikke bekreftet lagret. Kontroller listen når du har nett igjen."));
        }
      },
    });
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setListReadError(false);
    (async () => {
      try {
        const me = guest ? { id: GUEST_USER } : await base44.auth.me();
        const listItems =
          (
            await entities.ShoppingLists.filter(
              { created_by_id: me.id },
              { limit: 20 },
            )
          ).items || [];
        if (cancelled) return;
        setLists(listItems);
        const current = listItems[0] || null;
        listRef.current = current;
        setList(current);
      } catch {
        if (!cancelled) setListReadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [listAttempt]);

  useEffect(() => {
    setItemsReady(false);
    setItemsReadError(false);
    setPriceState("loading");
    if (!list) {
      setLoadedItems([]);
      return;
    }
    let cancelled = false;
    (async () => {
      let knownItems = null;
      if (guest) {
        // Local checklist is authoritative even if catalogue or FX reads fail.
        knownItems = await loadAll(entities.ShoppingListItems, { list_id: list.id }, { limit: 100 });
        if (cancelled) return;
        setLoadedItems(knownItems);
        setGuestNames(readGuestNames());
        setItemsReady(true);
      }
      let raw;
      try {
        raw = await loadShoppingData(entities, list.id, knownItems);
      } catch (error) {
        if (!guest) throw error;
        if (!cancelled) setPriceState("unavailable");
        return;
      }
      if (cancelled) return;
      // Do not overwrite guest changes made while prices were being fetched.
      if (!guest) setLoadedItems(raw.items);
      if (guest) {
        rememberGuestNames(itemsRef.current, raw.productsById);
        setGuestNames(readGuestNames());
      }
      setPriceState("ready");
      setProductsById(raw.productsById);
      setObsByProduct(raw.obsByProduct);
      setMatchByProduct(raw.matchByProduct);
      setRate(raw.rateRow);
      setItemsReady(true);
    })().catch(() => {
      if (!cancelled) setItemsReadError(true);
    });
    return () => {
      cancelled = true;
    };
  }, [list, readAttempt, guest]);

  const createList = async () => {
    // Et dobbeltklikk skal aldri gi to lister.
    if (!claimOnce(submitting)) return;
    setCreating(true);
    try {
      const created = await entities.ShoppingLists.create({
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
    // A changed shopping quantity needs a new check-off, not a stale completion.
    const current = itemsRef.current.find(row => row.id === id);
    if (!current || deletingId.current === id) return;
    if (current?.checked === true && ["quantity", "desired_quantity", "desired_unit"].some(key => Object.hasOwn(patch, key) && patch[key] !== current[key])) {
      patch = { ...patch, checked: false };
    }
    applyLocal(id, patch);
    setMessage(null);
    writes.current.queue(id, patch);
  };

  const resetChecked = () => {
    // Only completion changes; preserve every product, quantity and price.
    // The existing per-row queue also serializes this against rapid check-offs.
    const checkedIds = itemsRef.current.filter(row => row.checked === true).map(row => row.id);
    for (const id of checkedIds) updateItem(id, { checked: false });
    setHideChecked(false);
  };

  const updateQty = (item, delta) => {
    const current = itemsRef.current.find((row) => row.id === item.id) || item;
    const next = Math.max(1, Math.min(99, (current.quantity || 1) + delta));
    if (next === (current.quantity || 1)) return;
    updateItem(item.id, { quantity: next, ...(current.checked === true ? { checked: false } : {}) });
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

  const addCustom = async (event) => {
    event.preventDefault();
    if (!itemsReady || !listRef.current || !normalizeCustomName(customName) || !claimOnce(customSubmit)) return;
    setAddingCustom(true);
    setMessage(null);
    try {
      const item = await addCustomShoppingItem(entities, listRef.current.id, customName);
      localVersions.current[item.id] = ++localSeq.current;
      setLoadedItems([...itemsRef.current.filter(row => row.id !== item.id), item]);
      setCustomName("");
    } catch {
      setMessage("Varen ble ikke lagret. Prøv igjen.");
    } finally {
      releaseOnce(customSubmit);
      setAddingCustom(false);
    }
  };

  const removeItem = async (item) => {
    const current = itemsRef.current.find(row => row.id === item.id);
    if (!current || writes.current.saving(item.id) || writes.current.pending(item.id) || !claimOnce(mutationLock)) return;
    deletingId.current = item.id;
    setRemoving(true);
    setMessage(null);
    try {
      const snapshot = removedItemSnapshot(current, listRef.current?.id);
      const name = normalizeCustomName(current.custom_name) || productsById[current.product_id]?.name || (Object.hasOwn(guestNames,current.product_id) ? guestNames[current.product_id] : "Varen");
      await entities.ShoppingListItems.delete(item.id);
      removedVersions.current[item.id] = ++localSeq.current;
      setLoadedItems(itemsRef.current.filter((i) => i.id !== item.id));
      setLastRemoved({ snapshot, name });
    } catch {
      setMessage("Slettingen er ikke bekreftet. Kontroller listen før du prøver igjen.");
      reloadItems().catch(() => {});
    } finally {
      deletingId.current = null;
      releaseOnce(mutationLock);
      setRemoving(false);
    }
  };

  const undoRemove = async () => {
    if (!lastRemoved || !claimOnce(mutationLock)) return;
    setRemoving(true);
    setMessage(null);
    // Consume once: do not send another create after an ambiguous response.
    const { snapshot } = lastRemoved;
    setLastRemoved(null);
    try {
      const restored = await restoreRemovedItem(entities, snapshot, listRef.current?.id);
      localVersions.current[restored.id] = ++localSeq.current;
      setLoadedItems([...itemsRef.current.filter(row => row.id !== restored.id), restored]);
      setHideChecked(false);
    } catch {
      setMessage("Gjenopprettingen er ikke bekreftet. Kontroller listen før du legger til varen igjen.");
      reloadItems().catch(() => {});
    } finally {
      releaseOnce(mutationLock);
      setRemoving(false);
    }
  };

  if (loading) {
    return (
      <p className="px-4 pt-10 text-center text-sm text-slate-500" role="status">
        Laster …
      </p>
    );
  }

  if (listReadError) return <div className="p-4"><h1 className="text-2xl font-bold">Handleliste</h1><p role="alert" className="mt-2 text-sm">Kunne ikke hente handlelisten. Sjekk nettforbindelsen.</p><button type="button" onClick={() => setListAttempt(n => n+1)} className="min-h-[44px] font-semibold text-[#165D39] underline">Prøv igjen</button></div>;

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

  const checklistOnly = guest && priceState !== "ready";
  const rows = checklistOnly ? guestChecklistRows(items, guestNames) : buildShoppingRows(
    items,
    productsById,
    obsByProduct,
    matchByProduct,
    rate,
  );
  // Samme summering som forsiden bruker, slik at de to aldri kan vise ulike tall.
  const okTotals = savingTotals(rows);
  const checkedCount = rows.filter(r => r.item.checked === true).length;
  const orderedRows = [...rows].sort((a,b) => Number(a.item.checked === true) - Number(b.item.checked === true));
  const visibleRows = hideChecked ? orderedRows.filter(r => r.item.checked !== true) : orderedRows;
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

      <Link to="/favoritter" className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-2 text-sm font-bold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]">♡ Mine favoritter</Link>
      {guest && <><p className="mt-2 text-xs text-slate-600">Lagres i denne nettleseren. Ingen konto nødvendig. Listen er separat fra en eventuell kontoliste.</p><a href="/offline/index.html" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#165D39] underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-[#165D39]">Klargjør handleliste uten nett</a></>}
      {message && (
        <p
          role="alert"
          className="mt-3 break-words rounded-xl bg-amber-50 p-3 text-sm text-amber-800"
        >
          {message}
        </p>
      )}

      {lastRemoved && <div className="sticky top-0 z-20 mt-2 flex items-center gap-2 rounded-xl border border-[#D5DFC4] bg-white px-3 py-1 shadow-sm">
        <p role="status" className="min-w-0 flex-1 break-words text-sm">{lastRemoved.name} fjernet</p>
        <button type="button" disabled={removing} onClick={undoRemove} className="min-h-[44px] shrink-0 px-2 font-bold text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50">Angre</button>
        <button type="button" disabled={removing} aria-label="Lukk melding om sletting" onClick={() => setLastRemoved(null)} className="min-h-[44px] min-w-[44px] shrink-0 text-slate-600">×</button>
      </div>}
      {guest && itemsReady && checklistOnly && <div role="status" className="mt-2 rounded-xl border bg-white p-3 text-sm"> {priceState === "loading" ? "Henter priser. Du kan bruke handlelisten imens." : "Prisene er ikke tilgjengelige. Handlelisten kan fortsatt brukes."} {priceState === "unavailable" && <button type="button" onClick={() => setReadAttempt(n => n+1)} className="min-h-[44px] font-semibold text-[#165D39] underline">Hent priser på nytt</button>}</div>}
      {itemsReadError && <div role="alert" className="mt-2 rounded-xl border bg-white p-3 text-sm">Kunne ikke hente varene. Listen er ikke bekreftet tom. <button type="button" onClick={() => setReadAttempt(n => n+1)} className="min-h-[44px] font-semibold text-[#165D39] underline">Prøv igjen</button></div>}
      {!itemsReady && !itemsReadError && <p role="status" className="mt-2 text-sm text-slate-600">Laster varer …</p>}

      <form onSubmit={addCustom} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 text-xs font-semibold text-slate-700">
          Egen vare
          <input type="text" value={customName} maxLength={80}
            onChange={event => setCustomName(event.target.value)} placeholder="F.eks. egg eller brød"
            disabled={!itemsReady || addingCustom}
            className="mt-1 block min-h-[44px] w-full rounded-xl border border-[#D5DFC4] px-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]" />
        </label>
        <button type="submit" disabled={!itemsReady || addingCustom || !normalizeCustomName(customName)}
          className="min-h-[44px] rounded-xl bg-[#165D39] px-4 text-sm font-bold text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
          {addingCustom ? "Lagrer …" : "Legg til"}
        </button>
      </form>

      {!checklistOnly && rows.length > 0 && (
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

      {rows.length > 0 && (
        <section className="mt-3 space-y-1.5" aria-label="Handlefremdrift">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-700" role="status" data-testid="shopping-progress">{checkedCount} av {rows.length} handlet</span>
            <span className="text-xs font-semibold text-slate-600">{rows.length - checkedCount} igjen</span>
          </div>
          <progress aria-label="Varer handlet" max={rows.length} value={checkedCount}
            className="block h-2 w-full overflow-hidden rounded-full accent-[#165D39]" />
          <div className="flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={hideChecked} onClick={() => setHideChecked(v => !v)}
              className="min-h-[44px] rounded-full border border-[#D5DFC4] px-3 text-sm font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
              {hideChecked ? "Vis alle varer" : "Skjul handlet"}
            </button>
            {!checklistOnly && <button type="button" aria-pressed={groupByStore} onClick={() => setGroupByStore(v => !v)}
              className="min-h-[44px] rounded-full border border-[#D5DFC4] px-3 text-sm font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
              {groupByStore ? "Vis vanlig liste" : "Vis etter butikk"}
            </button>}
            {checkedCount > 0 && <button type="button" onClick={resetChecked}
              className="min-h-[44px] rounded-full px-3 text-sm font-semibold text-[#165D39] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
              Nullstill avkryssing
            </button>}
          </div>
          {checkedCount === rows.length && <p className="text-sm font-semibold text-[#165D39]">Alle varer handlet!</p>}
          {hideChecked && checkedCount > 0 && <p className="text-xs text-slate-600">Handlet er skjult, men inngår fortsatt i totalprisen.</p>}
        </section>
      )}
      {!checklistOnly && groupByStore && rows.length > 0 && <p className="mb-2 text-xs text-slate-600">Gruppert etter prisgrunnlag, ikke lagerstatus. Nettpriser er ikke lokale butikkpriser.</p>}
      <div className="mt-2 space-y-1.5">
        {(!checklistOnly && groupByStore ? shoppingStoreGroups(visibleRows) : [{key:"all", rows:visibleRows}]).map(group => (
          <section key={group.key} className="space-y-1.5">
            {!checklistOnly && groupByStore && <h2 className="pt-2 text-sm font-bold text-slate-800">{group.label} · {group.rows.length}</h2>}
        {group.rows.map((r) => {
          if (r.custom || r.offline) {
            const name = r.custom ? normalizeCustomName(r.item.custom_name) || "Egen vare" : r.name;
            const checked = r.item.checked === true;
            const saving = Boolean(savingIds[r.item.id]);
            return (
              <article key={r.item.id} className={`rounded-xl border border-[#E5E0D5] p-2 ${checked ? "bg-[#F1F4EE]" : "bg-white"}`}>
                <div className="flex items-center gap-2">
                  <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                    <input type="checkbox" aria-label={`Handlet ${name}`} checked={checked} disabled={removing}
                      onChange={event => updateItem(r.item.id, { checked: event.target.checked })}
                      className="h-6 w-6 cursor-pointer accent-[#165D39]" />
                  </label>
                  <div className="min-w-0 flex-1">
                    <h3 className={`break-words text-sm font-bold ${checked ? "text-slate-600 line-through" : "text-slate-900"}`}>{name}</h3>
                    <p className="text-xs text-slate-600">{r.custom ? "Egen vare · uten pris" : "Pris ikke tilgjengelig"}</p>
                    {!r.custom && r.item.desired_quantity != null && <p className="text-xs text-slate-600">Ønsket: {r.item.desired_quantity} {r.item.desired_unit}</p>}
                  </div>
                  <button type="button" onClick={() => removeItem(r.item)} disabled={saving || removing}
                    aria-label={`Fjern ${name}`} className="min-h-[44px] rounded-full px-2 text-sm text-slate-600 disabled:opacity-50">Fjern</button>
                </div>
                {(!r.offline || r.custom || r.item.desired_quantity == null) && <div className="flex items-center gap-2 pl-12">
                  <button type="button" aria-label={`Færre av ${name}`} disabled={removing || r.item.quantity <= 1} onClick={() => updateQty(r.item,-1)} className="min-h-[44px] min-w-[44px] rounded-full border border-[#D5DFC4] text-lg disabled:opacity-50">−</button>
                  <span className="text-sm font-semibold" aria-label={`Antall ${name}`}>{r.item.quantity}</span>
                  <button type="button" aria-label={`Flere av ${name}`} disabled={removing || r.item.quantity >= 99} onClick={() => updateQty(r.item,1)} className="min-h-[44px] min-w-[44px] rounded-full border border-[#D5DFC4] text-lg disabled:opacity-50">+</button>
                </div>}
              </article>
            );
          }
          const view = shoppingRowView(r, { obsByProduct, rate });
          return (
            <ShoppingRow
              key={r.item.id}
              view={view}
              checked={r.item.checked === true}
              onCheck={(checked) => updateItem(r.item.id, { checked })}
              saving={removing || Boolean(savingIds[r.item.id])}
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
          </section>
        ))}

        {itemsReady && rows.length === 0 && (
          <div className="rounded-3xl border border-dashed border-[#D8D2C4] bg-white p-8 text-center">
            <p className="text-base font-semibold text-slate-900">
              Listen er tom
            </p>
            <p className="mt-1 break-words text-sm text-slate-600">
              Søk etter varer eller legg til en egen vare.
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