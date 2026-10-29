import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PUBLIC_HOME, clearPrivateSessionData } from "../src/lib/sessionExit.js";
import { saveProductDraft, takeProductDraft } from "../src/lib/productDraft.js";

// Samme sessionStorage-flate som nettleseren, slik at oppryddingen testes mot
// det ekte API-et (length/key) og ikke en forenklet attrap.
function installStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  globalThis.sessionStorage = {
    get length() {
      return store.size;
    },
    key: (index) => [...store.keys()][index] ?? null,
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  return store;
}

const draftRow = (draft) => JSON.stringify({ draft, savedAt: Date.now() });

// Utlogging skal rydde både private utkast og bufrede private visninger.
test("utlogging rydder private utkast og hele visningscachen", () => {
  const store = installStorage({
    "vare-utkast:a": draftRow({ qty: 2, personalPrice: "31,50" }),
    "vare-utkast:b": draftRow({ qty: 1 }),
    "annet": "beholdes",
  });
  let cleared = 0;
  clearPrivateSessionData({ queryClient: { clear: () => (cleared += 1) } });

  assert.deepEqual([...store.keys()], ["annet"], "bare private utkast fjernes");
  assert.equal(cleared, 1, "visningscachen tømmes nøyaktig én gang");
  assert.equal(takeProductDraft("a"), null, "ingen egenpris blir stående");
});

test("opprydding uten cache eller lagring kaster ikke", () => {
  delete globalThis.sessionStorage;
  assert.doesNotThrow(() => clearPrivateSessionData());
  assert.doesNotThrow(() => clearPrivateSessionData({ queryClient: {} }));
});

test("utlogging lander på den offentlige forsiden", () => {
  assert.equal(PUBLIC_HOME, "/");
});

// Koden som faktisk kjører ved utlogging og avvist økt. React-komponentene kan
// ikke monteres uten nettleser, så kontrakten leses fra kilden – samme grep som
// faneaktiveringstesten bruker.
const auth = readFileSync("src/lib/AuthContext.jsx", "utf8");
const layout = readFileSync("src/components/Layout.jsx", "utf8");
const detail = readFileSync("src/pages/ProductDetail.jsx", "utf8");

test("utloggingsfunksjonen rydder privat tilstand og bruker den offentlige forsiden", () => {
  assert.match(
    auth,
    /import \{ PUBLIC_HOME, clearPrivateSessionData \} from '@\/lib\/sessionExit'/,
  );
  assert.match(auth, /clearPrivateSessionData\(\{ queryClient: queryClientInstance \}\)/);
  assert.match(auth, /base44\.auth\.logout\(PUBLIC_HOME\)/);
  assert.doesNotMatch(
    auth,
    /base44\.auth\.logout\(window\.location\.href\)/,
    "utlogging skal ikke bli stående på en privat side",
  );
});

test("avvist økt rydder privat tilstand før appen lastes på nytt", () => {
  const rejected = auth.slice(
    auth.indexOf("error.status === 401"),
    auth.indexOf("const logout"),
  );
  assert.match(rejected, /clearPrivateSessionData\(\{ queryClient: queryClientInstance \}\)/);
  assert.match(rejected, /window\.location\.reload\(\)/);
});

test("vellykket innlogging rydder ikke gjesteutkastet", () => {
  const successPath = auth.slice(
    auth.indexOf("setUser(currentUser)"),
    auth.indexOf("error.status === 401"),
  );
  assert.ok(successPath.length > 0, "fant den vellykkede innloggingsgrenen");
  assert.doesNotMatch(successPath, /clearPrivateSessionData|clearProductDrafts/);
});

test("utkastet lagres før gjesten sendes til innlogging", () => {
  const guestBranch = detail.slice(
    detail.indexOf("if (!(await base44.auth.isAuthenticated()))"),
    detail.indexOf("const me = await base44.auth.me()"),
  );
  assert.match(guestBranch, /saveProductDraft\(id, \{ qty, personalPrice \}\)/);
  assert.match(guestBranch, /redirectToLogin/);
  assert.match(detail, /takeProductDraft\(id\)/);
});

// Selve knappen: bare for innloggede, koblet til utloggingsfunksjonen.
test("innlogget bruker får en tydelig Logg ut-knapp i eksisterende stil", () => {
  assert.match(layout, /const \{ user, isAuthenticated, logout \} = useAuth\(\);/);
  assert.match(layout, /\{isAuthenticated && \(/);
  assert.match(layout, /onClick=\{\(\) => logout\(\)\}/);
  assert.match(layout, /<LogOut size=\{13\} \/> Logg ut/);
  // Knappen skal ikke finnes i utlogget tilstand.
  const gate = layout.slice(layout.indexOf("{isAuthenticated && ("));
  assert.ok(
    gate.indexOf("Logg ut") < gate.indexOf("<Outlet />"),
    "knappen ligger innenfor den innloggede grenen",
  );
});

test("gjesteutkastet overlever innloggingsrunden uendret", () => {
  installStorage();
  saveProductDraft("p1", { qty: 3, personalPrice: "24,90" });
  assert.deepEqual(takeProductDraft("p1"), { qty: 3, personalPrice: "24,90" });
  assert.equal(takeProductDraft("p1"), null, "leses nøyaktig én gang");
});