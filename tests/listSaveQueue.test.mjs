import test from "node:test";
import assert from "node:assert/strict";
import { memoryClient } from "./helpers.mjs";
import { addFromCard, addProductToList } from "../src/lib/listSave.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Forsinket testklient: lesingen skjer etter en pause, slik at to overlappende
// kall uten kø ville lest den samme gamle raden før noen av dem skrev.
function slowClient(entities, { userId = "u1", delay = 8 } = {}) {
  const pause = () => wait(delay);
  return {
    ShoppingLists: {
      filter: async (query, options) => {
        await pause();
        return entities.ShoppingLists.filter(query, options);
      },
      create: async (record) => {
        await pause();
        return entities.ShoppingLists.create({ ...record, created_by_id: userId });
      },
    },
    ShoppingListItems: {
      filter: async (query, options) => {
        await pause();
        return entities.ShoppingListItems.filter(query, options);
      },
      create: async (record) => {
        await pause();
        return entities.ShoppingListItems.create(record);
      },
      update: async (id, patch) => {
        await pause();
        return entities.ShoppingListItems.update(id, patch);
      },
    },
  };
}

const rowIds = (data) => data.ShoppingListItems.map((row) => row.id);

test("tom liste og to overlappende tillegg gir én rad med to pakker", async () => {
  const { entities, data } = memoryClient();
  const client = slowClient(entities, { userId: "q_empty" });
  await Promise.all([
    addProductToList(client, {
      userId: "q_empty",
      productId: "se_kjott",
      packages: 1,
    }),
    addProductToList(client, {
      userId: "q_empty",
      productId: "se_kjott",
      packages: 1,
    }),
  ]);
  assert.equal(data.ShoppingLists.length, 1, "én liste per bruker");
  assert.equal(data.ShoppingListItems.length, 1, "samme vare skal være én rad");
  assert.equal(data.ShoppingListItems[0].quantity, 2);
});

test("eksisterende rad med to pakker og to overlappende tillegg gir fire", async () => {
  const { entities, data } = memoryClient({
    ShoppingLists: [{ id: "l1", name: "Min handleliste", created_by_id: "q_row" }],
    ShoppingListItems: [
      { id: "i1", list_id: "l1", product_id: "se_kjott", quantity: 2 },
    ],
  });
  const client = slowClient(entities, { userId: "q_row" });
  await Promise.all([
    addProductToList(client, { userId: "q_row", productId: "se_kjott" }),
    addProductToList(client, { userId: "q_row", productId: "se_kjott" }),
  ]);
  assert.equal(data.ShoppingListItems.length, 1, "raden skal ikke dobles");
  assert.equal(data.ShoppingListItems[0].quantity, 4);
  assert.deepEqual(rowIds(data), ["i1"], "ingen ny rad skal oppstå");
});

test("køen frigjøres etter feil, og senere tillegg teller riktig", async () => {
  const { entities, data } = memoryClient({
    ShoppingLists: [{ id: "l1", name: "Min handleliste", created_by_id: "q_err" }],
  });
  let failures = 1;
  const base = slowClient(entities, { userId: "q_err" });
  const client = {
    ShoppingLists: base.ShoppingLists,
    ShoppingListItems: {
      ...base.ShoppingListItems,
      create: async (record) => {
        await wait(8);
        if (failures > 0) {
          failures -= 1;
          throw new Error("nettverksfeil");
        }
        return entities.ShoppingListItems.create(record);
      },
    },
  };
  const calls = await Promise.allSettled([
    addProductToList(client, { userId: "q_err", productId: "se_kjott" }),
    addProductToList(client, { userId: "q_err", productId: "se_kjott" }),
  ]);
  assert.equal(calls[0].status, "rejected", "første lagring skal feile");
  assert.equal(calls[1].status, "fulfilled", "andre lagring skal slippe gjennom");
  assert.equal(calls[1].value.quantity, 1);
  assert.equal(data.ShoppingListItems.length, 1);

  // Køen er brukbar igjen: to nye overlappende tillegg teller videre fra raden.
  await Promise.all([
    addProductToList(client, { userId: "q_err", productId: "se_kjott" }),
    addProductToList(client, { userId: "q_err", productId: "se_kjott" }),
  ]);
  assert.equal(data.ShoppingListItems.length, 1);
  assert.equal(data.ShoppingListItems[0].quantity, 3);
});

test("ulike brukere deler verken kø eller liste", async () => {
  const { entities, data } = memoryClient();
  await Promise.all([
    addProductToList(slowClient(entities, { userId: "q_a" }), {
      userId: "q_a",
      productId: "se_kjott",
    }),
    addProductToList(slowClient(entities, { userId: "q_b" }), {
      userId: "q_b",
      productId: "se_kjott",
    }),
  ]);
  const lists = data.ShoppingLists;
  assert.equal(lists.length, 2, "hver bruker skal ha sin egen liste");
  assert.deepEqual(
    lists.map((list) => list.created_by_id).sort(),
    ["q_a", "q_b"],
  );
  assert.equal(data.ShoppingListItems.length, 2);
  for (const row of data.ShoppingListItems) {
    assert.equal(row.quantity, 1);
    assert.ok(
      lists.some((list) => list.id === row.list_id),
      "raden skal høre til brukerens egen liste",
    );
  }
  assert.notEqual(
    data.ShoppingListItems[0].list_id,
    data.ShoppingListItems[1].list_id,
  );
});

test("sekvensielle tillegg gir samme resultat uten kø", async () => {
  const { entities, data } = memoryClient({
    ShoppingLists: [{ id: "l1", name: "Min handleliste", created_by_id: "q_seq" }],
  });
  const client = slowClient(entities, { userId: "q_seq", delay: 2 });
  await addProductToList(client, { userId: "q_seq", productId: "se_kjott" });
  await addProductToList(client, { userId: "q_seq", productId: "se_kjott" });
  assert.equal(data.ShoppingListItems.length, 1);
  assert.equal(data.ShoppingListItems[0].quantity, 2);
});

test("dobbeltklikk på samme knapp slipper fortsatt bare gjennom én lagring", async () => {
  const { entities, data } = memoryClient();
  const client = slowClient(entities, { userId: "q_click" });
  const holder = { current: false };
  let started = 0;
  const click = () =>
    addFromCard({
      auth: {
        isAuthenticated: async () => true,
        me: async () => ({ id: "q_click" }),
        redirectToLogin: () => {
          throw new Error("skal ikke omdirigere");
        },
      },
      entities: client,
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