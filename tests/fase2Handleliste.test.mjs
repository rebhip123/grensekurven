import test from "node:test";
import assert from "node:assert/strict";
import { allowsMultipleBundles, packageCostParts, pickPrice } from "../src/lib/pricing.js";
import { removedItemSnapshot, restoreRemovedItem } from "../src/lib/shoppingUndo.js";
import {
  buildShoppingRows,
  savingTotals,
  swedishCheckoutEstimate,
} from "../src/lib/shopping.js";
import {
  buildOwnNoPricePatch,
  buildOwnSePricePatch,
  parseOwnPrice,
  resetOwnPricePatch,
} from "../src/lib/ownPrice.js";
import { guestEntities, GUEST_LIST } from "../src/lib/guestList.js";
import {
  buildPresetLists,
  calculatePresetSelectionEstimate,
  infantFormulaKey,
  isInfantFormulaProduct,
  planPresetMerge,
} from "../src/lib/presetLists.js";
import { previewOwnSeNok } from "../src/lib/ownPrice.js";
import {
  saveShoppingScroll,
  shouldShowShoppingActionBar,
  takeShoppingScroll,
} from "../src/lib/shoppingActionBar.js";
import fs from "node:fs";

import { buildStoreComparison } from "../src/lib/storeComparison.js";
import { rateRow } from "./helpers.mjs";

const nowIso = () => new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const RATE = rateRow(100);

const seObs = (over = {}) => ({
  id: "o-" + Math.random().toString(36).slice(2, 7),
  store_id: "maximat-nordby",
  store_name: "MaxiMat Nordby",
  store_country: "SE",
  channel: "store",
  location_verified: true,
  currency: "SEK",
  price_type: "regular",
  price_basis: "package",
  is_current: true,
  confirmed_at: nowIso(),
  ...over,
});

const noObs = (over = {}) => ({
  id: "n-" + Math.random().toString(36).slice(2, 7),
  store_id: "meny-no",
  store_name: "MENY",
  store_country: "NO",
  channel: "online",
  currency: "NOK",
  price_type: "regular",
  price_basis: "package",
  is_current: true,
  confirmed_at: nowIso(),
  ...over,
});

test("flerkjøp uten eksplisitt flergangsgrense gir kun ett tilbudssett + ordinærpris på resten", () => {
  const bundle = seObs({
    price: 90,
    price_type: "multiprice",
    price_basis: "bundle",
    min_packages: 3,
  });
  const single = seObs({ price: 40 });
  const cost = packageCostParts(bundle, 6, single);
  assert.equal(cost.total, 90 + 3 * 40);
  assert.equal(cost.parts.length, 2);
  assert.equal(cost.parts[0].packages, 3);
  assert.equal(cost.parts[1].packages, 3);
  // Uten stykkpris i samme butikk skal det ikke antas et ekstra tilbudssett.
  assert.equal(packageCostParts(bundle, 6, null), null);
});

test("flerkjøp krever eksplisitt flergangsgodkjenning og ingen motstridende vilkår", () => {
  const withMaxOnly = seObs({
    price: 90,
    price_type: "multiprice",
    price_basis: "bundle",
    min_packages: 3,
    max_packages: 6,
  });
  assert.equal(allowsMultipleBundles(withMaxOnly), false);
  assert.equal(packageCostParts(withMaxOnly, 6, null), null);
  const withFlag = seObs({
    price: 90,
    price_type: "multiprice",
    price_basis: "bundle",
    min_packages: 3,
    allow_multiple_bundles: true,
  });
  assert.equal(packageCostParts(withFlag, 6, null).total, 180);
});

test("ulike butikkavdelinger med samme kjedenavn kombineres aldri i flerkjøp", () => {
  const bundle = seObs({
    store_id: "maximat-nordby",
    store_name: "MaxiMat Nordby",
    price: 90,
    price_type: "multiprice",
    price_basis: "bundle",
    min_packages: 3,
  });
  const otherBranchSingle = seObs({
    store_id: "maximat-svinesund",
    store_name: "MaxiMat Svinesund",
    price: 35,
  });
  assert.equal(packageCostParts(bundle, 4, otherBranchSingle), null);
  const picked = pickPrice([bundle, otherBranchSingle], "SE", { packages: 4 });
  assert.equal(picked.base.store_id, "maximat-svinesund");
  assert.equal(picked.total, 140);
});

test("resterende varer i flerkjøp avviser medlemspris og overskredet maksantall", () => {
  const bundle = seObs({
    price: 90,
    price_type: "multiprice",
    price_basis: "bundle",
    min_packages: 3,
  });
  const memberSingle = seObs({
    price: 25,
    membership_required: true,
    price_type: "member",
  });
  const cappedSingle = seObs({ price: 30, max_packages: 1 });
  assert.equal(packageCostParts(bundle, 5, memberSingle), null);
  assert.equal(packageCostParts(bundle, 5, cappedSingle), null);
});

