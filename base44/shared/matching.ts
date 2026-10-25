const UNIT_FACTOR = {
  kg: 1,
  g: 0.001,
  l: 1,
  ml: 0.001,
  cl: 0.01,
  stk: 1,
  st: 1,
};

export function unitFamily(unit) {
  const u = (unit || "").toLowerCase();
  if (u === "kg" || u === "g") return "weight";
  if (u === "l" || u === "ml" || u === "cl") return "volume";
  if (u === "stk" || u === "st") return "piece";
  return null;
}

export function computeUnitPrice(price, quantity, unit) {
  const q = Number(quantity);
  const f = UNIT_FACTOR[(unit || "").toLowerCase()];
  if (!q || q <= 0 || !f || !price || price <= 0) return null;
  return Math.round((price / (q * f)) * 100) / 100;
}

export function nameTokens(name) {
  return (name || "")
    .toLowerCase()
    .replace(/[^a-zæøå0-9]+/g, " ")
    .split(" ")
    .filter((t) => t.length > 2);
}

export function nameSimilarity(a, b) {
  const ta = new Set(nameTokens(a));
  const tb = new Set(nameTokens(b));
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter += 1;
  return inter / (ta.size + tb.size - inter);
}

export async function ensureMatch(
  base44,
  noProductId,
  seProductId,
  method,
  confidence,
  note,
) {
  if (!noProductId || !seProductId || noProductId === seProductId) return null;
  const existing = await base44.entities.ProductMatches.filter(
    { no_product_id: noProductId, se_product_id: seProductId },
    { limit: 1 },
  );
  if (existing.items && existing.items[0]) return null;
  return await base44.entities.ProductMatches.create({
    no_product_id: noProductId,
    se_product_id: seProductId,
    status: "pending",
    match_method: method,
    confidence: confidence ?? null,
    notes: note || null,
  });
}
