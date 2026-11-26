import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { previewMmeSources } from "../base44/shared/mmeSourcePreview.js";
import { MME_PRODUCT_EVIDENCE } from "../base44/shared/mmeProductReview.js";
import { buildMmeSourceView, mmeSourceError } from "../src/lib/mmeSourceView.js";

const now = Date.parse("2026-11-26T12:00:00Z");
const sample = (key = "nan_1", patch = {}) => ({
  name: `${MME_PRODUCT_EVIDENCE[key].query} pulver`, brand: key.startsWith("hipp") ? "HiPP" : "NAN",
  gtin: MME_PRODUCT_EVIDENCE[key].gtin, amount: key.startsWith("hipp") ? 4651 : 6200,
  unit: "ml", package: "Kildens volum", chain: "ica",
  confirmed_at: "2026-11-26T02:37:50Z", prices: { regular: 124.92 }, ...patch,
});
const preview = async (rows = [], extra = {}) => (await previewMmeSources({
  user: { role: "admin" }, now,
  fetcher: async () => new Response(JSON.stringify({ data: rows })), ...extra,
})).body;
const viewOf = (data) => buildMmeSourceView(data, { now });
const nanRow = (view) => view.targets.find((target) => target.key === "nan_1").rows[0];
let server, Result, Panel;
before(async () => {
  server = await createServer({ configFile: false,
    server: { middlewareMode: true, watch: null }, plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  Result = (await server.ssrLoadModule("/src/components/admin/MmeSourceResult.jsx")).default;
  Panel = (await server.ssrLoadModule("/src/components/admin/MmeSourcePanel.jsx")).default;
});
after(async () => { await server?.close(); });
const render = (view) => renderToStaticMarkup(React.createElement(Result, { result: view }));

test("adminrapporten skiller navnetreff fra godkjent sammenligningsdekning", async () => {
  const view = viewOf(await preview(Object.keys(MME_PRODUCT_EVIDENCE).map((key) => sample(key))));
  assert.equal(view.foundCount, 4);
  assert.equal(view.errorCount, 0);
  assert.equal(view.can_import, false);
  assert.equal(view.can_compare, false);
  const html = render(view);
  assert.match(html, /4 av 4 mål har navnetreff/);
  assert.match(html, /Norske referanser og forskjeller/);
  assert.match(html, /Ingen varepar er godkjent/);
  assert.match(html, /ikke dokumenterte lokale grensebutikkpriser/);
  assert.doesNotMatch(html, /Spar \d|NOK\/kg|SEK\/kg|Legg i handleliste/);
});

test("800 g pulver står separat fra 6200 ml og uavklart kildevaluta", async () => {
  const view = viewOf(await preview([sample("nan_1", { package: "6200 ml" })]));
  const row = nanRow(view);
  assert.equal(row.facts.find((f) => f.label === "Kildens mengde").value, "6200 ml");
  assert.equal(row.facts.find((f) => f.label === "Dokumentert pulver").value, "800 g");
  assert.equal(row.prices[0].value, "124,92 valuta mangler");
  const html = render(view);
  assert.match(html, /Valuta mangler i kilden/);
  assert.match(html, /Produktkilde · kontrollert 2026-11-02/);
  assert.doesNotMatch(html, /124,92 SEK|124,92 NOK|6200 g|ca\./);
});

test("vedlagt produktvurdering overstyrer ikke faktisk pakningskonflikt", async () => {
  const data = await preview([sample("nan_1", { package: "2 × 800 g" })]);
  data.targets.find((t) => t.key === "nan_1").rows[0].product_review = {
    identity_status: "documented_sku", dry_weight_g: 800, can_compare: true,
    evidence: { evidence_url: "javascript:alert(1)" },
  };
  const row = nanRow(viewOf(data));
  assert.equal(row.identity, "Motstridende produktopplysninger");
  assert.equal(row.facts.find((f) => f.label === "Dokumentert pulver").value, "Ikke avklart");
  assert.equal(row.evidence, null);
  assert.equal(row.can_compare, false);
  assert.ok(row.issues.some((issue) => issue.includes("Flerpakningen")));
});

test("medlemskap, tilbudsfrist og flerkjøp beholdes uten nye beregninger", async () => {
  const view = viewOf(await preview([sample("nan_1", { currency: "SEK", conditions: "Maks 2 kjøp", prices: {
    regular: 129, member: 119, multiprice: { price: 300, quantity: 3 },
    member_multiprice: { price: 200, quantity: 2 },
    offer: { price: 120, label: "App kreves", valid_until: "2026-11-29" },
  } })]));
  const html = render(view);
  assert.match(html, /Ordinært kildebeløp:.*129,00 SEK/);
  assert.match(html, /Medlemsbeløp:.*119,00 SEK/);
  assert.match(html, /Flerkjøp:.*Antall 3 · oppgitt beløp 300,00 SEK/);
  assert.match(html, /Medlemsflerkjøp:.*Antall 2 · oppgitt beløp 200,00 SEK/);
  assert.match(html, /App kreves · Til og med 2026-11-29/);
  assert.match(html, /Maks 2 kjøp/);
  assert.doesNotMatch(html, /100,00 SEK|NOK|per pakke/);
  assert.equal(nanRow(view).can_import, false);
});

test("NOK og ugyldige kildebeløp omregnes aldri til svenske kroner", async () => {
  const view = viewOf(await preview([sample("nan_1", { currency: "NOK", prices: { regular: 40, member: "bad" } })]));
  const row = nanRow(view);
  assert.equal(row.prices[0].value, "40,00 NOK");
  assert.equal(row.prices[1].value, "Ugyldig beløp NOK");
  assert.ok(row.issues.some((issue) => issue.includes("valuta må avklares")));
  assert.doesNotMatch(render(view), /40,00 SEK|≈|ca\./);
});

test("kildefeil vises som feil og aldri som ingen treff", async () => {
  const data = await preview([], { fetcher: async (url) => {
    if (url.endsWith("q=hipp")) throw new Error("test-only");
    return new Response(JSON.stringify({ data: [sample()] }));
  } });
  const view = viewOf(data);
  assert.equal(view.errorCount, 2);
  assert.deepEqual(view.targets.map((t) => t.state), ["error", "error", "found", "empty"]);
  const html = render(view);
  assert.match(html, /2 mål kunne ikke kontrolleres/);
  assert.equal((html.match(/Kildesøket feilet/g) || []).length, 2);
  assert.equal((html.match(/Ingen navnetreff i det returnerte demoutvalget/g) || []).length, 1);
});

test("tomt svar beskriver bare det begrensede demoutvalget", async () => {
  const view = viewOf(await preview());
  assert.equal(view.foundCount, 0);
  assert.equal(view.errorCount, 0);
  assert.ok(view.targets.every((target) => target.state === "empty"));
  assert.match(render(view), /Manglende treff sier ikke at varen mangler i Sverige/);
});

test("ukjent eller ufullstendig svar avvises fremfor å bli en fullført kontroll", async () => {
  const data = await preview([sample()]);
  for (const patch of [
    { status: "unexpected" }, { scope: "full_catalog" }, { can_import: true },
    { checked_at: "bad" }, { checked_at: "2026-12-01T12:00:00Z" },
    { queries: [] }, { targets: [] }, { targets: [...data.targets, data.targets[0]] },
  ]) assert.throws(() => viewOf({ ...data, ...patch }));
  const malformed = structuredClone(data);
  malformed.targets[2].rows = [null];
  assert.throws(() => viewOf(malformed));
});

test("kontrollens kjøretid erstatter aldri kildens prisdato", async () => {
  for (const confirmed_at of [null, "not-a-date", "2026-12-01T12:00:00Z"]) {
    const row = nanRow(viewOf(await preview([sample("nan_1", { confirmed_at })])));
    assert.equal(row.facts.find((f) => f.label.includes("kontrolltid")).value, "Ikke dokumentert");
    assert.ok(row.issues.includes("Gyldig kontrolltidspunkt for prisen mangler."));
  }
  const view = viewOf(await preview([sample("nan_1", { confirmed_at: "2026-11-02T12:00:00Z" })]));
  assert.match(view.checkedLabel, /26\.11\.2026/);
  assert.match(nanRow(view).facts.find((f) => f.label.includes("kontrolltid")).value, /02\.11\.2026/);
});

test("avkorting merkes og HTML i kilden vises som tekst", async () => {
  const data = await preview([sample("nan_1", { name: 'NAN PRO 1 pulver <img src=x onerror="alert(1)">' })]);
  data.queries.find((q) => q.query === "nan").truncated = true;
  const html = render(viewOf(data));
  assert.match(html, /Kildesvaret var avkortet/);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img|javascript:/);
});

test("panelet åpner med manuell knapp uten å utløse kildekall", () => {
  let calls = 0;
  const html = renderToStaticMarkup(React.createElement(Panel, {
    loadPreview: () => { calls++; throw new Error("må ikke kalles ved åpning"); },
  }));
  assert.equal(calls, 0);
  assert.match(html, /Kontroller HiPP og NAN/);
  assert.match(html, /min-h-\[44px\]/);
  assert.match(html, /focus-visible:ring-2/);
  assert.match(html, /Ingen varer, priser eller koblinger lagres/);
  assert.doesNotMatch(html, /av 4 mål har navnetreff/);
});

test("tilgangsfeil forklares uten å vise rå feilmeldinger", () => {
  assert.match(mmeSourceError({ response: { status: 401 } }), /Logg inn igjen/);
  assert.match(mmeSourceError({ status: 403 }), /bare tilgjengelig for administratorer/);
  assert.equal(mmeSourceError(new Error("private-detail")), "Kildekontrollen kunne ikke gjennomføres. Prøv igjen senere.");
});
