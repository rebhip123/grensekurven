export const SHOPPING_SCROLL_KEY = "grensekurven-shopping-scroll-v1";

export function shouldShowShoppingActionBar({
  hasOverlay = false,
  inputFocused = false,
  loading = false,
  listReadError = false,
  hasList = true,
} = {}) {
  if (loading || listReadError || !hasList) return false;
  if (hasOverlay || inputFocused) return false;
  return true;
}

export function saveShoppingScroll(y, storage = globalThis.sessionStorage) {
  try {
    if (!storage) return;
    const pos = Math.max(0, Math.round(Number(y) || 0));
    storage.setItem(SHOPPING_SCROLL_KEY, String(pos));
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function takeShoppingScroll(storage = globalThis.sessionStorage) {
  try {
    if (!storage) return null;
    const raw = storage.getItem(SHOPPING_SCROLL_KEY);
    if (raw == null) return null;
    storage.removeItem(SHOPPING_SCROLL_KEY);
    const val = Number(raw);
    return Number.isFinite(val) && val >= 0 ? val : null;
  } catch {
    return null;
  }
}