test("utdaterte priser over 30 dager brukes aldri som bekreftet grunnlag for besparelse", () => {
  const products = {
    se1: { id: "se1", name: "Ost", country: "SE", quantity: 1, unit: "kg" },
    no1: { id: "no1", name: "Ost", country: "NO", quantity: 1, unit: "kg" },
  };
  const matches = {
    se1: [{ no_product_id: "no1", se_product_id: "se1", status: "approved" }],
  };
  const obs = {
    se1: [seObs({ product_id: "se1", price: 60, confirmed_at: daysAgo(45) })],
    no1: [noObs({ product_id: "no1", price: 110, confirmed_at: daysAgo(1) })],
  };
  const rows = buildShoppingRows(
    [{ id: "i1", product_id: "se1", quantity: 1 }],
    products,
    obs,
    matches,
    RATE,
  );
  assert.equal(savingTotals(rows).saving, null);
  assert.equal(savingTotals(rows).count, 0);
});

test("ukjent pant merker summen som foreløpig og holdes utenfor besparelsen", () => {
  const products = {
    se1: { id: "se1", name: "Brus", country: "SE", quantity: 1, unit: "l" },
    no1: { id: "no1", name: "Brus", country: "NO", quantity: 1, unit: "l" },
  };
  const matches = {
    se1: [{ no_product_id: "no1", se_product_id: "se1", status: "approved" }],
  };
  const obs = {
    se1: [seObs({ product_id: "se1", price: 20, deposit_extra: true })],
    no1: [noObs({ product_id: "no1", price: 30, deposit_extra: false })],
  };
  const rows = buildShoppingRows(
    [{ id: "i1", product_id: "se1", quantity: 1 }],
    products,
    obs,
    matches,
    RATE,
  );
  const est = swedishCheckoutEstimate(rows);
  assert.equal(est.hasUnknownDeposit, true);
  assert.equal(est.isProvisional, true);
  assert.equal(est.estimateSek, 20);
  // Selve varebesparelsen er fortsatt 30 - 20 = 10 NOK uten pant.
  assert.equal(savingTotals(rows).saving, 10);
});

test("manglende valutakurs viser svensk pris i SEK uten ubekreftet NOK-sum eller besparelse", () => {
  const products = {
    se1: { id: "se1", name: "Kaffe", country: "SE", quantity: 1, unit: "kg" },
    no1: { id: "no1", name: "Kaffe", country: "NO", quantity: 1, unit: "kg" },
  };
  const matches = {
    se1: [{ no_product_id: "no1", se_product_id: "se1", status: "approved" }],
  };
  const obs = {
    se1: [seObs({ product_id: "se1", price: 89.9 })],
    no1: [noObs({ product_id: "no1", price: 149 })],
  };
  const rows = buildShoppingRows(
    [{ id: "i1", product_id: "se1", quantity: 1 }],
    products,
    obs,
    matches,
    null,
  );
  const est = swedishCheckoutEstimate(rows);
  assert.equal(est.estimateSek, 89.9);
  assert.equal(est.estimate, null);
  assert.equal(est.fxMissing, true);
  assert.equal(est.isProvisional, true);
  assert.equal(savingTotals(rows).saving, null);
});

test("egne priser validerer ugyldig input, bevarer dato uten endring og tilbakestilles separat", () => {
  assert.equal(parseOwnPrice("0").ok, false);
  assert.equal(parseOwnPrice("-10").ok, false);
  assert.equal(parseOwnPrice("abc").ok, false);
  assert.equal(parseOwnPrice("100000").ok, false);
  assert.equal(parseOwnPrice("49,90").value, 49.9);

  const oldDate = "2026-11-01T10:00:00.000Z";
  const unchanged = buildOwnSePricePatch({
    raw: "49,90",
    includesPant: true,
    existingValue: 49.9,
    existingRecordedAt: oldDate,
    existingIncludesPant: true,
  });
  assert.equal(unchanged.unchanged, true);
  assert.equal(unchanged.patch, null);

  // Bare endring i pantflagg beholder eksisterende registreringsdato.
  const pantOnly = buildOwnSePricePatch({
    raw: "49,90",
    includesPant: false,
    existingValue: 49.9,
    existingRecordedAt: oldDate,
    existingIncludesPant: true,
  });
  assert.equal(pantOnly.patch.personal_se_price_recorded_at, oldDate);
  assert.equal(pantOnly.patch.personal_se_price_includes_pant, false);

  const noReset = resetOwnPricePatch("no");
  assert.equal(noReset.personal_no_price, null);
  assert.equal("personal_se_price" in noReset, false);

  const seReset = resetOwnPricePatch("se");
  assert.equal(seReset.personal_se_price, null);
  assert.equal(seReset.personal_se_price_includes_pant, null);
  assert.equal("personal_no_price" in seReset, false);

  const noUnchanged = buildOwnNoPricePatch({
    raw: "99,50",
    existingValue: 99.5,
    existingRecordedAt: oldDate,
  });
  assert.equal(noUnchanged.unchanged, true);
});

