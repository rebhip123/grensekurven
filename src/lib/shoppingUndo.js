// Recreate a removed row using only the writable shopping fields. Never reuse
// server identity/ownership or infer a price, product or quantity.
const fields = [
  "list_id",
  "product_id",
  "quantity",
  "checked",
  "desired_quantity",
  "desired_unit",
  "personal_no_price",
  "personal_no_price_recorded_at",
  "personal_se_price",
  "personal_se_price_recorded_at",
  "personal_se_price_includes_pant",
  "custom_name",
];

export function removedItemSnapshot(row, listId) {
  if (!row?.id || !listId || row.list_id !== listId || !row.product_id ||
      !Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > 99) {
    throw Error("Ugyldig handlelisterad");
  }
  return Object.fromEntries(fields.filter(k => Object.hasOwn(row,k) && row[k] !== undefined).map(k => [k,row[k]]));
}

export async function restoreRemovedItem(entities, snapshot, listId) {
  if (!snapshot || snapshot.list_id !== listId) throw Error("Listen er endret");
  // No automatic retry: an interrupted create response may already have saved.
  return entities.ShoppingListItems.create(removedItemSnapshot({...snapshot,id:"restore"},listId));
}
