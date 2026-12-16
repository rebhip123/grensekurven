import { softDrinkPack, isSoftDrinkVariant } from "./softDrinkPacks.js";
import { freshnessStatus, packageCost, rateStatus, convertSekToNok } from "./pricing.js";

// Reviewed packs only. Total quantity is already for the whole package.
const packs = [
  ["Original", "Boks", 330, 1, "5000112637380"],
  ["Original", "Boks", 330, 4, "5000112664331"],
  ["Original", "Boks", 330, 6, "5449000259110", "5000112697674"],
  ["Original", "Boks", 330, 10, "5449000273536"],
  ["Original", "Boks", 330, 20, "5000112697667"],
  ["Original", "Flaske", 500, 1, "5000112636833", "73513513", "0000073513513"],
  ["Original", "Flaske", 1500, 1, "5000112636864", "5000112689808"],
  ["Original", "Flaske", 1500, 4, "7090000248093", "5000112690552"],
  ["Zero", "Boks", 330, 1, "5000112637397", "5000112696677", "5000112637939"],
  ["Zero", "Boks", 330, 4, "5000112664379"],
  ["Zero", "Boks", 330, 10, "5449000273543"],
  ["Zero", "Flaske", 500, 1, "5000112636840"],
  ["Zero", "Boks", 500, 1, "5000112691719"],
  ["Zero", "Flaske", 1500, 1, "5000112636871", "5000112689792"],
  ["Zero", "Flaske", 1500, 4, "7090000248123"],
];
const byCode = new Map();
for (const [variant, kind, ml, count, ...codes] of packs) {
  for (const code of codes) byCode.set(code, { variant, kind, ml, count });
}
// Pepsi Max records reviewed in the 4 and 7 December comparison exports.
// Unknown container types remain unspecified; volume is never guessed from name.
const pepsiCodes = new Map([
  ["7044618874687", { ml: 1500, count: 4, kind: "Flaske" }],
  ["7044614876173", { ml: 330, count: 10, kind: "Uspesifisert" }],
  ["7044610876290", { ml: 330, count: 1, kind: "Uspesifisert" }],
  ["7044610874661", { ml: 500, count: 1, kind: "Uspesifisert" }],
  ["7044610874685", { ml: 1500, count: 1, kind: "Uspesifisert" }],
]);
const pepsiIds = new Map([
  ["6b1301cd2a5d16d0b3f89c34", { ml: 1500, count: 4, kind: "Uspesifisert", country: "NO" }],
  ["6b0d03b5ffa5c9afdef1e6c2", { ml: 1500, count: 8, kind: "Uspesifisert", country: "SE" }],
]);
export function drinkTitle(variant) {
  return ["Original", "Zero"].includes(variant) ? "Coca-Cola " + variant : variant;
}
function pepsiPack(p) {
  const name = String(p.name || "").trim().replace(/\s+/g, " ");
  // Exact variant, not Lemon/Lime/Caffeine Free or any mixed promotion.
  // Only the exact reviewed Oda pack may include the known size in the name.
  if (!/^pepsi max$/i.test(name) &&
      !(p.id === "6b1301cd2a5d16d0b3f89c34" && /^pepsi max 4 x 1[,.]5\s*l$/i.test(name))) return null;
  if (p.brand && !/^pepsi(?: max)?$/i.test(p.brand.trim())) return null;
  if (p.is_variant_group || p.sold_by_weight || p.is_sample ||
      /lemon|lime|mango|cherry|raspberry|koffein\s*fri|caffeine\s*free|koffeinfri/i.test(String(p.variant_description || ""))) return null;
  const barcode = String(p.barcode || "");
  const known = barcode ? pepsiCodes.get(barcode) : pepsiIds.get(p.id);
  if (!known || (known.country && known.country !== p.country)) return null;
  return { ...known, variant: "Pepsi Max" };
}
// Reviewed Red Bull sale units. See docs/drink-pack-review-2026-12-08.md.
const redBullCodes = new Map([
  ["9002490240356", { ml: 250, count: 1 }],
  ["90433917", { ml: 250, count: 1 }],
  ["9002490241384", { ml: 250, count: 4 }],
  ["9002490241148", { ml: 250, count: 4 }],
  ["9002490215705", { ml: 250, count: 24 }],
]);
// Exact reviewed retailer sale units, not a keyword match or an inferred barcode.
// The source pages identify single 50 cl cans and a four-can Ultra White pack.
const monsterUltraRows = new Map([
  [
    "6b17077191d9941196faf018",
    [
      "SE",
      2,
      4,
      "Energidryck Ultra Zero 4x500ml, 2000 ml – Mathem",
      "mathem",
      "11143",
      "https://www.mathem.se/se/products/11143-monster-energy-energidryck-ultra-zero-4x500ml/",
      ""
    ]
  ],
  [
    "6b17077191d9941196faf016",
    [
      "SE",
      0.5,
      1,
      "Energidryck Ultra Zero, 500 ml – Mathem",
      "mathem",
      "5176",
      "https://www.mathem.se/se/products/5176-monster-energy-energidryck-ultra-zero/",
      ""
    ]
  ],
  [
    "6b1336e0cbf9dd2f7dad6885",
    [
      "NO",
      2,
      4,
      "",
      "oda",
      "",
      "https://oda.com/no/products/66987-monster-ultra-white-4x05l/",
      ""
    ]
  ],
  [
    "6b1336dff161886384397076",
    [
      "NO",
      0.5,
      1,
      "",
      "oda",
      "",
      "https://oda.com/no/products/28421-monster-monster-ultra-white/",
      ""
    ]
  ]
]);
export const monsterUltraFilter={id:{$in:[...monsterUltraRows.keys()]}};
function monsterUltraPack(p){
 const r=monsterUltraRows.get(p.id);
 if(!r || p.is_variant_group || p.sold_by_weight || p.name!=="Monster Ultra White" || p.brand!=="Monster" || p.country!==r[0] || p.unit!=="l" || Number(p.quantity)!==r[1] || Number(p.pack_count)!==r[2] || String(p.variant_description??"")!==r[3] || p.source!==r[4] || String(p.source_product_id??"")!==r[5] || p.source_url!==r[6] || String(p.barcode??"")!==r[7])return null;
 return {variant:"Monster Ultra White",kind:"Boks",ml:500,count:r[2]};
}
export function isSupportedDrinkVariant(variant) {
  return ["Original", "Zero", "Pepsi Max", "Red Bull Original", "Monster Ultra White"].includes(variant) || isSoftDrinkVariant(variant);
}
function redBullPack(p) {
  if (p.is_variant_group || p.sold_by_weight || p.is_sample) return null;
  const pack = redBullCodes.get(String(p.barcode || "").replace(/^0+/, ""));
  if (!pack) return null;
  if (p.brand && !/^red\s*bull$/i.test(p.brand.trim())) return null;
  if (!/red\s*bull/i.test([p.name, p.brand].join(" "))) return null;
  if (/zero|sugar\s*free|sukkerfri|sockerfri|edition|socker\s*fri|utan socker|uten sukker|\bsf\b|\bu\/sukker\b/i.test([p.name, p.variant_description].join(" "))) return null;
  return { ...pack, kind: "Boks", variant: "Red Bull Original" };
}
const tray = "6b163deedafcbdf2cbc2162a";
const odaTen = "6b1301d9b52c2dee241cdab8";
export const colaFilter = {
  $or: [{ barcode: { $in: [...byCode.keys()] } }, { id: { $in: [tray, odaTen] } }],
};