test("gjesteliste lagrer egen svensk pris og pantvalg gjennom oppdatering og nekter på egen vare", async () => {
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  const pub = {
    Products: { filter: async () => ({ items: [] }) },
    PriceObservations: { filter: async () => ({ items: [] }) },
    ProductMatches: { filter: async () => ({ items: [] }) },
    ExchangeRates: { filter: async () => ({ items: [] }) },
  };
  const client = guestEntities(pub, storage, () => "id-1");
  const item = await client.ShoppingListItems.create({
    list_id: GUEST_LIST,
    product_id: "se-brus",
    quantity: 2,
    personal_se_price: 25.5,
    personal_se_price_recorded_at: "2026-12-19T08:00:00.000Z",
    personal_se_price_includes_pant: true,
  });
  assert.equal(item.personal_se_price, 25.5);
  assert.equal(item.personal_se_price_includes_pant, true);

  // Simuler nettleseroppdatering (ny instans mot samme lagring).
  const reloaded = guestEntities(pub, storage);
  const res = await reloaded.ShoppingListItems.filter({ list_id: GUEST_LIST });
  assert.equal(res.items[0].personal_se_price, 25.5);
  assert.equal(res.items[0].personal_se_price_recorded_at, "2026-12-19T08:00:00.000Z");

  await assert.rejects(() =>
    reloaded.ShoppingListItems.create({
      list_id: GUEST_LIST,
      product_id: "custom:manual",
      custom_name: "Test",
      quantity: 1,
      personal_se_price: 10,
    }),
  );
});

test("ferdige lister filtrerer bort brus uten aktiv svensk pris og unngår duplikater ved sammenslåing", () => {
  const products = [
    { id: "d1", name: "Cola Zero", category: "drinks", country: "SE", quantity: 1, unit: "l" },
    { id: "d2", name: "Monster Energy", category: "drinks", country: "SE", quantity: 1, unit: "l" },
    { id: "m1", name: "Kycklingfilé", category: "meat", country: "SE", quantity: 1, unit: "kg" },
  ];
  const obsByProduct = {
    d1: [seObs({ product_id: "d1", price: 19.9 })],
    d2: [], // Mangler aktiv pris
    m1: [seObs({ product_id: "m1", price: 89.9 })],
  };
  const presets = buildPresetLists({ products, obsByProduct, matchByProduct: {}, rate: RATE });
  const brus = presets.find((p) => p.id === "brus-godteri");
  assert.deepEqual(brus.items.map((x) => x.product.id), ["d1"]);

  const merged = planPresetMerge(
    [{ id: "row1", product_id: "d1", quantity: 3, personal_se_price: 17 }],
    [{ productId: "d1", quantity: 1 }, { productId: "m1", quantity: 2 }],
  );
  assert.equal(merged.toUpdate.length, 1);
  assert.equal(merged.toUpdate[0].id, "row1");
  assert.equal(merged.toUpdate[0].nextQuantity, 4);
  assert.deepEqual(merged.toCreate, [{ product_id: "m1", quantity: 2, checked: false }]);
});

test("butikksammenligning holder kjedeavdelinger adskilt og kårer ingen vinner uten komplett dekning", () => {
  const products = {
    a: { id: "a", name: "Vare A", country: "SE", quantity: 1, unit: "kg" },
    b: { id: "b", name: "Vare B", country: "SE", quantity: 1, unit: "kg" },
  };
  const obs = {
    a: [seObs({ product_id: "a", store_id: "maximat-nordby", store_name: "MaxiMat Nordby", price: 50 })],
    b: [seObs({ product_id: "b", store_id: "maximat-svinesund", store_name: "MaxiMat Svinesund", price: 40 })],
  };
  const rows = buildShoppingRows(
    [{ id: "1", product_id: "a", quantity: 1 }, { id: "2", product_id: "b", quantity: 1 }],
    products,
    obs,
    {},
    RATE,
  );
  const cmp = buildStoreComparison(rows);
  assert.equal(cmp.physicalStores.length, 2);
  assert.equal(cmp.canHighlightCheapest, false);
  assert.equal(cmp.cheapestStoreKey, null);
});

