// Utkastet som skal overleve innloggingsrunden når en gjest trykker «Legg i
// handleliste» på en vare: antall pakker og brukerens egen norske pris.
// Leses nøyaktig én gang (take), slik at et gammelt utkast aldri lagres på nytt.
//
// Utkastet er privat. Det får derfor en levetid, og det ryddes ved utlogging:
// en annen bruker på samme maskin skal aldri få en tidligere brukers antall
// eller egenpris inn i skjemaet – heller ikke når forrige økt ble avsluttet
// utenfor appen (utløpt token, lukket fane som ble gjenåpnet).
const PREFIX = "vare-utkast:";
const MAX_AGE_MS = 30 * 60 * 1000;

const key = (productId) => `${PREFIX}${productId}`;

export function saveProductDraft(productId, draft) {
  if (!productId) return;
  try {
    sessionStorage.setItem(
      key(productId),
      JSON.stringify({ draft, savedAt: Date.now() }),
    );
  } catch {
    // Uten sessionStorage (privat modus) går innloggingen uten utkast.
  }
}

export function takeProductDraft(productId) {
  if (!productId) return null;
  try {
    const raw = sessionStorage.getItem(key(productId));
    if (!raw) return null;
    sessionStorage.removeItem(key(productId));
    const stored = JSON.parse(raw);
    const draft = stored?.draft;
    const savedAt = Number(stored?.savedAt);
    if (!draft || typeof draft !== "object") return null;
    // Et utkast uten tidsstempel kommer fra en eldre versjon, og et utløpt
    // utkast kan tilhøre en annen bruker: begge forkastes.
    if (!Number.isFinite(savedAt) || Date.now() - savedAt > MAX_AGE_MS)
      return null;
    return draft;
  } catch {
    return null;
  }
}

// Kalles ved utlogging og når en økt er avvist: ingen private utkast skal bli
// stående i nettleseren for neste bruker.
export function clearProductDrafts() {
  try {
    const keys = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const name = sessionStorage.key(i);
      if (name && name.startsWith(PREFIX)) keys.push(name);
    }
    keys.forEach((name) => sessionStorage.removeItem(name));
  } catch {
    // Uten sessionStorage er det ingenting å rydde.
  }
}