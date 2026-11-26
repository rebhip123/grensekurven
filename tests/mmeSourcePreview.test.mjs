import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { previewMmeSources } from "../base44/shared/mmeSourcePreview.js";

const now = Date.parse("2026-11-02T08:03:19Z");
const admin = { role: "admin" };
const reply = (data) => new Response(JSON.stringify({ data }));
const product = (patch = {}) => ({
  name: "NAN PRO 1 pulver", brand: "NAN", amount: 800, unit: "g",
  gtin: "8445290382825", product_id: "test-only", chain: "coop", store_id: "test-store",
  prices: { regular: 129 }, confirmed_at: "2026-11-01T12:00:00Z", ...patch,
});

test("bare admin kan utløse de to offentlige kildekallene", async () => {
  let calls = 0;
  for (const [user, status] of [[null, 401], [{ role: "user" }, 403]]) {
    const result = await previewMmeSources({ user, fetcher: () => { calls++; }, now });
    assert.equal(result.httpStatus, status);
  }
  assert.equal(calls, 0);
});

test("prøven bruker bare de to faste GET-adressene og endrer ikke inputdata", async () => {
  const input = [product()]; const before = structuredClone(input); const calls = [];
  const result = await previewMmeSources({ user: admin, now, url: "https://example.com", queries: ["other"],
    fetcher: async (url, options) => { calls.push([url, options.method, options.redirect]); return reply(input); },
  });
  assert.deepEqual(calls.map((c) => c[0]).sort(), ["https://primat.nu/api/v3/demo/products?q=hipp", "https://primat.nu/api/v3/demo/products?q=nan"]);
  assert.ok(calls.every((c) => c[1] === "GET" && c[2] === "manual"));
  assert.deepEqual(input, before);
  assert.equal(result.body.can_import, false);
  const rows = result.body.targets.find((t) => t.key === "nan_1").rows;
  assert.equal(rows.length, 1, "samme kilderad returnert på begge søk vises én gang");
  assert.equal(rows[0].match_basis, "name_only");
  assert.equal(rows[0].requires_product_review, true);
  assert.equal(rows[0].location_status, "not_verified_by_probe");
  assert.deepEqual(rows[0].prices_reported, { regular: 129 });
  assert.equal(rows[0].currency_reported, null, "valuta skal ikke diktes opp");
});

test("trinn, merke, serie og land beholdes; GTIN overstyrer ikke navnet", async () => {
  const data = [product(), product({ name: "NAN PRO 2 pulver" }), product({ name: "NAN PRO 3 pulver" }),
    product({ name: "NAN SENSILAC 1 pulver" }), product({ name: "Bananer", brand: "Test" }),
    product({ name: "Combiotik 2 pulver", brand: "HiPP", amount: 600 }),
    product({ name: "NAN PRO 1 pulver", country: "NO" })];
  const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply(data) });
  assert.deepEqual(result.body.targets.map((t) => t.rows.length), [0, 1, 1, 1]);
});

test("drikkeklar og ukjent form vises som slike; gram alene blir ikke pulver", async () => {
  const data = [product({ name: "NAN PRO 1 drickfärdig", amount: 200, unit: "ml" }),
    product({ name: "NAN PRO 1" }), product({ name: "NAN PRO 1 pulver drickfärdig" })];
  const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply(data) });
  assert.deepEqual(result.body.targets.find((t) => t.key === "nan_1").rows.map((r) => r.form_reported), ["liquid", "unknown", "conflicting"]);
});

test("dokumentert MME-tørrvekt står separat fra kildens ferdigblandede volum", async () => {
  const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply([
    product({ name: "NAN Pro 1 0m 800g", amount: 6200, unit: "ml", package: "6200 ml" }),
  ]) });
  const row = result.body.targets.find((t) => t.key === "nan_1").rows[0];
  assert.equal(row.amount_reported, 6200);
  assert.equal(row.unit_reported, "ml");
  assert.equal(row.form_reported, "unknown");
  assert.equal(row.product_review?.dry_weight_g, 800);
  assert.equal(row.product_review?.currency_status, "missing");
  assert.equal(row.product_review?.can_compare, false);
});