test("Oppgave 3A: alle 4 ferdige lister finnes, og morsmelkerstatning skilles på variant og trinn", () => {
  const products = [
    { id: "d1", name: "Cola Zero", category: "drinks", country: "SE", quantity: 1, unit: "l" },
    { id: "f1", name: "NAN Pro 1", brand: "Nestlé", category: "baby", country: "SE", quantity: 800, unit: "g" },
    { id: "f2", name: "NAN Pro 2", brand: "Nestlé", category: "baby", country: "SE", quantity: 800, unit: "g" },
    { id: "b1", name: "Libero Touch", brand: "Libero", category: "baby", country: "SE", quantity: 40, unit: "stk" },
    { id: "c1", name: "Zoégas Kaffe", brand: "Zoégas", category: "coffee", country: "SE", quantity: 450, unit: "g" },
    { id: "o1", name: "Gouda ost", brand: "Arla", category: "dairy", country: "SE", quantity: 1, unit: "kg" },
    { id: "m1", name: "Kycklingfilé", category: "meat", country: "SE", quantity: 1, unit: "kg" },
  ];
  const obsByProduct = {
    d1: [seObs({ product_id: "d1", price: 19.9 })],
    f1: [seObs({ product_id: "f1", price: 149 })],
    f2: [seObs({ product_id: "f2", price: 159 })],
    b1: [seObs({ product_id: "b1", price: 119 })],
    c1: [seObs({ product_id: "c1", price: 69 })],
    o1: [seObs({ product_id: "o1", price: 99 })],
    m1: [seObs({ product_id: "m1", price: 89 })],
  };
  assert.equal(isInfantFormulaProduct(products[1]), true);
  assert.equal(isInfantFormulaProduct(products[3]), false);
  assert.notEqual(infantFormulaKey(products[1]), infantFormulaKey(products[2]));

  const presets = buildPresetLists({ products, obsByProduct, matchByProduct: {}, rate: RATE });
  assert.deepEqual(
    presets.map((p) => p.id),
    ["storhandel", "brus-godteri", "kaffe-ost-palegg", "smabarnsfamilien"],
  );
  const baby = presets.find((p) => p.id === "smabarnsfamilien");
  assert.equal(baby.warnInfantFormula, true);
  assert.equal(baby.items.some((x) => x.isInfantFormula), true);
});

test("Oppgave 3A: ferdig liste oppdaterer live prisoverslag når varer velges bort eller antall endres", () => {
  const products = [
    { id: "d1", name: "Cola Zero", category: "drinks", country: "SE", quantity: 1, unit: "l" },
    { id: "d2", name: "Fanta Orange", category: "drinks", country: "SE", quantity: 1, unit: "l" },
  ];
  const obsByProduct = {
    d1: [seObs({ product_id: "d1", price: 20 })],
    d2: [seObs({ product_id: "d2", price: 25 })],
  };
  const brus = buildPresetLists({ products, obsByProduct, matchByProduct: {}, rate: RATE }).find(
    (p) => p.id === "brus-godteri",
  );
  const ctx = {
    productsById: Object.fromEntries(products.map((p) => [p.id, p])),
    obsByProduct,
    matchByProduct: {},
    rate: RATE,
  };
  const full = calculatePresetSelectionEstimate(brus.items, { d1: true, d2: true }, { d1: 1, d2: 1 }, ctx);
  assert.equal(full.selectedCount, 2);
  assert.equal(full.estimateSek, 45);
  const adjusted = calculatePresetSelectionEstimate(brus.items, { d1: true, d2: false }, { d1: 3, d2: 1 }, ctx);
  assert.equal(adjusted.selectedCount, 1);
  assert.equal(adjusted.estimateSek, 60);
});

test("Oppgave 3A: live NOK-omregning for egen svensk pris bruker valutavakt", () => {
  const ok = previewOwnSeNok("100", RATE);
  assert.equal(ok.status, "ok");
  assert.equal(ok.nok, 100);
  const missingFx = previewOwnSeNok("100", null);
  assert.equal(missingFx.status, "fx-missing");
  assert.equal(missingFx.nok, null);
  const invalid = previewOwnSeNok("abc", RATE);
  assert.equal(invalid.status, "invalid");
  assert.equal(invalid.nok, null);
});

test("Oppgave 3A: boolsk deposit_extra:true behandles aldri som 1 SEK", () => {
  const products = {
    se1: { id: "se1", name: "Pepsi Max", country: "SE", quantity: 1.5, unit: "l" },
  };
  const obs = {
    se1: [seObs({ product_id: "se1", price: 20, deposit_extra: true })],
  };
  const rows = buildShoppingRows([{ id: "i1", product_id: "se1", quantity: 1 }], products, obs, {}, RATE);
  const est = swedishCheckoutEstimate(rows);
  assert.equal(est.estimateSek, 20);
  assert.equal(est.hasUnknownDeposit, true);
});

test("Oppgave 3A: gamle handlelister uten nye felt virker fortsatt og RLS er kun eier/admin", () => {
  const products = {
    se1: { id: "se1", name: "Ost", country: "SE", quantity: 1, unit: "kg" },
    no1: { id: "no1", name: "Ost", country: "NO", quantity: 1, unit: "kg" },
  };
  const matches = { se1: [{ no_product_id: "no1", se_product_id: "se1", status: "approved" }] };
  const obs = {
    se1: [seObs({ product_id: "se1", price: 80 })],
    no1: [noObs({ product_id: "no1", price: 120 })],
  };
  const legacyRows = buildShoppingRows([{ id: "legacy-1", product_id: "se1", quantity: 2 }], products, obs, matches, RATE);
  assert.equal(legacyRows[0].personalSe, false);
  assert.equal(swedishCheckoutEstimate(legacyRows).estimateSek, 160);
  assert.equal(savingTotals(legacyRows).saving, 80);

  const schema = JSON.parse(fs.readFileSync("base44/entities/ShoppingListItems.jsonc", "utf8"));
  assert.deepEqual(schema.required, ["list_id", "product_id", "quantity"]);
  assert.ok(schema.properties.personal_se_price);
  assert.ok(schema.properties.personal_se_price_recorded_at);
  assert.ok(schema.properties.personal_se_price_includes_pant);
  for (const op of ["read", "update", "delete"]) {
    assert.ok(JSON.stringify(schema.rls[op]).includes('created_by_id":"{{user.id}}"'));
  }
  assert.equal(schema.rls.create.created_by_id, "{{user.id}}");
});

