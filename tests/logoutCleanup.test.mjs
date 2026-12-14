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

test("gjesten lagrer lokalt, mens kontoen bruker egne private data", () => {
  const add = detail.slice(detail.indexOf("const addToList = async"), detail.indexOf("// Prisfeltene"));
  assert.match(add, /const authenticated = await base44\.auth\.isAuthenticated\(\)/);
  assert.match(add, /authenticated \? await base44\.auth\.me\(\) : \{ id: GUEST_USER \}/);
  assert.match(add, /authenticated \? base44\.entities : guestEntities\(base44\.entities\)/);
  assert.match(add, /await addProductToList\(entities,/);
  assert.doesNotMatch(add, /redirectToLogin/);
  assert.match(detail, /takeProductDraft\(id\)/);
});

// Toppfeltet er nå en kontomeny: bare for innloggede, og utloggingen skjer
// fortsatt gjennom samme logout fra useAuth – ingen ny utloggingsvei.
const accountMenu = readFileSync("src/components/AccountMenu.jsx", "utf8");

test("innlogget bruker får Konto-knapp, og Logg ut ligger i menyen", () => {
  assert.match(layout, /const \{ isAuthenticated \} = useAuth\(\);/);
  assert.match(layout, /\{isAuthenticated && \(/);
  const gate = layout.slice(layout.indexOf("{isAuthenticated && ("));
  const menuAt = gate.indexOf("<AccountMenu />");
  const outletAt = gate.indexOf("<Outlet />");
  assert.ok(menuAt >= 0, "menyen monteres i toppfeltet");
  assert.ok(
    menuAt < outletAt,
    "menyen ligger innenfor den innloggede grenen, ikke for gjester",
  );
  assert.doesNotMatch(
    layout,
    /onClick=\{\(\) => logout\(\)\}|Logg ut/,
    "utloggingsknappen står ikke lenger løst i toppfeltet",
  );

  assert.match(accountMenu, /const \{ user, logout \} = useAuth\(\);/);
  assert.equal(
    (accountMenu.match(/logout\(/g) || []).length,
    1,
    "utlogging kalles nøyaktig én gang",
  );
  assert.match(accountMenu, /onSelect=\{\(\) => logout\(\)\}/);
  assert.doesNotMatch(
    accountMenu,
    /base44\.auth\.logout|localStorage|redirectToLogin/,
    "ingen ny utloggingsvei ved siden av useAuth",
  );
});

test("gjesteutkastet overlever innloggingsrunden uendret", () => {
  installStorage();
  saveProductDraft("p1", { qty: 3, personalPrice: "24,90" });
  assert.deepEqual(takeProductDraft("p1"), { qty: 3, personalPrice: "24,90" });
  assert.equal(takeProductDraft("p1"), null, "leses nøyaktig én gang");
});