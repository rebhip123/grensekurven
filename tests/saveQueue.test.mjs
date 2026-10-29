import test from "node:test";
import assert from "node:assert/strict";
import { createWriteQueue } from "../src/lib/saveQueue.js";

const tick = (ms = 25) => new Promise((resolve) => setTimeout(resolve, ms));

function setup(save) {
  const statuses = [];
  const queue = createWriteQueue({
    save,
    onStatus: (id, status, detail) => statuses.push([id, status, detail]),
  });
  return { queue, statuses };
}

test("raske trykk: siste antall vinner, og mellomledd slås sammen", async () => {
  const db = new Map([["i1", 1]]);
  const sent = [];
  const { queue } = setup(async (id, patch) => {
    sent.push(patch.quantity);
    await tick(3);
    db.set(id, patch.quantity);
    return { id, ...patch };
  });

  queue.queue("i1", { quantity: 2 });
  queue.queue("i1", { quantity: 3 });
  queue.queue("i1", { quantity: 4 });
  await tick(40);

  assert.equal(db.get("i1"), 4, "databasen skal ha siste antall");
  assert.deepEqual(sent, [2, 4], "bare første og siste verdi trengs");
  assert.equal(queue.pending("i1"), false);
  assert.equal(queue.saving("i1"), false);
});

test("aldri to skrivinger samtidig for samme rad, og rekkefølgen holdes", async () => {
  const db = [];
  let active = 0;
  let maxActive = 0;
  const { queue } = setup(async (id, patch) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    db.push(patch.quantity);
    // Første skriving er tregest: et svar «i feil rekkefølge» ville overskrevet
    // et nyere antall hvis skrivingene hadde gått parallelt.
    await tick(patch.quantity === 2 ? 30 : 2);
    active -= 1;
    return { id, ...patch };
  });

  queue.queue("i1", { quantity: 2 });
  queue.queue("i1", { quantity: 3 });
  await tick(60);

  assert.equal(maxActive, 1, "skrivingene må serialiseres per rad");
  assert.deepEqual(db, [2, 3]);
  assert.equal(db.at(-1), 3);
});

test("feil stopper raden, varsles og lar neste endring prøve på nytt", async () => {
  const db = new Map();
  let failing = true;
  const { queue, statuses } = setup(async (id, patch) => {
    if (failing) throw new Error("nettverk");
    db.set(id, patch.quantity);
    return { id, ...patch };
  });

  queue.queue("i1", { quantity: 2 });
  await tick(20);

  const error = statuses.find(([, status]) => status === "error");
  assert.ok(error, "feilen skal rapporteres");
  assert.equal(error[0], "i1");
  assert.equal(queue.pending("i1"), false, "ingenting skal bli stående i køen");
  assert.equal(queue.saving("i1"), false);

  failing = false;
  queue.queue("i1", { quantity: 5 });
  await tick(20);
  assert.equal(db.get("i1"), 5, "raden skal kunne lagres igjen etter en feil");
});

test("ulike rader skrives uavhengig av hverandre", async () => {
  const db = new Map();
  const { queue } = setup(async (id, patch) => {
    await tick(5);
    db.set(id, patch.quantity);
    return { id, ...patch };
  });

  queue.queue("a", { quantity: 2 });
  queue.queue("b", { quantity: 9 });
  queue.queue("a", { quantity: 3 });
  await tick(50);

  assert.equal(db.get("a"), 3);
  assert.equal(db.get("b"), 9);
});