import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { MemoryRouter } from "react-router-dom";
import { memoryClient, rateRow } from "./helpers.mjs";
import {
  addFromCard,
  addProductToList,
  listAddLabel,
  validPersonalPrice,
} from "../src/lib/listSave.js";
import { takeProductDraft } from "../src/lib/productDraft.js";
import { loadListSummary } from "../src/lib/homeListSummary.js";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Gjestens utkast bruker sessionStorage. Testen gir den en isolert, minnebasert
// utgave, slik at ingenting rører en ekte nettleser.
function fakeSessionStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  };
}

const loggedIn = (id = "u1") => ({
  isAuthenticated: async () => true,
  me: async () => ({ id }),
  redirectToLogin: () => {
    throw new Error("skal ikke omdirigere en innlogget bruker");
  },
});

// Plattformen setter created_by_id på nye rader fra økten. Testklienten gjør
// det samme, slik at egen liste og eierskapsreglene virker isolert.
const owned = (entities, userId) => ({
  ShoppingLists: {
    filter: (query, options) => entities.ShoppingLists.filter(query, options),
    create: (record) =>
      entities.ShoppingLists.create({ ...record, created_by_id: userId }),
  },
  ShoppingListItems: entities.ShoppingListItems,
  Products: entities.Products,
  ProductMatches: entities.ProductMatches,
  PriceObservations: entities.PriceObservations,
  ExchangeRates: entities.ExchangeRates,
});

test("kortet lagrer den svenske varen som én pakke, uten privat norsk pris", async () => {
  const { entities, data } = memoryClient();
  const result = await addFromCard({
    auth: loggedIn(),
    entities: owned(entities, "u1"),
    productId: "se_kjott",
    holder: { current: false },
    onStart: () => {},
  });
  assert.equal(result.redirected, false);
  assert.equal(data.ShoppingLists.length, 1);
  assert.equal(data.ShoppingLists[0].destination_country, "SE");
  assert.equal(data.ShoppingListItems.length, 1);
  const row = data.ShoppingListItems[0];
  assert.equal(row.product_id, "se_kjott");
  assert.equal(row.quantity, 1);
  // Kortets norske referansepris skal aldri bli brukerens egen pris.
  assert.equal(row.personal_no_price, undefined);
  assert.equal(row.personal_no_price_recorded_at, undefined);
});

test("eksisterende rad økes, og egen pris, tidsstempel og mengderad bevares", async () => {
  const { entities, data } = memoryClient({
    ShoppingLists: [{ id: "l1", name: "Min handleliste", created_by_id: "u1" }],
    ShoppingListItems: [
      {
        id: "i1",
        list_id: "l1",
        product_id: "se_kjott",
        quantity: 2,
        personal_no_price: 49.9,
        personal_no_price_recorded_at: "2026-10-01T10:00:00.000Z",
      },
      {
        id: "i2",
        list_id: "l1",
        product_id: "se_kjott",
        quantity: 1,
        desired_quantity: 500,
        desired_unit: "g",
      },
    ],
  });
  await addProductToList(owned(entities, "u1"), {
    userId: "u1",
    productId: "se_kjott",
    packages: 1,
  });
  const row = data.ShoppingListItems.find((r) => r.id === "i1");
  assert.equal(row.quantity, 3);
  assert.equal(row.personal_no_price, 49.9);
  assert.equal(row.personal_no_price_recorded_at, "2026-10-01T10:00:00.000Z");
  const amountRow = data.ShoppingListItems.find((r) => r.id === "i2");
  assert.equal(amountRow.quantity, 1);
  assert.equal(amountRow.desired_unit, "g");
  assert.equal(data.ShoppingLists.length, 1);
  assert.equal(data.ShoppingListItems.length, 2);
});

test("produktsidens antall og egenpris lagres med nytt tidsstempel", async () => {
  const { entities, data } = memoryClient();
  const client = owned(entities, "u1");
  await addProductToList(client, {
    userId: "u1",
    productId: "se_kjott",
    packages: 3,
    personalPrice: 49.9,
  });
  const row = data.ShoppingListItems[0];
  assert.equal(row.quantity, 3);
  assert.equal(row.personal_no_price, 49.9);
  assert.ok(
    Math.abs(Date.now() - Date.parse(row.personal_no_price_recorded_at)) <
      60 * 1000,
  );
  // Taket er 99 pakker, også når raden finnes fra før.
  await addProductToList(client, {
    userId: "u1",
    productId: "se_kjott",
    packages: 99,
  });
  assert.equal(data.ShoppingLists.length, 1, "samme liste skal gjenbrukes");
  assert.equal(data.ShoppingListItems[0].quantity, 99);
});