test("Oppgave 3A: egen svensk pris uten butikktilknytning holdes utenfor bekreftet butikksammenligning", () => {
  const products = {
    a: { id: "a", name: "Vare A", country: "SE", quantity: 1, unit: "kg" },
  };
  const obs = {
    a: [seObs({ product_id: "a", store_id: "maximat-nordby", store_name: "MaxiMat Nordby", price: 50 })],
  };
  const rows = buildShoppingRows(
    [{ id: "1", product_id: "a", quantity: 1, personal_se_price: 45, personal_se_price_recorded_at: daysAgo(1) }],
    products,
    obs,
    {},
    RATE,
  );
  const cmp = buildStoreComparison(rows);
  assert.equal(cmp.physicalStores.length, 0);
  assert.equal(cmp.groups[0].kind, "personal");
  assert.equal(cmp.canHighlightCheapest, false);
});

test("Oppgave 3A: fast handlingsrad skjules ved modal/tastatur og bevarer rulleposisjon", () => {
  assert.equal(shouldShowShoppingActionBar({}), true);
  assert.equal(shouldShowShoppingActionBar({ hasOverlay: true }), false);
  assert.equal(shouldShowShoppingActionBar({ inputFocused: true }), false);
  assert.equal(shouldShowShoppingActionBar({ loading: true }), false);
  assert.equal(shouldShowShoppingActionBar({ hasList: false }), false);

  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => mem.delete(k),
  };
  saveShoppingScroll(412.6, storage);
  assert.equal(takeShoppingScroll(storage), 413);
  assert.equal(takeShoppingScroll(storage), null);
});

test("Regresjon 1: reell butikksammenligning regner hele kurven per butikk (30 vs 28 SEK) og skiller tverrbutikk-sum", () => {
  const products = {
    a: { id: "a", name: "Vare 1", country: "SE", quantity: 1, unit: "stk" },
    b: { id: "b", name: "Vare 2", country: "SE", quantity: 1, unit: "stk" },
  };
  const obsByProduct = {
    a: [
      seObs({ id: "a1", product_id: "a", store_id: "store-a", store_name: "Butikk A", price: 10 }),
      seObs({ id: "a2", product_id: "a", store_id: "store-b", store_name: "Butikk B", price: 12 }),
    ],
    b: [
      seObs({ id: "b1", product_id: "b", store_id: "store-a", store_name: "Butikk A", price: 20 }),
      seObs({ id: "b2", product_id: "b", store_id: "store-b", store_name: "Butikk B", price: 16 }),
    ],
  };
  const items = [
    { id: "i1", product_id: "a", quantity: 1 },
    { id: "i2", product_id: "b", quantity: 1 },
  ];
  const rows = buildShoppingRows(items, products, obsByProduct, {}, RATE);
  const cmp = buildStoreComparison(rows, { obsByProduct, productsById: products, matchByProduct: {}, rate: RATE });
  const sA = cmp.physicalStores.find((s) => s.storeId === "store-a");
  const sB = cmp.physicalStores.find((s) => s.storeId === "store-b");
  assert.equal(sA.estimateSek, 30);
  assert.equal(sB.estimateSek, 28);
  assert.equal(sA.pricedCount, 2);
  assert.equal(sB.pricedCount, 2);
  assert.equal(cmp.canHighlightCheapest, true);
  assert.equal(cmp.cheapestStoreKey, "store:store-b");
  assert.equal(cmp.cheapestBasket.estimateSek, 28);
  assert.equal(cmp.crossStoreBest.estimateSek, 26); // 10 (A) + 16 (B)
  assert.equal(cmp.crossStoreBest.differsFromSingleStore, true);
});

