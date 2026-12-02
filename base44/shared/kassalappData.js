// Normalize the documented numeric and object-shaped Kassalapp responses.
export function kassalUnitMap(weightUnit) {
  const u = typeof weightUnit === "string" ? weightUnit.trim().toLowerCase() : "";
  if (u === "g") return { qtyUnit: "g", qtyFactor: 1, unitPriceUnit: "kg" };
  if (u === "hg") return { qtyUnit: "g", qtyFactor: 100, unitPriceUnit: "kg" };
  if (u === "kg") return { qtyUnit: "kg", qtyFactor: 1, unitPriceUnit: "kg" };
  if (u === "ml") return { qtyUnit: "ml", qtyFactor: 1, unitPriceUnit: "l" };
  if (u === "cl") return { qtyUnit: "ml", qtyFactor: 10, unitPriceUnit: "l" };
  if (u === "dl") return { qtyUnit: "l", qtyFactor: 0.1, unitPriceUnit: "l" };
  if (u === "l") return { qtyUnit: "l", qtyFactor: 1, unitPriceUnit: "l" };
  if (["piece", "pair", "portion", "dosage"].includes(u)) return { qtyUnit: "stk", qtyFactor: 1, unitPriceUnit: "stk" };
  return { qtyUnit: null, qtyFactor: 1, unitPriceUnit: null };
}
export function positiveNumber(v) {
  if (typeof v !== "number" && typeof v !== "string") return null;
  if (typeof v === "string" && !/^\d+(?:\.\d+)?$/.test(v.trim())) return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}
export function kassalPrice(item) {
  const current = item?.current_price;
  const object = current && typeof current === "object" && !Array.isArray(current);
  const date = object ? current.date : (item?.updated_at || item?.created_at);
  return {
    price: positiveNumber(object ? current.price : current),
    unitPrice: positiveNumber(object ? current.unit_price : item?.current_unit_price),
    date: typeof date === "string" && Number.isFinite(Date.parse(date)) ? date : null,
    confirmedAt: null,
  };
}
export function kassalStore(item) {
  const store = Array.isArray(item?.store) ? (item.store.length === 1 ? item.store[0] : null) : item?.store;
  if (!store || typeof store.name !== "string" || !store.name.trim()) return null;
  return {name:store.name.trim(), code:typeof store.code === "string" && store.code.trim() ? store.code.trim() : null};
}
