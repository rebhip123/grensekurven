import test from "node:test";
import assert from "node:assert/strict";
import { mergeReloadedItems } from "../src/lib/itemsReload.js";
import { createWriteQueue } from "../src/lib/saveQueue.js";

const tick = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------- ren logikk

test("et eldre svar overskriver ikke et nyere antall", () => {
  const versions = { i1: 5 };
  const merged = mergeReloadedItems(
    [{ id: "i1", quantity: 2 }],
    [{ id: "i1", quantity: 7 }],
    { startedAt: 4, versionOf: (id) => versions[id] || 0, busy: () => false },
  );
  assert.equal(merged[0].quantity, 7);
});

test("uten nyere trykk vinner databasen, så en lagringsfeil rettes opp", () => {
  const merged = mergeReloadedItems(
    [{ id: "i1", quantity: 2 }],
    [{ id: "i1", quantity: 9 }],
    { startedAt: 5, versionOf: () => 5, busy: () => false },
  );
  assert.equal(merged[0].quantity, 2);
});

test("en rad som fortsatt skrives beholder den lokale verdien", () => {
  const merged = mergeReloadedItems(
    [{ id: "i1", quantity: 2 }],
    [{ id: "i1", quantity: 4 }],
    { startedAt: 9, versionOf: () => 1, busy: (id) => id === "i1" },
  );
  assert.equal(merged[0].quantity, 4);
});

test("ny rad som ikke finnes i svaret blir stående", () => {
  const merged = mergeReloadedItems(
    [{ id: "i1", quantity: 3 }],
    [
      { id: "i1", quantity: 8 },
      { id: "ny", quantity: 2 },
    ],
    {
      startedAt: 1,
      versionOf: (id) => (id === "ny" ? 2 : 1),
      busy: () => false,
    },
  );
  assert.deepEqual(
    merged.map((row) => [row.id, row.quantity]),
    [
      ["i1", 3],
      ["ny", 2],
    ],
  );
});

// ------------------------------------------- kø + gjeninnlasting i samspill

// Simulerer handlelistesiden: køen skriver, en feil utløser en treg
// gjeninnlasting, og brukeren kan trykke videre mens svaret er underveis.
function makePage({ failFirst = true } = {}) {
  const db = new Map([["i1", 1]]);
  const page = {
    db,
    seq: 0,
    versions: {},
    local: { id: "i1", quantity: 1 },
    displayed: 1,
    reloads: 0,
    queue: null,
  };

  page.applyLocal = (quantity) => {
    page.seq += 1;
    page.versions.i1 = page.seq;
    page.local = { id: "i1", quantity };
    page.displayed = quantity;
  };

  page.press = (quantity) => {
    page.applyLocal(quantity);
    page.queue.queue("i1", { quantity });
  };

  page.reload = async () => {
    const token = ++page.reloads;
    const startedAt = page.seq;
    await tick(30); // et tregt svar fra databasen
    const serverRows = [...db].map(([id, quantity]) => ({ id, quantity }));
    // Et nyere dytt på «hent på nytt» har allerede tatt over.
    if (token !== page.reloads) return;
    // Som på siden: de lokale radene leses når svaret kommer, ikke da det ble
    // sendt, så et nyere trykk er med i vurderingen.
    const merged = mergeReloadedItems(serverRows, [{ ...page.local }], {
      startedAt,
      versionOf: (id) => page.versions[id] || 0,
      busy: (id) => page.queue.saving(id) || page.queue.pending(id),
    });
    page.local = merged.find((row) => row.id === "i1") || page.local;
    page.displayed = page.local.quantity;
  };

  let failing = failFirst;
  page.queue = createWriteQueue({
    save: async (id, patch) => {
      await tick(5);
      if (failing) {
        failing = false;
        throw new Error("nettverk");
      }
      db.set(id, patch.quantity);
      return { id, ...patch };
    },
    onStatus: (id, status) => {
      if (status === "error") void page.reload();
    },
  });

  return page;
}

test("lagringsfeil: antallet hentes på nytt fra listen", async () => {
  const page = makePage();
  page.press(2);
  await tick(80);
  assert.equal(page.db.get("i1"), 1, "skrivingen feilet, databasen er uendret");
  assert.equal(page.displayed, 1, "feilen rettes opp av gjeninnlastingen");
});

test("nye trykk under en gjeninnlasting blir stående – eldre svar vinner ikke", async () => {
  const page = makePage();
  page.press(2); // feiler, og starter en treg gjeninnlasting
  await tick(15);
  page.press(5); // nytt trykk mens svaret er underveis
  await tick(40);
  assert.equal(page.displayed, 5, "det eldre svaret skal ikke overskrive 5");
  await tick(30);
  assert.equal(page.db.get("i1"), 5, "den nyeste verdien er også lagret");
});

test("rask serie trykk under gjeninnlasting ender på siste antall", async () => {
  const page = makePage();
  page.press(2);
  await tick(15);
  for (const quantity of [3, 4, 6]) {
    page.press(quantity);
    await tick(2);
  }
  await tick(80);
  assert.equal(page.displayed, 6);
  assert.equal(page.db.get("i1"), 6);
});

test("to overlappende gjeninnlastinger: det eldste svaret forkastes", async () => {
  const page = makePage({ failFirst: false });
  page.press(2);
  await tick(20);
  const first = page.reload();
  await tick(5);
  page.db.set("i1", 9); // en annen enhet rakk å endre raden
  const second = page.reload();
  await Promise.all([first, second]);
  await tick(10);
  assert.equal(page.displayed, 9, "bare svaret fra den nyeste hentingen gjelder");
});