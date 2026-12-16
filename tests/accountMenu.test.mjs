import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

// Kontomenyen kontrolleres uten nettleser: innloggingen erstattes av en isolert
// tilstand med en talt logout, så både bruker- og gjestetilstand kan rendres.
const srcDir = new URL("../src/", import.meta.url).pathname;
const stubPath = new URL("./stubs/authStub.jsx", import.meta.url).pathname;

const LONG_EMAIL =
  "fornavn.etternavn.deltager.forste.ekstra@eksempelforetak-grensehandel.no";

async function withLayout(state, run) {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: {
      alias: [
        { find: "@/lib/AuthContext", replacement: stubPath },
        { find: "@", replacement: srcDir },
      ],
    },
  });
  try {
    const stub = await server.ssrLoadModule(stubPath);
    stub.resetLogoutCalls();
    stub.authState.isAuthenticated = state.isAuthenticated;
    stub.authState.user = state.user ?? null;
    const { default: Layout } = await server.ssrLoadModule(
      "/src/components/Layout.jsx",
    );
    const { default: AccountMenu } = await server.ssrLoadModule(
      "/src/components/AccountMenu.jsx",
    );
    return await run({ Layout, AccountMenu, stub });
  } finally {
    await server.close();
  }
}

const render = (element, path = "/") =>
  renderToStaticMarkup(React.createElement(MemoryRouter, {initialEntries:[path]}, element));

// Lukket meny skal ikke vise e-post eller utlogging – bare Konto-knappen.
test("innlogget bruker ser Konto-knappen, og bare den, når menyen er lukket", async () => {
  await withLayout(
    { isAuthenticated: true, user: { email: LONG_EMAIL } },
    ({ Layout, AccountMenu, stub }) => {
      const layoutHtml = render(React.createElement(Layout));
      assert.match(layoutHtml, />Konto</);
      assert.doesNotMatch(layoutHtml, /Logg ut/);
      assert.doesNotMatch(layoutHtml, new RegExp(LONG_EMAIL));
      // Fire faner, Drivstoff sist; Tilbud nås fra forsiden.
      for (const tab of ["Hjem", "Matvarer", "Handleliste", "Drivstoff"]) {
        assert.match(layoutHtml, new RegExp(`>${tab}<`));
      }
      assert.match(layoutHtml, /Prisdata från primat\.nu/);
      assert.match(layoutHtml, /Priser i Norge og Sverige/);
      assert.ok(layoutHtml.indexOf(">Handleliste<") < layoutHtml.indexOf(">Drivstoff<"));
      for (const path of ["/sok", "/tilbud", "/handleliste", "/drivstoff", "/produkt/test"]) {
        const inner = render(React.createElement(Layout), path);
        assert.doesNotMatch(inner, />Konto</, "Konto is available from Hjem, without an extra row on "+path);
        assert.match(inner, />Hjem</);
      }
      // Adminlenken vises ikke uten adminrolle.
      assert.doesNotMatch(layoutHtml, />Admin</);

      const menuHtml = render(React.createElement(AccountMenu));
      assert.match(menuHtml, />Konto</);
      assert.match(menuHtml, /aria-haspopup="menu"/);
      assert.match(menuHtml, /aria-expanded="false"/);
      assert.equal(stub.logoutCalls(), 0, "ingen utlogging før valget tas");
    },
  );
});

// Gjesten skal ikke se noen kontomeny.
test("gjest ser verken Konto-knapp eller kontomeny", async () => {
  await withLayout({ isAuthenticated: false }, ({ Layout }) => {
    const html = render(React.createElement(Layout));
    assert.doesNotMatch(html, />Konto</);
    assert.doesNotMatch(html, /Logg ut/);
    assert.match(html, />Hjem</, "fanene er der fortsatt");
  });
});

// Utloggingen er den eksisterende fra useAuth, kalt nøyaktig én gang.
test("utlogging kalles nøyaktig én gang gjennom useAuth", () => {
  const menu = readFileSync("src/components/AccountMenu.jsx", "utf8");
  assert.match(menu, /const \{ user, logout \} = useAuth\(\);/);
  assert.equal((menu.match(/logout\(/g) || []).length, 1);
  assert.match(menu, /onSelect=\{\(\) => logout\(\)\}/);
  assert.doesNotMatch(menu, /base44\.auth\.logout|useNavigate|redirectToLogin/);
});

// Trykkflater og lesbar e-post: samme krav uansett tilstand.
test("Konto-knapp og Logg ut er minst 44 px høye, og e-posten brytes", () => {
  const menu = readFileSync("src/components/AccountMenu.jsx", "utf8");
  assert.equal(
    (menu.match(/min-h-\[44px\]/g) || []).length,
    2,
    "både Konto-knappen og Logg ut har 44 px minstehøyde",
  );
  assert.match(menu, /min-w-\[44px\]/);
  assert.match(menu, /break-words/);
  assert.match(menu, /whitespace-normal/);
  // Ingen ny profilside eller nye kontoopplysninger.
  assert.doesNotMatch(menu, /<Link|Profil|passord|Passord/);
});