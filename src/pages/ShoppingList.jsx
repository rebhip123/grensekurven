import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { guestEntities, GUEST_USER } from "@/lib/guestList";
import { addCustomShoppingItem, normalizeCustomName } from "@/lib/customShoppingItem";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { List, Plus, Scale, ShoppingBasket, Store, Trash2 } from "lucide-react";
import { favoriteScope } from "@/lib/favorites";
import { planPresetMerge } from "@/lib/presetLists";
import {
  saveShoppingScroll,
  shouldShowShoppingActionBar,
  takeShoppingScroll,
} from "@/lib/shoppingActionBar";
import OwnPriceDialog from "@/components/shopping/OwnPriceDialog";
import FavoritesSheet from "@/components/shopping/FavoritesSheet";
import PresetListsSheet from "@/components/shopping/PresetListsSheet";
import MineListerSheet from "@/components/shopping/MineListerSheet";
import StoreComparisonSheet from "@/components/shopping/StoreComparisonSheet";
import MoreActionsMenu from "@/components/shopping/MoreActionsMenu";
import TripCalculator from "@/components/shopping/TripCalculator";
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
  swedishCheckoutEstimate,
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

export default function ShoppingList() {
  const { user, isAuthenticated, authChecked, authError } = useAuth();
  const guest = !isAuthenticated;
  const entities = useMemo(() => guest ? guestEntities(base44.entities) : base44.entities, [guest]);
  if (authError || !authChecked) return <p role="status" className="p-4 text-sm">Kunne ikke kontrollere økten. Last siden på nytt for å prøve igjen.</p>;
  const favScope = favoriteScope({ authChecked, authError, isAuthenticated, user });
  return <ShoppingListBody key={guest ? GUEST_USER : user?.id} entities={entities} guest={guest} favScope={favScope} />;
}