test("Regresjon 1b: butikksammenligning rangerer ikke ved utdatert pris, ukjent pant eller medlemsvilkår", () => {
  const products = { a: { id: "a", name: "Vare", country: "SE", quantity: 1, unit: "stk" } };
  const makeCmp = (obsA, obsB) => {
    const obsByProduct = { a: [obsA, obsB] };
    const rows = buildShoppingRows([{ id: "i1", product_id: "a", quantity: 1 }], products, obsByProduct, {}, RATE);
    return buildStoreComparison(rows, { obsByProduct, productsById: products, rate: RATE });
  };
  const stale = makeCmp(
    seObs({ id: "s1", product_id: "a", store_id: "sa", store_name: "A", price: 10, confirmed_at: daysAgo(12) }),
    seObs({ id: "s2", product_id: "a", store_id: "sb", store_name: "B", price: 12 }),
  );
  assert.equal(stale.canHighlightCheapest, false);

  const pant = makeCmp(
    seObs({ id: "p1", product_id: "a", store_id: "sa", store_name: "A", price: 10, deposit_extra: true }),
    seObs({ id: "p2", product_id: "a", store_id: "sb", store_name: "B", price: 12 }),
  );
  assert.equal(pant.canHighlightCheapest, false);

  const member = makeCmp(
    seObs({ id: "m1", product_id: "a", store_id: "sa", store_name: "A", price: 10, membership_required: true }),
    seObs({ id: "m2", product_id: "a", store_id: "sb", store_name: "B", price: 12 }),
  );
  assert.equal(member.canHighlightCheapest, false);
});

test("Regresjon 2: ferdig liste beregnes på nytt gjennom prismotoren når antall endres (3 for 90 SEK)", () => {
  const products = {
    p1: { id: "p1", name: "Pasta", country: "SE", quantity: 500, unit: "g" },
  };
  const obsByProduct = {
    p1: [seObs({ product_id: "p1", price: 90, price_type: "multiprice", price_basis: "bundle", min_packages: 3 })],
  };
  const items = [{ product: products.p1, quantity: 1, row: null }];
  const ctx = { productsById: products, obsByProduct, matchByProduct: {}, rate: RATE };
  const qty1 = calculatePresetSelectionEstimate(items, { p1: true }, { p1: 1 }, ctx);
  assert.equal(qty1.estimateSek, null);
  assert.equal(qty1.pricedCount, 0);
  const qty3 = calculatePresetSelectionEstimate(items, { p1: true }, { p1: 3 }, ctx);
  assert.equal(qty3.estimateSek, 90);
  assert.equal(qty3.pricedCount, 1);
  assert.equal(qty3.rowsByProductId.p1.seCheckoutSek, 90);
});

test("Regresjon 3: pant skilles fra varepris (20 + 2 = 22 SEK), ignorerer deposit_amount og verner matbesparelse", () => {
  const products = {
    se1: { id: "se1", name: "Brus", country: "SE", quantity: 1.5, unit: "l" },
    no1: { id: "no1", name: "Brus", country: "NO", quantity: 1.5, unit: "l" },
  };
  const matches = { se1: [{ no_product_id: "no1", se_product_id: "se1", status: "approved" }] };
  const obs = {
    se1: [
      seObs({ id: "g1", product_id: "se1", price: 20, deposit_extra: true, deposit_amount: 99 }),
      seObs({ id: "dep1", product_id: "se1", price: 2, price_type: "deposit", price_basis: "package" }),
    ],
    no1: [noObs({ product_id: "no1", price: 30, deposit_extra: false })],
  };
  const rows = buildShoppingRows([{ id: "i1", product_id: "se1", quantity: 1 }], products, obs, matches, RATE);
  const est = swedishCheckoutEstimate(rows);
  assert.equal(est.goodsEstimateSek, 20);
  assert.equal(est.depositEstimateSek, 2);
  assert.equal(est.estimateSek, 22);
  assert.equal(est.hasUnknownDeposit, false);
  // Varebesparelsen er fortsatt 30 - 20 = 10 NOK uten pant!
  assert.equal(savingTotals(rows).saving, 10);

  // Egen svensk pris med pant inkludert når katalogpant er ukjent skal ikke gi falsk varebesparelse.
  const obsUnknownPant = {
    se1: [seObs({ product_id: "se1", price: 20, deposit_extra: true })],
    no1: [noObs({ product_id: "no1", price: 30, deposit_extra: false })],
  };
  const ownPantRows = buildShoppingRows(
    [{ id: "i2", product_id: "se1", quantity: 1, personal_se_price: 22, personal_se_price_includes_pant: true, personal_se_price_recorded_at: daysAgo(1) }],
    products,
    obsUnknownPant,
    matches,
    RATE,
  );
  assert.equal(savingTotals(ownPantRows).saving, null);
  assert.equal(swedishCheckoutEstimate(ownPantRows).estimateSek, 22);
});

test("Regresjon 4: Max 1 erbjudande per kund gir 210 SEK (ikke 180 SEK) selv med max_packages: 6", () => {
  const bundle = seObs({
    price: 90,
    price_type: "multiprice",
    price_basis: "bundle",
    min_packages: 3,
    max_packages: 6,
    allow_multiple_bundles: true, // Motstridende flagg — conditions må vinne konservativt!
    conditions: "Max 1 erbjudande per kund",
  });
  const regular = seObs({ price: 40, price_type: "regular" });
  const cost = packageCostParts(bundle, 6, regular);
  assert.equal(cost.total, 210);
});