test("drf og prisvilkår beholdes i MME-kildeprøven", async () => {
  const prices = { regular: 100, offer: { price: 90, label: "test", valid_from: null, valid_until: "2026-11-03" },
    member_multiprice: { price: 80, quantity: 2 } };
  const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply([
    product({ name: "NAN PRO 1 drf", gtin: "8445290748010", amount: 200, unit: "ml", prices }),
  ]) });
  const row = result.body.targets.find((t) => t.key === "nan_1").rows[0];
  assert.equal(row.form_reported, "liquid");
  assert.deepEqual(row.prices_reported.offer, prices.offer);
  assert.deepEqual(row.prices_reported.member_multiprice, prices.member_multiprice);
  assert.equal(row.product_review?.dry_weight_g, null);
});

test("flerpakning bare i pakningsetiketten kan ikke bli dokumentert som én MME-boks", async () => {
  for (const label of ["2 x 800 g", "2 × 800 g", "2-pack", "2 st", "2 stk", "2 pakker"]) {
    const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply([
      product({ name: "NAN PRO 1 800g", amount: 6200, unit: "ml", package: label }),
    ]) });
    const row = result.body.targets.find((t) => t.key === "nan_1").rows[0];
    assert.equal(row.package_label, label);
    assert.equal(row.product_review?.identity_status, "conflict", label);
    assert.equal(row.product_review?.dry_weight_g, null);
    assert.ok(row.product_review?.issues.includes("multipack_not_documented_for_target"));
  }
  const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply([
    product({ name: "NAN PRO 1 800g", amount: 6200, unit: "ml", package: "1 x 800 g" }),
  ]) });
  assert.equal(result.body.targets.find((t) => t.key === "nan_1").rows[0].product_review.dry_weight_g, 800);
  // Trinnet i navnet må ikke kombineres med et antallsløst pakningsord.
  const separate = await previewMmeSources({ user: admin, now, fetcher: async () => reply([
    product({ name: "NAN PRO 2", gtin: "8445290179715", amount: 6200, unit: "ml", package: "pack" }),
  ]) });
  assert.equal(separate.body.targets.find((t) => t.key === "nan_2").rows[0].product_review.dry_weight_g, 800);
});

test("lesetid erstatter aldri manglende, framtidig eller ugyldig prisdato", async () => {
  const dates = [null, "not-a-date", "2026-11-04T12:00:00Z", "2026-10-01T12:00:00Z"];
  const result = await previewMmeSources({ user: admin, now,
    fetcher: async () => reply(dates.map((date, i) => product({ confirmed_at: date, product_id: String(i) }))),
  });
  const rows = result.body.targets.find((t) => t.key === "nan_1").rows;
  assert.deepEqual(rows.map((r) => r.confirmed_at), dates);
  assert.deepEqual(rows.map((r) => r.confirmed_at_status), ["missing", "invalid", "invalid", "recorded"]);
  assert.equal(result.body.checked_at, "2026-11-02T08:03:19.000Z");
});

test("medlems- og flerkjøpsfelt bevares rått uten omregning eller prisvalg", async () => {
  const prices = { regular: 150, member: 120, multiprice: { price: 200, quantity: 2 } };
  const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply([product({ prices })]) });
  assert.deepEqual(result.body.targets.find((t) => t.key === "nan_1").rows[0].prices_reported, prices);
});

test("kilde- og formatfeil blir ikke rapportert som null treff", async () => {
  for (const bad of [() => new Response("blocked", { status: 403 }), () => new Response("html"),
    () => new Response(JSON.stringify({ data: null })), () => reply([{}, null]),
    () => { throw new Error("network"); }]) {
    const result = await previewMmeSources({ user: admin, now, fetcher: async (url) => url.endsWith("nan") ? bad() : reply([]) });
    assert.equal(result.body.status, "partial");
    assert.equal(result.body.queries.find((q) => q.query === "nan").status, "error");
  }
  const allFailed = await previewMmeSources({ user: admin, now, fetcher: async () => new Response("", { status: 503 }) });
  assert.equal(allFailed.body.status, "error");
});