test("to samtidige kortklikk oppretter bare én handleliste", async () => {
  const { entities, data } = memoryClient();
  // Forsinket listelesing gjør at begge kallene faktisk overlapper.
  const slow = {
    ShoppingLists: {
      filter: async (query, options) => {
        await delay(5);
        return entities.ShoppingLists.filter(query, options);
      },
      create: async (record) => {
        await delay(5);
        return entities.ShoppingLists.create({
          ...record,
          created_by_id: "u1",
        });
      },
    },
    ShoppingListItems: entities.ShoppingListItems,
  };
  await Promise.all([
    addProductToList(slow, {
      userId: "u1",
      productId: "se_kjott",
      packages: 1,
    }),
    addProductToList(slow, {
      userId: "u1",
      productId: "se_bacon",
      packages: 1,
    }),
  ]);
  assert.equal(data.ShoppingLists.length, 1);
  assert.equal(data.ShoppingListItems.length, 2);
  assert.deepEqual(
    data.ShoppingListItems.map((r) => r.list_id),
    [data.ShoppingLists[0].id, data.ShoppingLists[0].id],
  );
});

test("et dobbeltklikk på samme kort lagrer bare én pakke", async () => {
  const { entities, data } = memoryClient();
  const holder = { current: false };
  let started = 0;
  const click = () =>
    addFromCard({
      auth: loggedIn(),
      entities: owned(entities, "u1"),
      productId: "se_kjott",
      holder,
      onStart: () => {
        started += 1;
      },
    });
  const [first, second] = await Promise.all([click(), click()]);
  assert.equal(first.skipped, false);
  assert.equal(second.skipped, true);
  assert.equal(started, 1);
  assert.equal(data.ShoppingListItems.length, 1);
  assert.equal(data.ShoppingListItems[0].quantity, 1);
  assert.equal(holder.current, false);
});

test("gjesten sendes til riktig svenske produktside med ett pakke-utkast", async () => {
  globalThis.sessionStorage = fakeSessionStorage();
  try {
    const { entities, data } = memoryClient();
    const redirects = [];
    const holder = { current: false };
    const result = await addFromCard({
      auth: {
        isAuthenticated: async () => false,
        me: async () => ({ id: "u1" }),
        redirectToLogin: (path) => redirects.push(path),
      },
      entities,
      productId: "se_kjott",
      holder,
    });
    assert.equal(result.redirected, true);
    assert.deepEqual(redirects, ["/produkt/se_kjott"]);
    assert.equal((data.ShoppingLists || []).length, 0);
    assert.equal((data.ShoppingListItems || []).length, 0);
    assert.equal(holder.current, false);
    assert.deepEqual(takeProductDraft("se_kjott"), {
      qty: 1,
      personalPrice: "",
    });
    // Utkastet brukes nøyaktig én gang.
    assert.equal(takeProductDraft("se_kjott"), null);
  } finally {
    delete globalThis.sessionStorage;
  }
});

test("lagringsfeil gir feil tilbake til knappen og frigjør vernet", async () => {
  const { entities } = memoryClient();
  const failing = {
    ShoppingLists: owned(entities, "u1").ShoppingLists,
    ShoppingListItems: {
      filter: async () => ({ items: [] }),
      create: async () => {
        throw new Error("nettverksfeil");
      },
    },
  };
  const holder = { current: false };
  await assert.rejects(
    addFromCard({
      auth: loggedIn(),
      entities: failing,
      productId: "se_kjott",
      holder,
    }),
  );
  assert.equal(holder.current, false);
});

test("knappens tekster og validering av egen pris", () => {
  assert.equal(listAddLabel("saving"), "Legger til …");
  assert.equal(listAddLabel("added"), "Lagt til");
  assert.equal(listAddLabel("idle"), "+ Legg til 1 pakke");
  assert.equal(listAddLabel("error"), "+ Legg til 1 pakke");
  assert.equal(validPersonalPrice("49,90"), 49.9);
  assert.equal(validPersonalPrice(0), null);
  assert.equal(validPersonalPrice(""), null);
});