test("Regresjon 5: Angre sletting bevarer svensk og norsk egenpris, dato, pantvalg, mengde og avkryssing", async () => {
  const row = {
    id: "item-9",
    list_id: "list-1",
    product_id: "se-brus",
    quantity: 3,
    checked: true,
    personal_no_price: 39.9,
    personal_no_price_recorded_at: "2026-12-01T10:00:00.000Z",
    personal_se_price: 24.5,
    personal_se_price_recorded_at: "2026-12-10T11:30:00.000Z",
    personal_se_price_includes_pant: true,
  };
  const snap = removedItemSnapshot(row, "list-1");
  let createdPayload = null;
  const restored = await restoreRemovedItem(
    { ShoppingListItems: { create: async (data) => (createdPayload = { id: "item-10", ...data }) } },
    snap,
    "list-1",
  );
  assert.equal(restored.personal_se_price, 24.5);
  assert.equal(restored.personal_se_price_recorded_at, "2026-12-10T11:30:00.000Z");
  assert.equal(restored.personal_se_price_includes_pant, true);
  assert.equal(restored.personal_no_price, 39.9);
  assert.equal(restored.personal_no_price_recorded_at, "2026-12-01T10:00:00.000Z");
  assert.equal(restored.quantity, 3);
  assert.equal(restored.checked, true);
  assert.equal("id" in snap, false);
  assert.ok(createdPayload);
});

test("Regresjon 6: sammenslåing slår sammen duplikater, legger til antall og bevarer egne priser", () => {
  const existing = [
    { id: "r1", product_id: "d1", quantity: 3, checked: true, personal_se_price: 19, personal_no_price: 29 },
  ];
  const merged = planPresetMerge(existing, [
    { productId: "d1", quantity: 2 },
    { productId: "d1", quantity: 1 },
    { productId: "m1", quantity: 2 },
    { productId: "m1", quantity: 1 },
  ]);
  assert.deepEqual(merged.toCreate, [{ product_id: "m1", quantity: 3, checked: false }]);
  assert.equal(merged.toUpdate.length, 1);
  assert.equal(merged.toUpdate[0].id, "r1");
  assert.equal(merged.toUpdate[0].nextQuantity, 6);
  assert.equal(merged.toUpdate[0].patch.checked, false);
  assert.equal("personal_se_price" in merged.toUpdate[0].patch, false);
  assert.equal("personal_no_price" in merged.toUpdate[0].patch, false);
});

test("Regresjon 7: 20 SEK + 2 SEK pant gir 22 SEK og 20,90 NOK ved kurs 95 NOK per 100 SEK", () => {
  const rate95 = { rate: 95, rate_date: daysAgo(1) };
  const products = {
    se1: { id: "se1", name: "Brus", country: "SE", quantity: 1.5, unit: "l" },
    no1: { id: "no1", name: "Brus", country: "NO", quantity: 1.5, unit: "l" },
  };
  const matches = { se1: [{ no_product_id: "no1", se_product_id: "se1", status: "approved" }] };
  const obs = {
    se1: [
      seObs({ id: "g1", product_id: "se1", price: 20, deposit_extra: true }),
      seObs({ id: "dep1", product_id: "se1", price: 2, price_type: "deposit", price_basis: "package" }),
    ],
    no1: [noObs({ product_id: "no1", price: 30, deposit_extra: false })],
  };
  const rows = buildShoppingRows([{ id: "i1", product_id: "se1", quantity: 1 }], products, obs, matches, rate95);
  assert.equal(rows[0].seDepositSek, 2);
  assert.equal(rows[0].seDepositNok, 1.9);
  assert.equal(rows[0].seCheckoutSek, 22);
  assert.equal(rows[0].seCheckoutNok, 20.9);
  const est = swedishCheckoutEstimate(rows);
  assert.equal(est.goodsEstimateSek, 20);
  assert.equal(est.depositEstimateSek, 2);
  assert.equal(est.estimateSek, 22);
  assert.equal(est.estimate, 20.9);
  assert.equal(est.hasUnknownDeposit, false);
  // Varebesparelsen skal fortsatt kun gjelde vareprisen: 30 - 19 = 11 NOK.
  assert.equal(savingTotals(rows).saving, 11);

  // Egen svensk pris uten butikktilknytning skal ikke hente pant fra en spesifikk butikkavdeling.
  const ownStoreBoundRows = buildShoppingRows(
    [{ id: "i2a", product_id: "se1", quantity: 1, personal_se_price: 22, personal_se_price_includes_pant: true, personal_se_price_recorded_at: daysAgo(1) }],
    products,
    obs,
    matches,
    rate95,
  );
  assert.equal(ownStoreBoundRows[0].seCheckoutSek, 22);
  assert.equal(ownStoreBoundRows[0].seCheckoutNok, 20.9);
  assert.equal(savingTotals(ownStoreBoundRows).saving, null);

  // Med generell/butikkløs pant (store_id: null) trekkes 2 SEK fra vareprisen også for egen svensk pris inkl. pant.
  const obsGeneralDeposit = {
    ...obs,
    se1: [
      seObs({ id: "g1", product_id: "se1", price: 20, deposit_extra: true }),
      seObs({ id: "dep-gen", product_id: "se1", store_id: null, store_name: null, price: 2, price_type: "deposit", price_basis: "package" }),
    ],
  };
  const ownRows = buildShoppingRows(
    [{ id: "i2", product_id: "se1", quantity: 1, personal_se_price: 22, personal_se_price_includes_pant: true, personal_se_price_recorded_at: daysAgo(1) }],
    products,
    obsGeneralDeposit,
    matches,
    rate95,
  );
  assert.equal(ownRows[0].seCheckoutSek, 22);
  assert.equal(ownRows[0].seCheckoutNok, 20.9);
  assert.equal(ownRows[0].seCost, 19);
  assert.equal(swedishCheckoutEstimate(ownRows).estimate, 20.9);
  assert.equal(savingTotals(ownRows).saving, 11);
});