test("et gyldig, tomt demoutvalg betyr bare ingen treff i dette svaret", async () => {
  const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply([]) });
  assert.equal(result.body.status, "ok");
  assert.equal(result.body.scope, "returned_demo_rows");
  assert.ok(result.body.targets.every((t) => t.rows.length === 0));
});

test("edge-støttet redirectmodus følger aldri en videresending", async () => {
  for (const status of [301, 302, 307, 308]) {
    const calls = [];
    const result = await previewMmeSources({ user: admin, now, fetcher: async (url, options) => {
      if (options.redirect === "error") throw new TypeError("Invalid redirect value at edge");
      calls.push(url);
      assert.equal(options.redirect, "manual");
      return new Response(null, { status, headers: { Location: "https://example.test/not-followed" } });
    } });
    assert.equal(calls.length, 2, "begge faste adresser leses uten ekstra kall");
    assert.equal(result.body.status, "error");
    assert.ok(result.body.queries.every((q) => q.status === "error" && /videresending/.test(q.error)));
    assert.ok(result.body.targets.every((t) => t.rows.length === 0));
  }
});

test("store og ugyldige svar avgrenses og merkes", async () => {
  const result = await previewMmeSources({ user: admin, now, fetcher: async () => reply([null, ...Array.from({ length: 250 }, (_, i) => product({ product_id: String(i) }))]) });
  assert.ok(result.body.queries.every((q) => q.rows_returned === 251 && q.rows_inspected === 250 && q.truncated && q.invalid_rows === 1));
  const oversized = await previewMmeSources({ user: admin, now, fetcher: async () => new Response("x".repeat(2 * 1024 * 1024 + 1)) });
  assert.equal(oversized.body.status, "error");
});

test("den faktiske backendhandleren bruker bare auth og kilde-GET, aldri appskriving", async () => {
  const originalFetch = globalThis.fetch;
  const originalClient = globalThis.__mmeReadonlyClient;
  let calls = 0;
  let authCalls = 0;
  globalThis.__mmeReadonlyClient = {
    auth: { me: async () => { authCalls++; return admin; } },
    get entities() { throw new Error("Entitetstilgang er ikke tillatt i prøven"); },
    get asServiceRole() { throw new Error("Service-rolle er ikke tillatt i prøven"); },
    get integrations() { throw new Error("Integrasjoner er ikke tillatt i prøven"); },
  };
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.match(url, /^https:\/\/primat\.nu\/api\/v3\/demo\/products\?q=(hipp|nan)$/);
    assert.equal(options.method, "GET");
    assert.equal(options.headers, undefined, "innkommende auth skal ikke videresendes");
    return reply([]);
  };
  try {
    let source = await readFile(new URL("../base44/functions/previewMmeSources/entry.ts", import.meta.url), "utf8");
    source = source.replace(/import \{ createClientFromRequest \} from "npm:@base44\/sdk[^\"]*";/,
      "const createClientFromRequest = () => globalThis.__mmeReadonlyClient;");
    source = source.replace('"../../shared/mmeSourcePreview.js"', JSON.stringify(new URL("../base44/shared/mmeSourcePreview.js", import.meta.url).href));
    const handler = (await import(`data:text/javascript,${encodeURIComponent(source)}`)).default;
    const get = await handler(new Request("https://example.test/previewMmeSources"));
    assert.equal(get.status, 405);
    assert.equal(calls, 0);
    assert.equal(authCalls, 0);
    const response = await handler(new Request("https://example.test/previewMmeSources", {
      method: "POST", body: JSON.stringify({ url: "https://example.test/ignored", queries: ["ignored"] }),
    }));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).can_import, false);
    assert.equal(calls, 2);
    assert.equal(authCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalClient === undefined) delete globalThis.__mmeReadonlyClient;
    else globalThis.__mmeReadonlyClient = originalClient;
  }
});