test("sammendraget på forsiden regnes på nytt etter bekreftet lagring", async () => {
  const { entities } = memoryClient({
    Products: [
      {
        id: "no1",
        name: "Kjøttdeig",
        country: "NO",
        quantity: 400,
        unit: "g",
        package_label: "400 g",
      },
      {
        id: "se1",
        name: "Nötfärs",
        country: "SE",
        quantity: 500,
        unit: "g",
        package_label: "500 g",
      },
    ],
    ProductMatches: [
      {
        id: "m1",
        no_product_id: "no1",
        se_product_id: "se1",
        status: "approved",
      },
    ],
    PriceObservations: [
      {
        id: "o1",
        product_id: "no1",
        store_country: "NO",
        store_name: "MENY",
        price_type: "regular",
        price: 64.9,
        currency: "NOK",
        is_current: true,
        confirmed_at: new Date().toISOString(),
      },
      {
        id: "o2",
        product_id: "se1",
        store_country: "SE",
        store_name: "Coop",
        channel: "store",
        source: "primat",
        price_type: "regular",
        price: 65,
        currency: "SEK",
        is_current: true,
        confirmed_at: new Date().toISOString(),
      },
    ],
    ExchangeRates: [rateRow(100)],
  });

  const client = owned(entities, "u1");
  const empty = await loadListSummary(client, "u1");
  assert.equal(empty.summary.count, 0);

  await addProductToList(client, {
    userId: "u1",
    productId: "se1",
    packages: 1,
  });
  const afterOne = await loadListSummary(client, "u1");
  assert.equal(afterOne.summary.count, 1);
  assert.equal(afterOne.summary.priced, 1);
  assert.equal(afterOne.summary.estimate, 65);
  assert.ok(afterOne.raw, "råvarene må lagres for revurdering ved faneaktivering");

  await addProductToList(client, {
    userId: "u1",
    productId: "se1",
    packages: 1,
  });
  const afterTwo = await loadListSummary(client, "u1");
  assert.equal(afterTwo.summary.count, 1, "samme vare skal ikke bli to rader");
  assert.equal(afterTwo.summary.estimate, 130);
});

test("det faktiske kortet har kompakt handlelisteknapp utenfor produktlenkene", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: HomeComparisonCard } = await server.ssrLoadModule(
      "/src/components/home/HomeComparisonCard.jsx",
    );
    const { buildFrontPageCards } = await server.ssrLoadModule(
      "/src/lib/frontPageComparisons.js",
    );
    const card = buildFrontPageCards(
      [
        {
          id: "6ae3420838179ffc3980ba73",
          no_product_id: "no_kjott",
          se_product_id: "se_kjott",
          status: "approved",
        },
      ],
      {
        no_kjott: {
          id: "no_kjott",
          name: "Kjøttdeig 14% Fett",
          brand: "First price",
          country: "NO",
          source: "meny",
          quantity: 400,
          unit: "g",
          package_label: "400 g",
        },
        se_kjott: {
          id: "se_kjott",
          name: "Nötfärs 12%",
          brand: "Scan",
          country: "SE",
          source: "primat",
          quantity: 500,
          unit: "g",
          package_label: "500 g",
        },
      },
      [
        {
          id: "o1",
          product_id: "no_kjott",
          store_name: "MENY",
          store_country: "NO",
          source: "meny",
          price_type: "regular",
          is_current: true,
          confirmed_at: new Date().toISOString(),
          price: 64.9,
          currency: "NOK",
        },
        {
          id: "o2",
          product_id: "se_kjott",
          store_name: "Coop",
          store_country: "SE",
          channel: "store",
          source: "primat",
          price_type: "regular",
          is_current: true,
          confirmed_at: new Date().toISOString(),
          price: 65,
          currency: "SEK",
        },
      ],
      rateRow(93.58),
    )[0];
    assert.ok(card, "kortet ble ikke tegnet");

    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(HomeComparisonCard, { card }),
      ),
    );
    const buttonAt = html.indexOf("+ Handleliste · 1 pakke");
    assert.ok(buttonAt > 0, "knappen mangler");
    assert.match(html, /min-h-\[44px\]/);
    assert.match(html, /focus-visible:ring-2/);
    // Miniatyren kan ha sin egen diskrete merking, så vi henter knappens navn.
    const label = html.match(/aria-label="(Legg til[^"]+)"/);
    assert.ok(label, "knappen mangler tilgjengelig navn");
    // Knappen gjelder den svenske varen, ikke den norske.
    assert.match(label[1], /Nötfärs 12%/);
    assert.doesNotMatch(label[1], /Kjøttdeig/);
    // Ingen åpen produktlenke rundt knappen.
    const before = html.slice(0, buttonAt);
    const opens = (before.match(/<a /g) || []).length;
    const closes = (before.match(/<\/a>/g) || []).length;
    assert.equal(opens, closes, "knappen skal ligge utenfor produktlenkene");
  } finally {
    await server.close();
  }
});
 test("adding more packages reopens a checked row, without changing its own price", async()=>{
 const {entities,data}=memoryClient({ShoppingLists:[{id:"l1",created_by_id:"u1"}],ShoppingListItems:[{id:"i1",list_id:"l1",product_id:"se_kjott",quantity:2,checked:true,personal_no_price:49.9}]});
 await addProductToList(owned(entities,"u1"),{userId:"u1",productId:"se_kjott",packages:1});
 assert.equal(data.ShoppingListItems[0].checked,false);
 assert.equal(data.ShoppingListItems[0].quantity,3);
 assert.equal(data.ShoppingListItems[0].personal_no_price,49.9);
 });