export const pepsiFilter = {
  $or: [{ barcode: { $in: [...pepsiCodes.keys()] } }, { id: { $in: [...pepsiIds.keys()] } }],
};

export const redBullFilter = {
  barcode: { $in: [...new Set([...redBullCodes.keys()].flatMap(code =>
    [code, code.padStart(13, "0"), code.padStart(14, "0")]))] },
};

export function colaPack(p) {
  if (!p || p.is_demo || p.is_sample || p.package_uncertain) return null;
  const pack = p.id === tray && p.is_variant_group
    ? { variant: "Original / Zero", kind: "Boks", ml: 330, count: 24, shared: true }
    : p.id === odaTen && !p.barcode ? byCode.get("5449000273536")
    : byCode.get(String(p.barcode)) || pepsiPack(p) || redBullPack(p) || monsterUltraPack(p) || softDrinkPack(p);
  if (!pack || (p.is_variant_group && !pack.shared)) return null;
  const total = Math.round(p.quantity * ({ l: 1000, ml: 1 }[p.unit] || 0));
  if (total !== pack.count * pack.ml) return null;
  if (p.pack_count != null && p.pack_count !== "" && Number(p.pack_count) !== pack.count &&
      !(p.id === odaTen && Number(p.pack_count) === 1)) return null;
  return { ...pack, total };
}

