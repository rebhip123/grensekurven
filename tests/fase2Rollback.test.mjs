import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guestEntities, GUEST_KEY, GUEST_LIST, GUEST_USER } from "../src/lib/guestList.js";
import { removedItemSnapshot, restoreRemovedItem } from "../src/lib/shoppingUndo.js";
import { addProductToList } from "../src/lib/listSave.js";

const own = {
  personal_se_price: 29.95,
  personal_se_price_recorded_at: "2026-12-21T11:20:00Z",
  personal_se_price_includes_pant: false,
};
const no = { personal_no_price: 42, personal_no_price_recorded_at: "2026-12-20T11:20:00Z" };
const row = { id: "one", list_id: GUEST_LIST, product_id: "p1", quantity: 2, checked: false, ...no, ...own };
const memory = (initial) => {
  const m = new Map([[GUEST_KEY, JSON.stringify(initial)]]);
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};
const keepPrice = (value) => {
  for (const [key, expected] of Object.entries({...own, ...no})) assert.equal(value[key], expected, key);
};

test("rollback: updating a guest checkbox does not rewrite away new price fields", async () => {
  const storage = memory([row, { ...row, id: "two", product_id: "p2" }]);
  const e = guestEntities({}, storage, () => "three");
  await e.ShoppingListItems.update("two", { checked: true });
  await addProductToList(e, {userId: GUEST_USER, productId: "p1", packages: 2});
  await e.ShoppingListItems.create({ product_id: "p3", quantity: 1 });
  const reopened = guestEntities({}, storage);
  const result = (await reopened.ShoppingListItems.filter({ list_id: GUEST_LIST })).items;
  assert.equal(result.length, 3);
  assert.equal(result[0].quantity, 4);
  assert.equal(result[1].checked, true);
  keepPrice(result[0]); keepPrice(result[1]);
});

test("rollback: guest delete and undo retain own price, date, pant flag and quantity", async () => {
  const storage = memory([row]);
  const e = guestEntities({}, storage, () => "restored");
  const snapshot = removedItemSnapshot(row, GUEST_LIST);
  await e.ShoppingListItems.delete(row.id);
  const restored = await restoreRemovedItem(e, snapshot, GUEST_LIST);
  assert.deepEqual(restored, { ...row, id: "restored" });
  assert.deepEqual(JSON.parse(storage.getItem(GUEST_KEY)), [restored]);
});

test("rollback: account delete+undo preserves fields but excludes server metadata", async () => {
  const source = { ...row, list_id: "account-list", created_by_id: "old-owner", created_date: "old", updated_date: "old" };
  const snapshot = removedItemSnapshot(source, "account-list");
  let calls = 0;
  const restored = await restoreRemovedItem({ ShoppingListItems: { create: async (fields) => {
    calls++;
    assert.deepEqual(fields, snapshot);
    for (const key of ["id", "created_by_id", "created_date", "updated_date"]) assert.equal(Object.hasOwn(fields, key), false);
    return { ...fields, id: "new", created_by_id: "current-owner" };
  } } }, snapshot, "account-list");
  assert.equal(calls, 1);
  assert.equal(restored.quantity, 2);
  keepPrice(restored);
});

test("rollback: cleared Swedish fields remain cleared rather than reintroduced", async () => {
  const cleared = { ...row, personal_se_price: null, personal_se_price_recorded_at: null, personal_se_price_includes_pant: null };
  const storage = memory([cleared]);
  const e = guestEntities({}, storage, () => "restored");
  await e.ShoppingListItems.update(cleared.id, { quantity: 3 });
  const saved = JSON.parse(storage.getItem(GUEST_KEY))[0];
  for (const key of Object.keys(own)) assert.equal(saved[key], null);
  const snap = removedItemSnapshot(saved, GUEST_LIST);
  await e.ShoppingListItems.delete(saved.id);
  const result = await restoreRemovedItem(e, snap, GUEST_LIST);
  for (const key of Object.keys(own)) assert.equal(result[key], null);
});

test("rollback: optional fields retain types and the original owner boundary", () => {
  const schema = JSON.parse(readFileSync(new URL("../base44/entities/ShoppingListItems.jsonc", import.meta.url), "utf8"));
  assert.deepEqual(schema.required, ["list_id", "product_id", "quantity"]);
  assert.equal(schema.properties.personal_se_price.type, "number");
  assert.equal(schema.properties.personal_se_price_recorded_at.type, "string");
  assert.equal(schema.properties.personal_se_price_includes_pant.type, "boolean");
  const ownerOrAdmin = { $or: [{ created_by_id: "{{user.id}}" }, { user_condition: { role: "admin" } }] };
  assert.deepEqual(schema.rls, { read: ownerOrAdmin, create: { created_by_id: "{{user.id}}" }, update: ownerOrAdmin, delete: ownerOrAdmin });
});
