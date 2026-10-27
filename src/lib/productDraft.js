// Utkastet som skal overleve innloggingsrunden når en gjest trykker «Legg i
// handleliste» på en vare: antall pakker og brukerens egen norske pris.
// Leses nøyaktig én gang (take), slik at et gammelt utkast aldri lagres på nytt.
const key = (productId) => `vare-utkast:${productId}`;

export function saveProductDraft(productId, draft) {
  if (!productId) return;
  try {
    sessionStorage.setItem(key(productId), JSON.stringify(draft));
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
    const draft = JSON.parse(raw);
    return draft && typeof draft === "object" ? draft : null;
  } catch {
    return null;
  }
}