// Only rank a shared tray when the actual ad names both variants and
// documents the reviewed pack and purchase limit. The source has a Cola-Cola typo.
function confirmedTray(obs) {
  if (obs.source !== "store_offers" || obs.store_name !== "Nordby Supermarket" ||
      obs.price_type !== "offer" || obs.price_basis !== "package" ||
      Number(obs.min_packages) !== 1 || Number(obs.max_packages) !== 5) return false;
  try {
    const ad = typeof obs.raw === "string" ? JSON.parse(obs.raw) : obs.raw;
    return ad?.valid_until === obs.valid_until &&
      /^Coca-Cola *\/ *Co[cl]a-Cola Zero Sugar$/i.test(ad.name) &&
      /^24 *x *0,33 liter, Retro$/i.test(ad.description);
  } catch {
    return false;
  }
}

export function rankedColaRows(rows) {
  return rows.filter(row => !row.shared || row.confirmedTray);
}

export function bestPerLitre(rows) {
  return rankedColaRows(rows).reduce((best, row) =>
    !best || row.perLitre < best.perLitre ? row : best, null);
}

// Each option buys one pack size at a single store. No mixing across offers.
export function colaOptions(products, prices, rate, variant, kind, target, now = Date.now()) {
  if (!Number.isSafeInteger(target) || target <= 0) return [];
  const index = new Map(products.map(p => [p.id, p]));
  const best = new Map();
  const validRate = rateStatus(rate, now).key === "valid";
  for (const obs of prices) {
    const product = index.get(obs.product_id);
    const pack = colaPack(product);
    if (!pack || (pack.shared ? !["Original", "Zero"].includes(variant) : pack.variant !== variant)) continue;
    if (kind !== "Alle" && kind !== pack.kind) continue;
    const country = product.country;
    if (!["NO", "SE"].includes(country) || country !== obs.store_country ||
        obs.currency !== (country === "SE" ? "SEK" : "NOK") ||
        (country === "SE" && !validRate)) continue;
    if (!obs.is_current || obs.is_demo || obs.is_sample || freshnessStatus(obs, now).key !== "fresh" ||
        (!["Original", "Zero"].includes(variant) && obs.conditions) ||
        !["regular", "offer", "multiprice"].includes(obs.price_type) ||
        !["package", "bundle"].includes(obs.price_basis) || obs.membership_required ||
        (obs.price_type !== "regular" && !obs.valid_until)) continue;
    const group = Number(obs.min_packages ?? 1);
    if (!Number.isSafeInteger(group) || group < 1 ||
        ((obs.price_type === "multiprice" || obs.price_basis === "bundle") && group < 2)) continue;
    const qty = Math.ceil(target / (pack.total * group)) * group;
    const cost = packageCost(obs, qty);
    if (!(cost > 0)) continue;
    const nok = country === "SE" ? convertSekToNok(cost, rate, now) : cost;
    if (!Number.isFinite(nok) || nok <= 0) continue;
    const volume = qty * pack.total / 1000;
    const key = [country, pack.kind, pack.count, pack.ml, group, !!pack.shared].join("-");
    const row = { ...pack, product, confirmedTray: !!pack.shared && confirmedTray(obs), country, key, obs, qty, group, volume, nok, perLitre: nok / volume };
    if (!best.has(key) || best.get(key).nok > nok) best.set(key, row);
  }
  return [...best.values()].sort((a, b) => a.nok - b.nok || a.perLitre - b.perLitre);
}

// Compare the cheapest whole-pack carts separately from equal-volume value.
export function colaDifference(rows, target) {
  const local = country => rankedColaRows(rows).filter(r => r.country === country);
  const no = local("NO");
  const se = local("SE");
  if (!no.length || !se.length) return null;
  const lowest = list => Math.min(...list.map(row => row.perLitre));
  return {
    basket: no[0].nok - se[0].nok,
    sameVolume: (lowest(no) - lowest(se)) * target / 1000,
  };
}

export function colaLabel(pack) {
  const size = pack.ml >= 1000 ? String(pack.ml / 1000).replace(".", ",") + " l" : pack.ml / 10 + " cl";
  return pack.count > 1 ? pack.count + " × " + size : size;
}

// Group the visible results only. Each row keeps its own navigation ID.
export function colaGroups(rows) {
  const groups = [];
  const variants = new Map();
  for (const row of rows) {
    const pack = colaPack(row.product);
    const variant = pack && !pack.shared && !row.demo ? pack.variant : null;
    if (variant && variants.has(variant)) {
      variants.get(variant).items.push(row);
    } else {
      const group = { variant, items: [row] };
      groups.push(group);
      if (variant) variants.set(variant, group);
    }
  }
  return groups;
}
