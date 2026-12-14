import { CUSTOM_PRODUCT_ID } from "./customShoppingItem.js";
// Felles lagringsflyt for handlelisten. Produktsiden og «+ Legg til 1 pakke» på
// forsiden bruker nøyaktig samme regler for egen liste, eksisterende rad og
// antall. Ingen privat norsk pris utledes noe sted – den lagres bare når
// brukeren selv oppgir den.
import { claimOnce, releaseOnce } from "./uiGuards.js";
import { saveProductDraft } from "./productDraft.js";

const MAX_PACKAGES = 99;

// Én felles opprettelse per bruker: to samtidige kortklikk i samme appøkt deler
// samme pågående forespørsel og kan derfor ikke opprette to handlelister.
const pendingLists = new Map();

export function validPersonalPrice(value) {
  if (value == null || value === "") return null;
  const number = Number(String(value).replace(",", "."));
  return Number.isFinite(number) && number > 0 && number < 100000
    ? number
    : null;
}

export async function ensureShoppingList(entities, userId) {
  if (!userId) throw new Error("Mangler bruker");
  const pending = pendingLists.get(userId);
  if (pending) return pending;
  const run = (async () => {
    const lists =
      (
        await entities.ShoppingLists.filter(
          { created_by_id: userId },
          { limit: 1 },
        )
      ).items || [];
    return (
      lists[0] ||
      (await entities.ShoppingLists.create({
        name: "Min handleliste",
        destination_country: "SE",
      }))
    );
  })();
  pendingLists.set(userId, run);
  try {
    return await run;
  } finally {
    pendingLists.delete(userId);
  }
}

// Én kø per bruker og vare i samme appøkt. To overlappende tillegg av samme vare
// må lese raden etter forrige skriving; ellers regnes begge antallene fra samme
// gamle rad og det ene tillegget forsvinner. Ulike varer, og ulike brukere, har
// hver sin kø og kan derfor fortsatt lagres samtidig.
const addQueues = new Map();

// Legger til hele pakker. En eksisterende rad uten ønsket mengde økes; rader med
// ønsket mengde (kg/l) røres ikke. Egen norsk pris og tidsstempel beholdes når
// kallet ikke oppgir en ny pris, fordi oppdateringen bare sender med feltene
// den faktisk endrer.
export async function addProductToList(
  entities,
  { userId, productId, packages = 1, personalPrice = null },
) {
  if (!userId || !productId || productId === CUSTOM_PRODUCT_ID) throw new Error("Mangler bruker eller vare");
  const key = `${userId}::${productId}`;
  // Køen registreres før første await, så to kall i samme tikk havner i riktig
  // rekkefølge. Den venter bare på at forrige kjøring er ferdig: en feil skal
  // verken låse varen eller skjules for den som kalte lagringen.
  const previous = addQueues.get(key) || Promise.resolve();
  const run = previous.then(() =>
    savePackages(entities, { userId, productId, packages, personalPrice }),
  );
  const settled = run.catch(() => {});
  addQueues.set(key, settled);
  settled.then(() => {
    if (addQueues.get(key) === settled) addQueues.delete(key);
  });
  return run;
}

async function savePackages(
  entities,
  { userId, productId, packages, personalPrice },
) {
  const list = await ensureShoppingList(entities, userId);
  const rows =
    (
      await entities.ShoppingListItems.filter(
        { list_id: list.id, product_id: productId },
        { limit: 20 },
      )
    ).items || [];
  const existing = rows.find((row) => !row.desired_unit);
  const wanted = Math.max(1, Math.floor(Number(packages) || 1));
  const quantity = Math.min(
    MAX_PACKAGES,
    (Number(existing?.quantity) || 0) + wanted,
  );
  const fields = { list_id: list.id, product_id: productId, quantity };
  // Adding more to a previously completed row reopens it.
  if (existing?.checked === true && quantity > Number(existing.quantity || 0)) fields.checked = false;
  const personal = validPersonalPrice(personalPrice);
  if (personal != null) {
    fields.personal_no_price = personal;
    fields.personal_no_price_recorded_at = new Date().toISOString();
  }
  const item = existing
    ? await entities.ShoppingListItems.update(existing.id, fields)
    : await entities.ShoppingListItems.create(fields);
  return { list, item, quantity, existing: Boolean(existing) };
}

// Klikket på et kort. Gjesten sendes til riktig svenske produktside med et
// utkast for én pakke, slik at innloggingen beholder valget. Den innloggede
// brukeren lagrer med én gang. Vernet settes synkront, før første await, så et
// dobbeltklikk aldri rekker å lagre to ganger.
export async function addFromCard({
  auth,
  entities,
  productId,
  holder = null,
  onStart = null,
  localGuest = null,
}) {
  if (holder && !claimOnce(holder)) return { skipped: true };
  onStart?.();
  try {
    if (!(await auth.isAuthenticated())) {
      if (localGuest) {
        await addProductToList(localGuest.entities, { userId: localGuest.userId, productId, packages: 1 });
        return { skipped: false, redirected: false };
      }
      saveProductDraft(productId, { qty: 1, personalPrice: "" });
      auth.redirectToLogin(`/produkt/${productId}`);
      return { skipped: false, redirected: true };
    }
    const me = await auth.me();
    await addProductToList(entities, {
      userId: me.id,
      productId,
      packages: 1,
    });
    return { skipped: false, redirected: false };
  } finally {
    if (holder) releaseOnce(holder);
  }
}

// Knappens tekst. En feil gir knappen tilbake til utgangspunktet, slik at
// brukeren kan prøve på nytt.
export function listAddLabel(status) {
  if (status === "saving") return "Legger til …";
  if (status === "added") return "Lagt til";
  return "+ Legg til 1 pakke";
}