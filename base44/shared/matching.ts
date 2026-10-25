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

// Flerpakningsantall i navnet: "20-p", "6-pack", "Mini 6-pack", "10p".
export function multipackCount(name) {
  const m = (name || "").match(/\b(\d{1,2})\s*-?\s*(?:p|pk|pack|pakk)\b/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return n > 1 && n <= 48 ? n : null;
}

// Primat angir inkonsistent innhold for flerpakninger: per-enhet-innhold for
// "Läsk Cola 20-p" (330 ml per boks) men totalinnhold for "6-pack" (1980 ml).
// Navnets antall avgjør tolkningen:
//  – Delbart totalinnhold (1980 ml / 6) beholdes som totalt innhold.
//  – Drikkeflerpakning med plausibel enhetsstørrelse (100–1500 ml) regnes om
//    til totalt innhold (20 × 330 ml = 6,6 l).
//  – Ellers er totalinnholdet usikkert: ingen enhetspris, aldri med i
//    bekreftede besparelser.
export function resolvePrimatPackage(name, amount, unit, packageLabel) {
  const count = multipackCount(name);
  const qty = Number(amount);
  if (!count || !qty || qty <= 0 || !unitFamily(unit)) {
    return {
      quantity: qty > 0 ? qty : null,
      unit: unit || null,
      pack_count: null,
      package_label: packageLabel || null,
      package_uncertain: false,
    };
  }
  if (Number.isInteger(qty / count)) {
    return {
      quantity: qty,
      unit,
      pack_count: count,
      package_label: packageLabel || `${qty} ${unit}`,
      package_uncertain: false,
    };
  }
  const isVolume = ["l", "ml", "cl"].includes(unit.toLowerCase());
  const factor = { l: 1000, ml: 1, cl: 0.01, g: 1, kg: 1000 }[
    unit.toLowerCase()
  ];
  const perUnitBase = qty * factor;
  const plausible = isVolume && perUnitBase >= 100 && perUnitBase <= 1500;
  if (plausible && qty * count <= 20000) {
    return {
      quantity: qty * count,
      unit,
      pack_count: count,
      package_label: `${count} × ${packageLabel || `${qty} ${unit}`}`,
      package_uncertain: false,
    };
  }
  return {
    quantity: null,
    unit: null,
    pack_count: null,
    package_label: null,
    package_uncertain: true,
  };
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