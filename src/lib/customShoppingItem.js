// Private checklist-only items. This reserved identifier is never queried in the catalogue.
export const CUSTOM_PRODUCT_ID = "custom:manual";
export function isCustomShoppingItem(item) {
  return item?.product_id === CUSTOM_PRODUCT_ID;
}
export function normalizeCustomName(value) {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/gu, " ");
  return name && name.length <= 80 && !/[\u0000-\u001f\u007f]/u.test(name) ? name : null;
}
export async function addCustomShoppingItem(entities, listId, value) {
  const name = normalizeCustomName(value);
  if (!name || !listId) throw Error("Oppgi et varenavn på 1–80 tegn");
  return entities.ShoppingListItems.create({
    list_id: listId, product_id: CUSTOM_PRODUCT_ID, custom_name: name,
    quantity: 1, checked: false,
  });
}
