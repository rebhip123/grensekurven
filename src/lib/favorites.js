// Only catalogue IDs, separate checked account and guest scopes. No prices or personal list data.
const PREFIX = "grensekurven-favorites-v1:";
const validId = id => typeof id === "string" && id.length > 0 && id.length <= 128 && id !== "custom:manual";
export function favoriteScope({authChecked, authError, isAuthenticated, user}) {
  if (!authChecked || authError) return null;
  return isAuthenticated ? (user?.id ? "account:" + user.id : null) : "guest";
}
function key(scope) {
  if (typeof scope !== "string" || !(scope === "guest" || scope.startsWith("account:") && scope.length > 8)) throw Error("Uavklart økt");
  return PREFIX + scope;
}
export function readFavorites(scope, storage = globalThis.localStorage) {
  const raw = storage.getItem(key(scope));
  if (raw === null) return [];
  const ids = JSON.parse(raw);
  if (!Array.isArray(ids) || ids.length > 100 || !ids.every(validId) || new Set(ids).size !== ids.length) throw Error("Ugyldige favoritter");
  return ids;
}
export function setFavorite(scope, id, wanted, storage = globalThis.localStorage) {
  if (!validId(id)) throw Error("Ugyldig vare");
  const ids = readFavorites(scope, storage);
  const next = wanted ? (ids.includes(id) ? ids : [...ids,id]) : ids.filter(v=>v!==id);
  if (next.length > 100) throw Error("Maks 100 favoritter");
  storage.setItem(key(scope),JSON.stringify(next));
  return next;
}