function ShoppingListBody({ entities, guest, favScope }) {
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
  const [showMineLister, setShowMineLister] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const [showStores, setShowStores] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [editingOwnPriceId, setEditingOwnPriceId] = useState(null);
  const [itemsReady, setItemsReady] = useState(false);
  const [priceState, setPriceState] = useState("loading");
  const [guestNames, setGuestNames] = useState({});
  const [customName, setCustomName] = useState("");
  const [showCustom, setShowCustom] = useState(false);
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
  const itemsRef = useRef([]);
  const listRef = useRef(null);
  const submitting = useRef(false);
  const localSeq = useRef(0);
  const localVersions = useRef({});
  const reloadToken = useRef(0);
  const scrollRestored = useRef(false);
  const dialogScrollY = useRef(null);
  useTabActiveTick();

  // Hide fixed bottom action bar while an input/textarea/select is focused (mobile keyboard).
  useEffect(() => {
    const isField = (el) => {
      if (!el) return false;
      const tag = el.tagName?.toUpperCase();
      if (tag === "TEXTAREA" || tag === "SELECT") return true;
      if (tag === "INPUT") {
        const t = (el.type || "").toLowerCase();
        return !["checkbox", "radio", "button", "submit"].includes(t);
      }
      return false;
    };
    const onFocusIn = (e) => {
      if (isField(e.target)) setInputFocused(true);
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!isField(document.activeElement)) setInputFocused(false);
      }, 60);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  // Restore scroll position when returning from Matvarer (/sok) once list items are mounted.
  useEffect(() => {
    if (!itemsReady || scrollRestored.current) return;
    scrollRestored.current = true;
    const saved = takeShoppingScroll();
    if (saved != null && saved > 0) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => window.scrollTo({ top: saved, behavior: "auto" }));
      });
    }
  }, [itemsReady]);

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

  // Refresh catalog prices in place without collapsing rows or jumping scroll position.
  const refreshPricesInPlace = async (currentListId, knownItems) => {
    try {
      const raw = await loadShoppingData(entities, currentListId, knownItems);
      if (guest) {
        rememberGuestNames(itemsRef.current, raw.productsById);
        setGuestNames(readGuestNames());
      }
      setProductsById(raw.productsById);
      setObsByProduct(raw.obsByProduct);
      setMatchByProduct(raw.matchByProduct);
      setRate(raw.rateRow);
      setPriceState("ready");
    } catch {
      if (guest) setPriceState("unavailable");
    }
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

  const updateItem = (id, patch) => {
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
      setShowCustom(false);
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

  const openOwnPrice = (itemId) => {
    dialogScrollY.current = window.scrollY;
    setEditingOwnPriceId(itemId);
  };

  const closeOwnPrice = () => {
    const savedY = dialogScrollY.current;
    dialogScrollY.current = null;
    setEditingOwnPriceId(null);
    if (savedY != null) {
      window.requestAnimationFrame(() => window.scrollTo({ top: savedY, behavior: "auto" }));
    }
  };

  const saveOwnPrice = async (itemId, patch) => {
    const saved = await entities.ShoppingListItems.update(itemId, patch);
    localSeq.current += 1;
    localVersions.current[itemId] = localSeq.current;
    itemsRef.current = itemsRef.current.map((row) =>
      row.id === itemId ? { ...row, ...saved } : row,
    );
    setItems(itemsRef.current);
  };

  const mergeAddMany = async (entries) => {
    if (!claimOnce(mutationLock)) return;
    try {
      let currentList = listRef.current;
      if (!currentList) {
        currentList = await entities.ShoppingLists.create({
          name: "Min handleliste",
          destination_country: "SE",
        });
        setLists((prev) => [currentList, ...prev]);
        listRef.current = currentList;
        setList(currentList);
      }
      const { toCreate, toUpdate, skippedIds } = planPresetMerge(itemsRef.current, entries);
      const created = [];
      const updated = [];
      let failed = false;

      // Apply updates first one by one, committing each confirmed write locally so partial failure never corrupts counts.
      for (const entry of toUpdate) {
        try {
          const saved = await entities.ShoppingListItems.update(entry.id, entry.patch);
          localVersions.current[entry.id] = ++localSeq.current;
          itemsRef.current = itemsRef.current.map((row) =>
            row.id === entry.id ? { ...row, ...saved } : row,
          );
          setItems(itemsRef.current);
          updated.push(saved);
        } catch {
          failed = true;
          break;
        }
      }

      if (!failed) {
        for (const input of toCreate) {
          try {
            const item = await entities.ShoppingListItems.create({
              ...input,
              list_id: currentList.id,
            });
            localVersions.current[item.id] = ++localSeq.current;
            itemsRef.current = [...itemsRef.current.filter((row) => row.id !== item.id), item];
            setItems(itemsRef.current);
            created.push(item);
          } catch {
            failed = true;
            break;
          }
        }
      }

      if (created.length || updated.length) {
        refreshPricesInPlace(currentList.id, itemsRef.current);
      }

      if (failed) {
        setMessage(
          created.length || updated.length
            ? `Lagringen ble delvis avbrutt. ${created.length} lagt til og ${updated.length} oppdatert. Kontroller handlelisten.`
            : "Kunne ikke lagre varene. Kontroller handlelisten og prøv igjen.",
        );
      } else if (created.length && updated.length) {
        setMessage(`La til ${created.length} ${created.length === 1 ? "ny vare" : "nye varer"} og økte antallet på ${updated.length} eksisterende.`);
      } else if (created.length) {
        setMessage(`La til ${created.length} ${created.length === 1 ? "vare" : "varer"} i handlelisten.`);
      } else if (updated.length) {
        setMessage(`Økte antallet på ${updated.length} eksisterende ${updated.length === 1 ? "vare" : "varer"}.`);
      } else if (skippedIds.length) {
        setMessage("Valgte varer har allerede maks antall (99) i handlelisten.");
      }
    } finally {
      releaseOnce(mutationLock);
    }
  };

  const copyList = async () => {
    const lines = rows.map((r) => {
      const name = r.custom ? normalizeCustomName(r.item.custom_name) || "Egen vare" : r.product?.name || r.name || "Vare";
      const price = r.seSekCost != null ? ` – ${r.seSekCost.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SEK` : "";
      return `${r.item.checked ? "[x]" : "[ ]"} ${r.item.quantity}x ${name}${price}`;
    });
    const text = ["Handleliste (Grensekurven)", ...lines].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Handlelisten er kopiert.");
    } catch {
      setMessage("Kunne ikke kopiere automatisk i denne nettleseren.");
    }
  };

  const printList = () => {
    try {
      window.print();
    } catch {
      setMessage("Kunne ikke åpne utskrift.");
    }
  };

  const clearAllItems = async () => {
    if (!claimOnce(mutationLock)) return;
    setRemoving(true);
    setMessage(null);
    try {
      const all = [...itemsRef.current];
      for (const item of all) {
        await entities.ShoppingListItems.delete(item.id);
        removedVersions.current[item.id] = ++localSeq.current;
      }
      setLoadedItems([]);
      setLastRemoved(null);
      setHideChecked(false);
    } catch {
      setMessage("Kunne ikke tømme hele listen. Kontroller listen.");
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

  if (listReadError) return <div className="p-4"><h1 className="text-xl font-bold tracking-tight text-slate-900">Handleliste</h1><p role="alert" className="mt-2 text-sm">Kunne ikke hente handlelisten. Sjekk nettforbindelsen.</p><button type="button" onClick={() => setListAttempt(n => n+1)} className="min-h-[44px] font-semibold text-[#165D39] underline">Prøv igjen</button></div>;

  if (!list) {
    return (
      <div className="px-2 pt-2 sm:px-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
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
  const estimate = swedishCheckoutEstimate(rows);
  const coverage = shoppingCoverage(rows);
  const demoNoTotal = demoRows.reduce((s, r) => s + r.noReferenceCost, 0);
  const demoSeTotal = demoRows.reduce((s, r) => s + r.seReferenceCost, 0);
  const demoPct =
    demoNoTotal > 0 ? Math.round((1 - demoSeTotal / demoNoTotal) * 100) : null;
  const comparison = comparisonView({ saving: okTotals.saving, count: okTotals.count, total: rows.length });
  const isPartialComparison = okTotals.count > 0 && okTotals.count < rows.length;
  const customEntryOpen = rows.length === 0 || showCustom;

  const hasOverlay =
    showMineLister ||
    showFavorites ||
    showPresets ||
    showStores ||
    menuOpen ||
    editingOwnPriceId != null;
  const showActionBar = shouldShowShoppingActionBar({
    hasOverlay,
    inputFocused,
    loading,
    listReadError,
    hasList: Boolean(list),
  });

  return (
    <div className="px-2 pb-24 pt-2 sm:px-4">
      {/* Kompakt toppheader med bare tittel og Mer-meny */}
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight tracking-tight text-slate-900">Handleliste</h1>
          {guest && <p className="text-xs text-slate-600">Gjesteliste · lagres lokalt</p>}
        </div>
        <MoreActionsMenu
          hasItems={rows.length > 0}
          guest={guest}
          hideChecked={hideChecked}
          groupByStore={groupByStore}
          onToggleHideChecked={() => setHideChecked((v) => !v)}
          onToggleGroupByStore={() => setGroupByStore((v) => !v)}
          onCopy={copyList}
          onPrint={printList}
          onToggleCustom={() => setShowCustom((v) => !v)}
          onClearAll={clearAllItems}
          onOpenChange={setMenuOpen}
        />
      </div>

      {message && (
        <p
          role="alert"
          className="mt-2 break-words rounded-xl bg-amber-50 p-3 text-sm text-amber-800"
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

      {/* Kompakt sammendrag øverst: Matbesparelse, svensk totalpris, norsk sammenligning, dekning og Sammenlign butikker */}
      {!checklistOnly && rows.length > 0 && (
        <section data-testid="shopping-summary" className="mt-1.5 rounded-2xl border border-[#D5DFC4] bg-[#EAF0DC] px-2.5 py-2">
          <div className="grid min-w-0 grid-cols-2 gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold leading-tight text-[#45614C]">
                {isPartialComparison ? "Delvis besparelse" : "Matbesparelse"}
              </p>
              <p data-testid="saving-headline" className="mt-0.5 break-words text-[15px] font-bold leading-tight tabular-nums text-[#17482E] min-[375px]:text-base">
                {!comparison.hasBasis
                  ? "Ikke beregnet"
                  : comparison.equal
                    ? "Samme pris"
                    : okTotals.saving > 0
                      ? `Spar ca. ${Math.round(okTotals.saving).toLocaleString("nb-NO")} kr`
                      : `Ca. ${Math.round(Math.abs(okTotals.saving)).toLocaleString("nb-NO")} kr dyrere`}
              </p>
              <p data-testid="no-comparison-coverage" className="mt-0.5 text-[11px] leading-tight tabular-nums text-[#45614C]">
                Norsk sammenligning: {okTotals.count}/{rows.length}
              </p>
            </div>
            <div className="min-w-0 border-l border-[#D5DFC4] pl-2">
              <p className="text-[11px] font-semibold leading-tight text-[#45614C]">
                {estimate.isProvisional ? "Foreløpig svensk sum" : "Svensk totalpris"}
              </p>
              {estimate.estimateSek != null ? (
                <>
                  <p className="mt-0.5 break-words text-[15px] font-bold leading-tight tabular-nums text-[#17482E] min-[375px]:text-base">
                    {estimate.estimateSek.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SEK
                  </p>
                  {estimate.estimate != null ? (
                    <p className="text-[11px] font-medium leading-tight tabular-nums text-[#45614C]">
                      ca. {Math.round(estimate.estimate).toLocaleString("nb-NO")} NOK
                    </p>
                  ) : (
                    <p className="text-[11px] font-medium leading-tight text-amber-800">
                      NOK utilgjengelig
                    </p>
                  )}
                </>
              ) : estimate.estimate != null ? (
                <p className="mt-0.5 break-words text-[15px] font-bold leading-tight tabular-nums text-[#17482E]">
                  ca. {Math.round(estimate.estimate).toLocaleString("nb-NO")} NOK
                </p>
              ) : (
                <p className="mt-0.5 break-words text-xs font-semibold text-amber-800">Mangler svensk pris</p>
              )}
              <p data-testid="se-price-coverage" className="mt-0.5 text-[11px] leading-tight tabular-nums text-[#45614C]">
                Svensk pris: {estimate.coverage}/{estimate.total}
              </p>
            </div>
          </div>

          {okTotals.count > 0 && (
            <p data-testid="no-comparison-total" className="mt-1 text-[11px] font-medium leading-tight tabular-nums text-[#17482E]">
              Norsk: ca. {Math.round(okTotals.noTotal).toLocaleString("nb-NO")} kr
              {isPartialComparison ? ` (for ${okTotals.count} av ${rows.length} varer)` : ""}
            </p>
          )}

          {estimate.depositEstimateSek > 0 && <p className="mt-0.5 text-[11px] text-[#45614C] tabular-nums">Inkl. dokumentert pant: {estimate.depositEstimateSek.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SEK (utenfor varebesparelse)</p>}
          {estimate.hasUnknownDeposit && <p className="mt-0.5 text-[11px] font-medium text-amber-900">Pant kan komme i tillegg.</p>}
          {estimate.fxMissing && <p className="mt-0.5 text-[11px] font-medium text-amber-900">Valutakurs mangler/utdatert – viser kun SEK.</p>}
          {guidedRows.length > 0 && <p className="mt-0.5 text-[11px] text-amber-800">{guidedRows.length} veiledende · ikke med i besparelsen</p>}
          {demoRows.length > 0 && <p className="mt-0.5 text-[11px] text-amber-800">{demoRows.length} eksempelvarer – ikke ekte besparelse</p>}

          <div className="mt-1 flex items-center justify-between gap-2 border-t border-[#D5DFC4] pt-1">
            <button
              type="button"
              data-testid="compare-stores-btn"
              onClick={() => setShowStores(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#165D39]/30 bg-white/90 px-2.5 text-xs font-bold text-[#165D39] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]"
            >
              <Store size={14} aria-hidden="true" />
              Sammenlign butikker
            </button>
            <details className="min-w-0">
              <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
                Detaljer <span aria-hidden="true" className="ml-1">›</span>
              </summary>
              <div className="mt-2 space-y-2 pb-1">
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
                {(estimate.estimateSek != null || estimate.estimate != null) && (
                  <SwedishEstimate
                    estimate={estimate.estimate}
                    estimateSek={estimate.estimateSek}
                    count={estimate.coverage}
                    total={estimate.total}
                    missing={coverage.withoutSwedishPrice}
                    demoCount={coverage.demoSwedish}
                    fxMissing={estimate.fxMissing}
                    hasUnknownDeposit={estimate.hasUnknownDeposit}
                    isProvisional={estimate.isProvisional}
                    breakdown={swedishPriceBreakdown(rows)}
                  />
                )}
                {demoRows.length > 0 && okRows.length > 0 && (
                  <div className="flex items-start gap-2 rounded-2xl bg-amber-100/80 px-3 py-2.5">
                    <ShoppingBasket size={16} className="mt-0.5 shrink-0 text-amber-700" />
                    <p className="break-words text-xs text-amber-900">
                      {demoRows.length} av {rows.length} varer er eksempelberegning og inngår ikke i totalsummen.
                    </p>
                  </div>
                )}
                <GuidedNote guidedRows={guidedRows} totalRows={rows.length} />
                {approxRows.length > 0 && (
                  <div className="flex items-start gap-2 rounded-2xl bg-[#F1EEE6] px-3 py-2.5">
                    <Scale size={16} className="mt-0.5 shrink-0 text-slate-500" />
                    <p className="break-words text-xs leading-snug text-slate-600">
                      Sammenligningen gjelder {okRows.length} av {rows.length} varer. Egenregistrerte priser gjelder bare din liste. Valutakurs, pakningsstørrelser og butikkvalg påvirker prisoverslaget.
                    </p>
                  </div>
                )}
              </div>
            </details>
          </div>
        </section>
      )}

      <form onSubmit={addCustom} id="shopping-custom-entry" data-testid="shopping-custom-entry" className={customEntryOpen ? "mt-2 flex min-w-0 items-center gap-2" : "hidden"}>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Egen vare</span>
          <input type="text" value={customName} maxLength={80}
            onChange={event => setCustomName(event.target.value)} placeholder="Legg til egen vare"
            disabled={!itemsReady || addingCustom}
            className="block min-h-[44px] w-full rounded-xl border border-[#D5DFC4] bg-white px-3 text-base text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]" />
        </label>
        <button type="submit" disabled={!itemsReady || addingCustom || !normalizeCustomName(customName)}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-[#165D39] bg-white px-3 text-sm font-bold text-[#165D39] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
          <Plus size={16} aria-hidden="true" />{addingCustom ? "Lagrer …" : "Legg til"}
        </button>
      </form>

      {/* Slank fremdriftslinje (Skjul handlet og butikkgruppering ligger kompakt i Mer-menyen) */}
      {rows.length > 0 && (
        <section data-testid="shopping-list-toolbar" className="mt-2 px-0.5" aria-label="Handlefremdrift">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700" role="status" data-testid="shopping-progress">
              {checkedCount} av {rows.length} handlet
              {hideChecked && checkedCount > 0 && " (skjult – inngår fortsatt i sum)"}
            </span>
            <span className="text-slate-500 tabular-nums">
              {checkedCount === rows.length ? "Alle handlet!" : `${rows.length - checkedCount} igjen`}
            </span>
          </div>
          <progress aria-label="Varer handlet" max={rows.length} value={checkedCount}
            className="mt-1 block h-1.5 w-full overflow-hidden rounded-full accent-[#165D39]" />
        </section>
      )}

      {!checklistOnly && groupByStore && rows.length > 0 && (
        <p className="mt-1.5 px-0.5 text-xs text-slate-600">
          Gruppert etter prisgrunnlag, ikke lagerstatus. Egne priser og nettpriser er ikke bekreftede butikkpriser.
        </p>
      )}

      <div data-testid="shopping-items" className="mt-2 space-y-1.5">
        {(!checklistOnly && groupByStore ? shoppingStoreGroups(visibleRows) : [{key:"all", rows:visibleRows}]).map(group => (
          <section key={group.key} className="space-y-1.5">
            {!checklistOnly && groupByStore && <h2 className="pt-2 text-sm font-bold text-slate-800">{group.label} · {group.rows.length}</h2>}
        {group.rows.map((r) => {
          if (r.custom || r.offline) {
            const name = r.custom ? normalizeCustomName(r.item.custom_name) || "Egen vare" : r.name;
            const checked = r.item.checked === true;
            const saving = Boolean(savingIds[r.item.id]);
            return (
              <article key={r.item.id} data-testid="shopping-custom-row" className={`rounded-xl border p-2 ${checked ? "border-[#D5DFC4] bg-[#F1F4EE]" : "border-[#E5E0D5] bg-white"}`}>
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
                    aria-label={`Fjern ${name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50"><Trash2 size={18} aria-hidden="true" /></button>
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
              onEditOwnPrice={() => openOwnPrice(r.item.id)}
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
              Trykk på + Legg til varer eller Mine lister nederst for å komme i gang.
            </p>
          </div>
        )}
      </div>

      {!checklistOnly && rows.length > 0 && (
        <TripCalculator confirmedFoodSaving={okTotals.count > 0 ? okTotals.saving : null} />
      )}
      {guest && <p className="mt-3 px-1 text-xs leading-snug text-slate-600">Lagres i denne nettleseren. Ingen konto nødvendig. Listen er separat fra en eventuell kontoliste.</p>}

      {/* Fast handlingsrad rett over hovedmenyen med 5 faner. Skjules når modal/meny eller tastatur er aktivt. */}
      {showActionBar && (
        <div
          data-testid="shopping-bottom-action-bar"
          role="region"
          aria-label="Handlinger for handleliste"
          className="fixed inset-x-0 bottom-[calc(63px+env(safe-area-inset-bottom))] z-30 border-t border-[#E5E0D5] bg-[#F9F7F2]/95 px-2 py-1.5 backdrop-blur"
        >
          <div className="mx-auto grid max-w-2xl grid-cols-2 gap-2">
            <Link
              to="/sok?fra=handleliste"
              data-testid="bottom-add-items-btn"
              onClick={() => saveShoppingScroll(window.scrollY)}
              className="flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#165D39] px-3 text-sm font-bold text-white hover:bg-[#124c2f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-1"
            >
              <Plus size={18} aria-hidden="true" />
              Legg til varer
            </Link>
            <button
              type="button"
              data-testid="bottom-mine-lister-btn"
              onClick={() => setShowMineLister(true)}
              className="flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#165D39] bg-white px-3 text-sm font-bold text-[#165D39] hover:bg-[#EBF1E6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-1"
            >
              <List size={18} aria-hidden="true" />
              Mine lister
            </button>
          </div>
        </div>
      )}

      <MineListerSheet
        open={showMineLister}
        onClose={() => setShowMineLister(false)}
        checkedCount={checkedCount}
        onOpenPresets={() => setShowPresets(true)}
        onOpenFavorites={() => setShowFavorites(true)}
        onShopAgain={resetChecked}
      />
      <StoreComparisonSheet
        open={showStores}
        onClose={() => setShowStores(false)}
        rows={rows}
        obsByProduct={obsByProduct}
        productsById={productsById}
        matchByProduct={matchByProduct}
        rate={rate}
      />
      <OwnPriceDialog
        open={editingOwnPriceId != null}
        onClose={closeOwnPrice}
        row={rows.find((r) => r.item.id === editingOwnPriceId) || null}
        rate={rate}
        onSave={saveOwnPrice}
      />
      <FavoritesSheet
        open={showFavorites}
        onClose={() => setShowFavorites(false)}
        scope={favScope}
        entities={entities}
        rate={rate}
        onAddMany={mergeAddMany}
      />
      <PresetListsSheet
        open={showPresets}
        onClose={() => setShowPresets(false)}
        entities={entities}
        rate={rate}
        onAddPreset={mergeAddMany}
      />
    </div>
  );
}