test("Regresjon 8: utdaterte og inaktive pantobservasjoner brukes ikke som bekreftet pantbeløp", () => {
  const rate95 = { rate: 95, rate_date: daysAgo(1) };
  const products = {
    se1: { id: "se1", name: "Brus", country: "SE", quantity: 1.5, unit: "l" },
  };
  const badDeposits = [
    seObs({ id: "dep-stale", product_id: "se1", price: 2, price_type: "deposit", price_basis: "package", confirmed_at: daysAgo(10) }),
    seObs({ id: "dep-inactive", product_id: "se1", price: 2, price_type: "deposit", price_basis: "package", is_current: false }),
    seObs({ id: "dep-expired", product_id: "se1", price: 2, price_type: "deposit", price_basis: "package", valid_until: daysAgo(1) }),
    seObs({ id: "dep-future", product_id: "se1", price: 2, price_type: "deposit", price_basis: "package", valid_from: daysAgo(-3) }),
    seObs({ id: "dep-sample", product_id: "se1", price: 2, price_type: "deposit", price_basis: "package", is_sample: true }),
  ];
  for (const dep of badDeposits) {
    const rows = buildShoppingRows(
      [{ id: "i1", product_id: "se1", quantity: 1 }],
      products,
      { se1: [seObs({ id: "g1", product_id: "se1", price: 20, deposit_extra: true }), dep] },
      {},
      rate95,
    );
    const est = swedishCheckoutEstimate(rows);
    assert.equal(rows[0].seDepositSek, null, dep.id);
    assert.equal(est.depositEstimateSek, 0, dep.id);
    assert.equal(est.estimateSek, 20, dep.id);
    assert.equal(est.estimate, 19, dep.id);
    assert.equal(est.hasUnknownDeposit, true, dep.id);
    assert.equal(est.isProvisional, true, dep.id);
  }
});

test("Regresjon 9: egen svensk pris skjuler ikke varens originale katalogpriser i butikksammenligning", () => {
  const products = {
    p1: { id: "p1", name: "Kaffe", country: "SE", quantity: 500, unit: "g" },
    p2: { id: "p2", name: "Ost", country: "SE", quantity: 500, unit: "g" },
  };
  const obsByProduct = {
    p1: [
      seObs({ id: "a1", product_id: "p1", store_id: "store-a", store_name: "Butikk A", channel: "store", location_verified: true, price: 10 }),
      seObs({ id: "b1", product_id: "p1", store_id: "store-b", store_name: "Butikk B", channel: "store", location_verified: true, price: 12 }),
    ],
    p2: [
      seObs({ id: "a2", product_id: "p2", store_id: "store-a", store_name: "Butikk A", channel: "store", location_verified: true, price: 20 }),
      seObs({ id: "b2", product_id: "p2", store_id: "store-b", store_name: "Butikk B", channel: "store", location_verified: true, price: 16 }),
    ],
  };
  const rows = buildShoppingRows(
    [
      { id: "i1", product_id: "p1", quantity: 1, personal_se_price: 9, personal_se_price_recorded_at: daysAgo(1) },
      { id: "i2", product_id: "p2", quantity: 1 },
    ],
    products,
    obsByProduct,
    {},
    RATE,
  );
  assert.equal(rows[0].seProduct.id, "personal-se:i1");
  assert.equal(rows[0].catalogSeProductId, "p1");
  const cmp = buildStoreComparison(rows, { obsByProduct, productsById: products, matchByProduct: {}, rate: RATE });
  const a = cmp.physicalStores.find((s) => s.storeId === "store-a");
  const b = cmp.physicalStores.find((s) => s.storeId === "store-b");
  assert.equal(a?.estimateSek, 30);
  assert.equal(b?.estimateSek, 28);
  assert.equal(cmp.canHighlightCheapest, true);
  assert.equal(cmp.cheapestBasket?.key, "store:store-b");
});
