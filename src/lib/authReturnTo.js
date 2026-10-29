// Shared by the auth pages (Login, Register, and any page that resumes a flow
// after sign-in, e.g. the MCP OAuth consent page). Keep the redirect
// validation in one place — it is security-sensitive and easy to drift.

// Bootstrap params that are never part of a destination path.
const STRIPPED_PARAMS = [
  "access_token",
  "clear_access_token",
  "app_id",
  "app_base_url",
  "functions_version",
  "from_url",
];

// Where may a post-login destination come from? Our own origin, plus the app's
// published base URL — the SDK builds its login redirect from that host, so a
// destination captured there has a different origin than the running preview.
// Only the PATH of an accepted URL is ever used, so the origin itself is never
// navigated to.
function allowedOrigins() {
  const origins = new Set([window.location.origin]);
  const base = import.meta.env?.VITE_BASE44_APP_BASE_URL;
  if (base) {
    try {
      origins.add(new URL(base).origin);
    } catch {
      // Ugyldig base-URL skal aldri åpne for en ekstern destinasjon.
    }
  }
  return origins;
}

// The same-origin check alone is not enough: a value like /.//evil.com or
// /\evil.com parses same-origin but normalizes to a protocol-relative
// //evil.com when assigned to location.href — an open redirect. So require the
// resolved path to be exactly one leading slash (no "//" prefix, no backslash).
function safePath(raw) {
  if (!raw) return null;
  try {
    const url = new URL(raw, window.location.origin);
    if (!allowedOrigins().has(url.origin)) return null;
    for (const p of STRIPPED_PARAMS) url.searchParams.delete(p);
    const path = url.pathname + url.search;
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
      return null;
    return path;
  } catch {
    return null;
  }
}

// Resolve the post-login destination. `returnTo` is the app's own param;
// `from_url` is what base44.auth.redirectToLogin()/loginWithProvider() attach
// (e.g. a guest sent to login from a product page). Both go through the same
// validation, and `returnTo` wins when both are present.
export function safeReturnTo() {
  const params = new URLSearchParams(window.location.search);
  return safePath(params.get("returnTo")) || safePath(params.get("from_url")) || "/";
}

// Bygger en intern lenke som tar vare på returadressen gjennom hele
// innloggingsrunden (glemt passord, registrering og tilbake). Forsiden legges
// aldri i nettadressen, og mengde/privat pris holdes utenfor – returadressen er
// bare en sti, aldri et utkast.
export function withReturnTo(path, returnTo) {
  if (!returnTo || returnTo === "/") return path;
  const [base, query] = path.split("?");
  const params = new URLSearchParams(query || "");
  params.set("returnTo", returnTo);
  return `${base}?${params.toString()}`;
}