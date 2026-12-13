import { computeUnitPrice, unitFamily, nameSimilarity } from "./matching.ts";
import { fetchAndStoreRate } from "./exchange.ts";
import { resolveCapsuleAmount } from "./capsulePackage.ts";
import { validateMenyUrls } from "./targetedMeny.ts";
import { approvedMenyTargets } from "./approvedMenyTargets.js";
import { ordinaryMenyObservation, verifiedReplacement } from "./menyObservationSafety.js";

// Norsk prisinnhenting fra MENYs offentlige nettsider (sitemap + produktsider
// med JSON-LD), uten innlogging eller omgåelse av sperrer. Tilgang til en
// nettside avklarer ikke vilkårene for gjenbruk. Prisene merkes som nettpriser.

const MENY_SITEMAP_BASE = "https://meny.no/sitemap/product-category/";
const MENY_SITEMAP_COUNT = 21;
const MENY_UA = "Mozilla/5.0 (compatible; Grensekurven/1.0; Base44)";

const UNIT_FACTOR = { kg: 1, g: 0.001, l: 1, ml: 0.001, stk: 1, st: 1 };

// Målutvalget for norsk side. Hver gruppe har sin egen andel av kvoten, slik at
// overlappende søkeord ikke fyller hele kjøringen med samme varegruppe.
// Rekkefølgen er prioritet: baby/MME matches før basisvarer, slik at
// "babygrøt" ikke blir en basisvare.
// share = andel av produkthentingene per kjøring.
export const MENY_GROUPS = [
  {
    id: "baby_mme",
    label: "Baby og morsmelkerstatning",
    share: 0.15,
    keywords: [
      "morsmelkerstatning",
      "mme",
      "spedbarn",
      "smabarn",
      "babymat",
      "barnemat",
      "babygrot",
      "babygraut",
      "velling",
      "barnegrøt",
      "bleier",
      "hipp",
      "nestle",
    ],
  },
  {
    id: "ost_meieri",
    label: "Ost og meieri",
    share: 0.25,
    keywords: [
      "jarlsberg",
      "norvegia",
      "gulost",
      "brunost",
      "hvitost",
      "brie",
      "camembert",
      "mozzarella",
      "parmesan",
      "fløte",
      "flote",
      "rømme",
      "romme",
      "smør",
      "smor",
      "bremykt",
      "yoghurt",
      "skyr",
      "kesam",
      "cottage",
      "melk",
      "ost",
    ],
  },
  {
    id: "kjott_bacon",
    label: "Kjøtt og bacon",
    share: 0.25,
    keywords: [
      "kjottdeig",
      "karbonadedeig",
      "bacon",
      "kyllingfil",
      "kyllinglar",
      "kjottboller",
      "polse",
      "skinke",
      "kotelett",
      "ribbe",
      "hoyrygg",
      "indrefilet",
      "storf",
      "svin",
      "kalkun",
      "salami",
      "spekemat",
      "serranoskinke",
    ],
  },
  {
    id: "basisvarer",
    label: "Basisvarer",
    share: 0.25,
    keywords: [
      "hvetemel",
      "sammalt",
      "sukker",
      "salt",
      "havregryn",
      "ris",
      "spaghetti",
      "pasta",
      "makrell",
      "tomater",
      "olje",
      "egg",
      "gulrot",
      "potet",
      "banan",
      "epler",
      "brod",
      "knekkebrod",
      "kaffe",
      "kaffekapsler",
      "torkgjær",
      "mel",
    ],
  },
  {
    id: "drikke_godt",
    label: "Drikke og godsaker",
    share: 0.1,
    keywords: [
      "coca",
      "pepsi",
      "farris",
      "saft",
      "chips",
      "potetgull",
      "sjokolade",
      "smagodt",
      "brus",
    ],
  },
];

// Vindu per gruppe: hvor mange kandidater vi vurderer når eldste kontroll
// skal prioriteres. Vinduet roteres mellom kjøringer, så hele sitemapen
// kommer gjennom over tid uten at vi leser tusenvis av rader per kjøring.
const GROUP_WINDOW = 120;

// Ferskhetsvinduet som besparelser bygger på: en pris som ikke er kontrollert
// innenfor dette antallet dager er ikke "nylig kontrollert".
export const FRESHNESS_DAYS = 7;
// Eksisterende varer skal kontrolleres på nytt godt innenfor vinduet. En vare
// som aldri er kontrollert rangeres derfor som om den var REFRESH_AT_DAYS
// gammel: gamle nok eksisterende varer går foran nye kandidater, men nylig
// kontrollerte varer slipper ikke til igjen med en gang.
const REFRESH_AT_DAYS = 3;

function hashString(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function slugTokens(url) {
  return normSlug(String(url || ""))
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function keywordMatches(tokens, keyword) {
  const k = normSlug(keyword);
  return tokens.some(
    (t) => t === k || (k.length >= 4 && (t.startsWith(k) || t.endsWith(k))),
  );
}

// Fast produktnøkkel ut fra MENY-URLen (URLen slutter med GTIN).
export function menyProductKey(url) {
  const m = String(url || "").match(/-(\d{8,14})$/);
  return m
    ? `meny:gtin:${m[1]}`
    : `meny:url:${String(url || "").split("/").pop()}`;
}

// Hvilken gruppe en MENY-URL hører til, og hvilket søkeord som traff.
export function assignMenyGroup(url) {
  const tokens = slugTokens(url);
  for (const group of MENY_GROUPS) {
    const hit = group.keywords.find((k) => keywordMatches(tokens, k));
    if (hit) return { group: group.id, keyword: normSlug(hit) };
  }
  return null;
}

// Bygger kandidatlisten per gruppe. Rekkefølgen innenfor hver gruppe roteres
// med kjøringsnummeret, slik at vinduet ikke alltid er de samme varene.
// Vinduet begrenser bare oppdagelsen av NYE varer. Varer vi allerede har priser
// på (existingKeys) tas alltid med, slik at vinduet aldri skjuler en gammel pris
// som trenger ny kontroll.
export function buildGroupCandidates(
  urls,
  { window = GROUP_WINDOW, runIndex = 0, existingKeys = null } = {},
) {
  const perGroup = new Map();
  for (const url of urls) {
    const hit = assignMenyGroup(url);
    if (!hit) continue;
    const key = menyProductKey(url);
    const list = perGroup.get(hit.group) || [];
    list.push({
      url,
      key,
      group: hit.group,
      keyword: hit.keyword,
      order: (hashString(url) + runIndex * 2654435761) >>> 0,
    });
    perGroup.set(hit.group, list);
  }
  const out = [];
  for (const list of perGroup.values()) {
    const seen = new Set();
    const unique = list.filter((c) => (seen.has(c.key) ? false : seen.add(c.key)));
    unique.sort((a, b) => a.order - b.order);
    if (!existingKeys || existingKeys.size === 0) {
      out.push(...unique.slice(0, window));
      continue;
    }
    const known = unique.filter((c) => existingKeys.has(c.key));
    const fresh = unique.filter((c) => !existingKeys.has(c.key)).slice(0, window);
    out.push(...known, ...fresh);
  }
  return out;
}

// Fordeler kvoten etter gruppeandel. Summen er alltid nøyaktig maxProducts
// (eller antall grupper, om budsjettet er mindre), og beregningen avsluttes
// også når max_products er mindre enn antall aktive grupper. Den forrige
// utgaven ga hver gruppe minst 1 plass og kunne derfor aldri bli ferdig når
// budsjettet var mindre enn antall grupper.
function allocateQuotas(maxProducts, groupIds) {
  const active = MENY_GROUPS.filter(
    (g) => groupIds.has(g.id) && Number(g.share) > 0,
  );
  const quotas = new Map();
  const budget = Math.min(Math.floor(maxProducts) || 0, active.length);
  if (budget <= 0) return quotas;
  // Ved lite budsjett velges de gruppene med størst andel først.
  const ordered = [...active].sort((a, b) => b.share - a.share);
  const targets = new Map();
  for (let i = 0; i < budget; i += 1) targets.set(ordered[i].id, 1);
  // Resten av budsjettet går til den gruppen som er minst dekket i forhold
  // til sin andel. Hver runde deler ut én plass, så løkken avsluttes alltid.
  for (let left = Math.floor(maxProducts) - budget; left > 0; left -= 1) {
    let best = null;
    for (const g of ordered) {
      const have = targets.get(g.id) || 0;
      const score = g.share / (have + 1);
      if (!best || score > best.score) best = { g, score };
    }
    if (!best) break;
    targets.set(best.g.id, (targets.get(best.g.id) || 0) + 1);
  }
  for (const g of MENY_GROUPS)
    if (targets.has(g.id)) quotas.set(g.id, targets.get(g.id));
  return quotas;
}

// Hvor forfalt en vare er: dager siden siste dokumenterte kontroll. Varer som
// aldri er kontrollert rangeres på REFRESH_AT_DAYS, slik at eksisterende varer
// blir kontrollert på nytt innenfor ferskhetsvinduet selv når det finnes mange
// nye kandidater.
export function dueScore(lastChecked, now = Date.now()) {
  if (!lastChecked) return REFRESH_AT_DAYS;
  const ts = Date.parse(lastChecked);
  if (!Number.isFinite(ts)) return REFRESH_AT_DAYS;
  return Math.max(0, (now - ts) / 86400000);
}

// Varig fortsettelsespunkt for rotasjonen. Tidligere ble kjøringsnummeret
// utledet av antall synklogger begrenset til 200, så rotasjonen stoppet når
// loggen var full. Punktet lagres i SyncCheckpoints og fortsetter uavhengig av
// hvor mange logger som finnes; logger brukes bare som engangsmigrering.
export function resolveRunCursor(checkpoint, logCount) {
  if (checkpoint !== null && checkpoint !== undefined && checkpoint !== "") {
    const cursor = Number(checkpoint);
    if (Number.isFinite(cursor) && cursor >= 0) return Math.floor(cursor);
  }
  const logs = Number(logCount);
  return Number.isFinite(logs) && logs > 0 ? Math.floor(logs) : 0;
}

// Balansert utvalg: hver gruppe får sin kvote, og innenfor kvoten går den mest
// forfalte kontrollen først (se dueScore). Et søkeord fyller aldri mer enn
// halve kvoten i sin gruppe.
export function selectBalancedCandidates(
  candidates,
  { maxProducts = 30, checkedAt = new Map(), now = Date.now() } = {},
) {
  const byGroup = new Map();
  for (const c of candidates) {
    const list = byGroup.get(c.group) || [];
    list.push(c);
    byGroup.set(c.group, list);
  }
  for (const list of byGroup.values()) {
    list.sort((a, b) => {
      const da = dueScore(checkedAt.get(a.key), now);
      const db = dueScore(checkedAt.get(b.key), now);
      if (db !== da) return db - da;
      // Søkeordene fra den daglige jobben prioriteres ved likt behov.
      if (!!b.matched !== !!a.matched) return a.matched ? -1 : 1;
      return a.order - b.order;
    });
  }
  const quotas = allocateQuotas(maxProducts, new Set(byGroup.keys()));
  const picked = [];
  const usedKeyword = new Map();
  const takenKeys = new Set();
  for (const [groupId, quota] of quotas) {
    const list = byGroup.get(groupId) || [];
    const cap = Math.max(1, Math.ceil(quota / 2));
    let taken = 0;
    for (const c of list) {
      if (taken >= quota || picked.length >= maxProducts) break;
      if (takenKeys.has(c.key)) continue;
      const key = `${groupId}|${c.keyword}`;
      if ((usedKeyword.get(key) || 0) >= cap) continue;
      usedKeyword.set(key, (usedKeyword.get(key) || 0) + 1);
      takenKeys.add(c.key);
      picked.push(c);
      taken += 1;
    }
  }
  // Fyll resten round-robin dersom en gruppe ikke hadde nok kandidater.
  if (picked.length < maxProducts) {
    const lists = [...byGroup.entries()].map(([id, list]) => ({
      id,
      list: list.filter((c) => !takenKeys.has(c.key)),
      index: 0,
    }));
    let progress = true;
    while (picked.length < maxProducts && progress) {
      progress = false;
      for (const entry of lists) {
        if (picked.length >= maxProducts) break;
        const c = entry.list[entry.index];
        if (!c) continue;
        entry.index += 1;
        progress = true;
        if (takenKeys.has(c.key)) continue;
        takenKeys.add(c.key);
        picked.push(c);
      }
    }
  }
  return picked;
}

function parseNumber(v) {
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/\s/g, "").replace(",", "."));
    return isFinite(n) ? n : null;
  }
  return null;
}

function normSlug(s) {
  return (s || "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/å/g, "a");
}

async function chunkedFilter(base44, entity, field, values, size = 50) {
  const chunks = [];
  for (let i = 0; i < values.length; i += size) {
    let cursor;
    for (let pageNumber = 0; pageNumber < 20; pageNumber += 1) {
      const page = await base44.entities[entity].filter(
        {
          [field]: { $in: values.slice(i, i + size) },
          ...(entity === "PriceObservations" ? { is_current: true } : {}),
        },
        { limit: 250, cursor },
      );
      chunks.push(...(page.items || []));
      cursor = page.next_cursor;
      if (!cursor) break;
    }
    if (cursor)
      throw new Error(
        "Ufullstendig prisoppslag; importen avbrytes før nye observasjoner skrives",
      );
  }
  return chunks;
}

// Hent alle produkt-URLs fra MENYs sitemap og filtrer på søkeord i slug
async function fetchMenyUrls(keywords) {
  const pages = [];
  for (let i = 1; i <= MENY_SITEMAP_COUNT; i++) pages.push(i);
  const results = await Promise.allSettled(
    pages.map((i) =>
      fetch(MENY_SITEMAP_BASE + i + ".xml", {
        headers: { "User-Agent": MENY_UA },
        signal: AbortSignal.timeout(15000),
      }).then((r) => (r.ok ? r.text() : "")),
    ),
  );
  const urls = new Set();
  for (const res of results) {
    if (res.status !== "fulfilled" || !res.value) continue;
    for (const m of res.value.matchAll(
      /<loc>(https:\/\/meny\.no\/varer\/[^<]*?-\d{8,14})<\/loc>/g,
    )) {
      urls.add(m[1]);
    }
  }
  const all = [...urls];
  if (!keywords || !keywords.length) return all;
  const kw = keywords.map(normSlug);
  return all.filter((u) => {
    const slug = normSlug(u);
    return kw.some((k) => slug.includes(k));
  });
}

// Tolk pakningsstørrelse fra navn/tittel og skill enkeltpakning fra flerpakning:
// "500 g" = 1 × 500 g; "0,33l x4 boks" = 4 × 330 ml; "6x1,5l" = 6 × 1,5 l;
// "4-pakk 0,5l" = 4 × 500 ml. quantity er alltid totalt innhold i pakken.
// Kan størrelsen ikke tolkes entydig settes package_uncertain – slike varer
// skal aldri inngå i bekreftede besparelser.
export function parsePackage(name, title, extra = {}) {
  const hay = `${name || ""} ${title || ""}`;
  const label = (qty, unitRaw) => `${String(qty).replace(".", ",")} ${unitRaw}`;
  // For bleier, kg describes the child's weight class, not net contents.
  // Recognize only explicit diaper names or a diaper-specific category/URL.
  const diaperContext = [hay, extra.category, extra.url].filter(Boolean).join(" ");
  if (/(?:\b(?:bukse)?bleie(?:r)?\b|\b(?:byx)?blöj(?:a|or)\b|\/bleier\/)/i.test(diaperContext)) {
    const uncertain = { quantity: null, unit: null, pack_count: null, package_label: null, package_uncertain: true };
    // Explicit multipacks, conflicting counts and missing counts require review.
    if (/\b(?:flerpakning|multipack|multi-pack|duopack|dobbeltpakke)\b|\b\d+\s*[- ]?\s*(?:pk|pakk(?:e(?:r)?)?|pack)\b|\d\s*[x×]\s*\d/i.test(hay)) return uncertain;
    const counts = [...hay.matchAll(/(?<![\d.,])(\d{1,3})\s*(?:stk|st|bleier|blöjor)\b/gi)].map(m => Number(m[1]));
    const unique = [...new Set(counts)];
    if (unique.length !== 1 || unique[0] < 1) return uncertain;
    return { quantity: unique[0], unit: "stk", pack_count: 1, package_label: label(unique[0], "stk") };
  }

  const pieceAmount = (size, unit, count, mode = "perUnit") =>
    resolveCapsuleAmount(size, unit, count, hay, extra, mode);
  // sizeFirst = om størrelsen sto før antallet i kilden ("0,33l x4" / "6x1,5l")
  const multiPack = (size, unit, count, sizeFirst, pieceMode = "perUnit") => {
    const piece = pieceAmount(size, unit, count, pieceMode);
    if (piece) return piece;
    return {
      quantity: Number((size * count).toPrecision(12)),
      unit,
      pack_count: count,
      package_label: sizeFirst
        ? `${label(size, unit)} × ${count}`
        : `${count} × ${label(size, unit)}`,
    };
  };
  // Flerpakning, størrelse først: "0,33l x4 boks", "330ml x6"
  let m = hay.match(/(\d+[.,]?\d*)\s*(kg|g|ml|l)\s*[x×]\s*(\d{1,3})\b(?![a-z])/i);
  if (m) {
    const size = parseNumber(m[1]);
    const unit = m[2].toLowerCase();
    const count = parseNumber(m[3]);
    if (size > 0 && count > 0) return multiPack(size, unit, count, true);
  }
  // x og ×, med eller uten mellomrom, har alltid samme betydning.
  m = hay.match(/\b(\d{1,3})\s*[x×]\s*(\d+[.,]?\d*)\s*(kg|g|ml|l)\b(?![a-z])/i);
  if (m) {
    const count = parseNumber(m[1]);
    const size = parseNumber(m[2]);
    const unit = m[3].toLowerCase();
    if (size > 0 && count > 0) return multiPack(size, unit, count, false);
  }
  // Flerpakning med ord: "4pk 0,5l", "6-pk 0,33 l", "4-pakk 0,5l",
  // "6 boks 0,33 l", "6 stk 0,33 l", "6 flaske 1,5l"
  const packWord = hay.match(
    /\b(\d{1,3})\s*[-\s]?(pk|stk|pakk(?:e(?:r)?)?|pack|boks|flaske)\b/i,
  );
  if (packWord) {
    const count = parseNumber(packWord[1]);
    const sm = hay.match(/(\d+[.,]?\d*)\s*(kg|g|ml|l|liter)\b(?![a-z])/i);
    if (count > 0 && sm) {
      const size = parseNumber(sm[1]);
      const unitRaw = sm[2].toLowerCase();
      const unit = unitRaw === "liter" ? "l" : unitRaw;
      if (size > 0) {
        if (count === 1) {
          // "1-pakk" er en enkeltpakning
          return {
            quantity: size,
            unit,
            pack_count: 1,
            package_label: label(size, unit),
          };
        }
        // Kapsler/tabletter: "10 stk 57 g" er tvetydig og krever dokumentert
        // nettomengde, mens "10 × 5,7 g" er mengden per enhet.
        const piece = pieceAmount(size, unit, count, "stkWeight");
        if (piece) return piece;
        // "6 stk 600 g" kan bety 6 stk à totalt 600 g – for vektvarer er
        // dette usikkert og gir aldri automatisk flerpakning.
        if (
          packWord[2].toLowerCase() === "stk" &&
          (unit === "kg" || unit === "g")
        ) {
          return {
            quantity: null,
            unit: null,
            pack_count: null,
            package_label: null,
            package_uncertain: true,
          };
        }
        return {
          quantity: size * count,
          unit,
          pack_count: count,
          package_label: `${count} × ${label(size, unit)}`,
        };
      }
    }
    // Flerpakning uten tolkbar størrelse
    return {
      quantity: null,
      unit: null,
      pack_count: null,
      package_label: null,
      package_uncertain: true,
    };
  }
  // Flertallsord uten antall ("flerpakning", "multipack") er aldri entydig
  if (/\bflerpakning\b|\bmultipack\b/i.test(hay)) {
    return {
      quantity: null,
      unit: null,
      pack_count: null,
      package_label: null,
      package_uncertain: true,
    };
  }
  // Enkeltpakning: "500 g", "1 kg", "0,33l", "1,5 liter"
  m = hay.match(/(\d+[.,]?\d*)\s*(kg|g|ml|l|stk|liter)\b(?![a-z])/i);
  if (m) {
    const qty = parseNumber(m[1]);
    const unitRaw = m[2].toLowerCase();
    const unit = unitRaw === "st" ? "stk" : unitRaw === "liter" ? "l" : unitRaw;
    if (qty != null && qty > 0) {
      return {
        quantity: qty,
        unit,
        pack_count: 1,
        package_label: label(qty, unit),
      };
    }
  }
  // Usikker pakningsstørrelse
  return {
    quantity: null,
    unit: null,
    pack_count: null,
    package_label: null,
    package_uncertain: true,
  };
}

// Pure, offline-testable refresh policy. Do not overwrite existing nonempty
// name, brand, variant, category, barcode or image metadata.
export function planMenyProductRefresh(product, item) {
  const patch = {};
  const fail = (conflict) => ({ patch: {}, conflict });
  if (product.country !== "NO" || product.source !== "meny" || product.is_demo ||
      (product.barcode && String(product.barcode) !== String(item.gtin || "")))
    return fail("produktidentitet avviker");
  const amount = (p) => {
    const unit = String(p.unit || "").toLowerCase();
    const factor = UNIT_FACTOR[unit];
    const qty = Number(p.quantity);
    const family = unit === "kg" || unit === "g" ? "mass" :
      unit === "l" || unit === "ml" ? "volume" :
      unit === "stk" || unit === "st" ? "count" : null;
    return family && factor && Number.isFinite(qty) && qty > 0
      ? { family, value: qty * factor } : null;
  };
  const old = amount(product);
  const next = amount(item);
  const knownPack = (p) => Number.isInteger(Number(p.pack_count)) && Number(p.pack_count) > 0;
  if (!next || item.package_uncertain) {
    return fail("ny pakning er usikker; tidligere data beholdt");
  }
  if (old && (old.family !== next.family ||
      Math.abs(old.value - next.value) > 1e-9 * Math.max(1, old.value, next.value)))
    return fail("ny mengde avviker fra registrert mengde");
  if (knownPack(product) && (!knownPack(item) || Number(product.pack_count) !== Number(item.pack_count)))
    return fail("nytt pakningsantall avviker");
  if (!old && (product.quantity != null || product.unit))
    return fail("eksisterende mengdefelt er ufullstendige; manuell kontroll");
  if (!old) {
    patch.quantity = item.quantity;
    patch.unit = item.unit;
  }
  if (!knownPack(product) && knownPack(item)) patch.pack_count = item.pack_count;
  if (!product.package_label && item.package_label) patch.package_label = item.package_label;
  if (product.package_uncertain === true) patch.package_uncertain = false;
  // Existing nonempty photos and their credits are always preserved. Do not
  // fill an empty photo from a different source when old provenance exists.
  if (!product.image_url && !product.image_source && !product.image_credit &&
      !product.image_license && !product.image_source_url && item.image)
    patch.image_url = item.image;
  // Fill absent text only. Preserve manually corrected nonempty values.
  for (const [field, value] of [["name", item.name], ["variant_description", item.title],
    ["brand", item.brand], ["category", item.category]]) {
    if (!product[field] && value) patch[field] = value;
  }
  return { patch, conflict: null };
}

async function fetchMenyProduct(url) {
  const r = await fetch(url, {
    headers: { "User-Agent": MENY_UA, Accept: "text/html" },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error("MENY svarte " + r.status);
  const html = await r.text();
  // SVG-er kan ha en <title> før sidens egentlige produkttittel.
  const titles = [...html.matchAll(/<title>([\s\S]*?)<\/title>/gi)].map((m) => m[1].trim());
  const title = titles.find((text) => /\bhos MENY\b/i.test(text)) || titles[0] || "";
  const ldRe =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = ldRe.exec(html))) {
    let parsed;
    try {
      parsed = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const prod = arr.find((x) => (x["@type"] || "").includes("Product"));
    if (!prod) continue;
    const offers = Array.isArray(prod.offers) ? prod.offers[0] : prod.offers;
    const price = offers ? parseNumber(offers.price) : null;
    const currency = offers?.priceCurrency || "NOK";
    const image = Array.isArray(prod.image)
      ? prod.image[0]
      : prod.image || null;
    const gtin =
      String(prod.gtin13 || prod.gtin || prod.sku || "").replace(/\D/g, "") ||
      null;
    const brand = prod.brand?.name || prod.brand || null;
    const category = prod.category || null;
    if (price == null || price <= 0) return null;
    const pkg = parsePackage(prod.name, title, {
      description: prod.description || "",
      category: prod.category || "",
      url,
      gtin,
    });
    return {
      url,
      name: prod.name,
      brand,
      category,
      gtin,
      price,
      currency,
      image,
      title,
      description: prod.description || "",
      ...pkg,
    };
  }
  return null;
}

// Alle MENY-varer vi allerede har priser på, med siste dokumenterte kontroll
// per produktnøkkel. Listen brukes til to ting: vinduet skal aldri skjule en
// eksisterende vare som trenger ny kontroll (keys), og kontrolltidspunktet
// avgjør hvem som er mest forfalt (lastChecked). Én gjennomlesing holder – den
// er uavhengig av hvor mange kandidater sitemapen byr på.
async function loadMenyCatalog(base44, log) {
  const keys = new Set();
  const keyById = new Map();
  const lastChecked = new Map();
  const products = [];
  try {
    let cursor;
    for (let page = 0; page < 40; page += 1) {
      const res = await base44.entities.Products.filter(
        { source: "meny" },
        { limit: 250, cursor },
      );
      for (const p of res.items || []) {
        products.push(p);
        if (!p.dedup_key) continue;
        keys.add(p.dedup_key);
        keyById.set(p.id, p.dedup_key);
      }
      cursor = res.next_cursor;
      if (!cursor) break;
    }
    if (cursor) throw new Error("Ufullstendig produktliste");
  } catch (e) {
    log.errors.push("Eksisterende varer: " + (e.message || String(e)));
    return { keys, lastChecked, products };
  }
  try {
    const ids = [...keyById.keys()];
    for (let i = 0; i < ids.length; i += 100) {
      let cursor;
      for (let page = 0; page < 20; page += 1) {
        const res = await base44.entities.PriceObservations.filter(
          { product_id: { $in: ids.slice(i, i + 100) }, is_current: true },
          { limit: 250, cursor },
        );
        for (const o of res.items || []) {
          if (o.source !== "meny" || !o.confirmed_at) continue;
          const key = keyById.get(o.product_id);
          if (!key) continue;
          const previous = lastChecked.get(key);
          if (!previous || o.confirmed_at < previous)
            lastChecked.set(key, o.confirmed_at);
        }
        cursor = res.next_cursor;
        if (!cursor) break;
      }
      if (cursor) throw new Error("Ufullstendig prisoversikt");
    }
  } catch (e) {
    log.errors.push("Kontrolltidspunkt: " + (e.message || String(e)));
  }
  return { keys, lastChecked, products };
}

// Leser og skriver det varige fortsettelsespunktet. Mangler punktet (eldre
// installasjon), seedes det én gang fra antall eksisterende synklogger.
async function loadRunCursor(base44, log) {
  let logCount = 0;
  try {
    const logs = await base44.entities.SyncLogs.filter(
      { source: "meny" },
      { limit: 200 },
    );
    logCount = (logs.items || []).length;
  } catch (e) {
    log.errors.push("Rotasjon: " + (e.message || String(e)));
  }
  try {
    const rows = await base44.entities.SyncCheckpoints.filter(
      { source: "meny" },
      { limit: 1 },
    );
    const row = (rows.items || [])[0];
    return {
      id: row?.id || null,
      cursor: resolveRunCursor(row?.cursor, logCount),
      seeded_from_logs: !row,
    };
  } catch (e) {
    log.errors.push("Fortsettelsespunkt: " + (e.message || String(e)));
    return { id: null, cursor: resolveRunCursor(null, logCount), seeded_from_logs: true };
  }
}

async function saveRunCursor(base44, checkpoint, next, log) {
  const payload = { cursor: next, last_run_at: new Date().toISOString() };
  try {
    if (checkpoint.id)
      await base44.entities.SyncCheckpoints.update(checkpoint.id, payload);
    else
      await base44.entities.SyncCheckpoints.create({
        source: "meny",
        ...payload,
      });
  } catch (e) {
    log.errors.push("Fortsettelsespunkt: " + (e.message || String(e)));
  }
}

export async function syncMenyPrices(
  base44,
  { keywords = [], maxProducts = 30, balanced = true, productUrls = [], approvedOnly = false } = {},
) {
  let targetedUrls = validateMenyUrls(productUrls).slice(0, maxProducts);
  let approvedTargets = new Map();
  const log = {
    source: "meny",
    query: keywords.join(", ").slice(0, 500) || "sitemap",
    products_fetched: 0,
    products_created: 0,
    products_updated: 0,
    observations_created: 0,
    observations_updated: 0,
    matches_created: 0,
    errors: [],
  };

  try {
    const rate = await fetchAndStoreRate(base44);
    log.rate = rate.rate;
    log.rate_date = rate.rate_date;
  } catch (e) {
    log.errors.push("Valutakurs: " + (e.message || String(e)));
  }

  // 1: kandidat-URLs fra sitemap, fordelt på grupper med egen kvote. Den
  // daglige jobben (balanced) vurderer hele sitemapen slik at alle gruppene i
  // målutvalget dekkes – også når den bare sender de faste søkeordene. Innenfor
  // hver gruppe går mest forfalt kontroll først (dueScore), så både nye varer
  // og eksisterende varer inne i ferskhetsvinduet blir kontrollert på nytt.
  // Målrettede kjøringer kan fortsatt begrenses med balanced: false.
  const catalog = await loadMenyCatalog(base44, log);
  if (approvedOnly) {
    if (!log.errors.some(e=>e.startsWith("Eksisterende varer:") || e.startsWith("Kontrolltidspunkt:"))) {
      try {
        const matches = [];
        let cursor;
        for (let page=0; page<40; page++) {
          const res = await base44.entities.ProductMatches.filter({ status:"approved" }, { limit:250, cursor });
          matches.push(...(res.items||[]));
          cursor = res.next_cursor;
          if (!cursor) break;
        }
        if (cursor) throw new Error("Ufullstendig liste over godkjente par");
        approvedTargets = new Map(approvedMenyTargets(catalog.products, matches, catalog.lastChecked, maxProducts).map(t=>[t.key,t]));
        targetedUrls = [...approvedTargets.values()].map(t=>t.url);
      } catch(e) {
        log.errors.push("Godkjente varepar: "+(e.message||String(e)));
      }
    }
    // No discovery fallback if approved catalog read is incomplete or nothing is due.
    if (!targetedUrls.length || !approvedTargets.size) {
      log.status = log.errors.length ? "error" : "ok";
      log.query = "Godkjente MENY-varer: ingen forfalt kontroll";
      await base44.entities.SyncLogs.create({source:"meny",query:log.query,status:log.status,products_fetched:0,products_created:0,observations_created:0,matches_created:0,errors:log.errors.join(" | ").slice(0,4000)||null});
      return {summary:log};
    }
  }
  let allUrls = [];
  if (!targetedUrls.length) try {
    allUrls = await fetchMenyUrls(balanced ? [] : keywords);
  } catch (e) {
    log.errors.push("Sitemap: " + (e.message || String(e)));
  }
  const checkpoint = targetedUrls.length ? { cursor: 0 } : await loadRunCursor(base44, log);
  const runIndex = checkpoint.cursor;
  if (!targetedUrls.length) await saveRunCursor(base44, checkpoint, runIndex + 1, log);
  const wanted = keywords.map(normSlug).filter(Boolean);
  // Vinduet per gruppe begrenser bare nye varer; varer vi allerede har priser
  // på tas alltid med i vurderingen, så en gammel pris aldri skjules.
  const pool = buildGroupCandidates(allUrls, {
    runIndex,
    existingKeys: catalog.keys,
  }).map((c) => ({
    ...c,
    matched: wanted.length ? wanted.some((k) => normSlug(c.url).includes(k)) : false,
  }));
  let candidateUrls = [];
  if (pool.length) {
    const lastChecked = catalog.lastChecked;
    const chosen = selectBalancedCandidates(pool, {
      maxProducts,
      checkedAt: lastChecked,
    });
    const labelFor = (id) =>
      MENY_GROUPS.find((g) => g.id === id)?.label || id;
    log.groups = chosen.reduce((acc, c) => {
      const name = labelFor(c.group);
      acc[name] = (acc[name] || 0) + 1;
      return acc;
    }, {});
    log.rotation = {
      run: runIndex,
      pool: pool.length,
      existing_considered: pool.filter((c) => catalog.keys.has(c.key)).length,
      never_checked: chosen.filter((c) => !lastChecked.get(c.key)).length,
      refresh_existing: chosen.filter((c) => lastChecked.get(c.key)).length,
      window_days: FRESHNESS_DAYS,
    };
    candidateUrls = chosen.map((c) => c.url);
  }
  if (targetedUrls.length) {
    candidateUrls = targetedUrls;
    log.query = `Målrettet utvalg: ${targetedUrls.length} produktsider`;
  }
  log.candidate_urls = candidateUrls.length;
  if (!candidateUrls.length) {
    log.status = "error";
    log.errors.push("Ingen produkt-URLs funnet i sitemap for søkeordene");
    await base44.entities.SyncLogs.create({
      source: "meny",
      query: log.query,
      status: "error",
      errors: "Ingen produkt-URLs funnet i sitemap for søkeordene",
    });
    return { summary: log };
  }

  // 2: hent produktsider i små batcher (rimelig mot kilden)
  const fetched = [];
  const BATCH = 6;
  for (let i = 0; i < candidateUrls.length; i += BATCH) {
    const batch = candidateUrls.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map((u) => fetchMenyProduct(u)),
    );
    for (let j = 0; j < results.length; j++) {
      const res = results[j];
      if (res.status === "fulfilled" && res.value) fetched.push(res.value);
      else if (res.status === "rejected")
        log.errors.push(
          `${batch[j]}: ` +
            (res.reason?.message || String(res.reason)).slice(0, 120),
        );
    }
  }
  log.products_fetched = fetched.length;
  if (candidateUrls.length && !fetched.length)
    log.errors.push("Ingen gyldige priser lest fra produktsidene");

  // Dedup: samme vare per GTIN, ellers per URL
  const byKey = new Map();
  for (const item of fetched) {
    const key = item.gtin
      ? `meny:gtin:${item.gtin}`
      : `meny:url:${item.url.split("/").pop()}`;
    if (approvedOnly && !approvedTargets.has(key)) { log.errors.push("Uventet GTIN ved planlagt kontroll: "+key); continue; }
    if (!byKey.has(key)) byKey.set(key, { item, key });
  }

  // 3: butikkoppføring for MENYs nettbutikk
  let store = (
    await base44.entities.Stores.filter(
      { source: "meny", chain: "meny" },
      { limit: 5 },
    )
  ).items?.find((s) => !s.is_demo);
  if (!store) {
    store = await base44.entities.Stores.create({
      name: "MENY (nettbutikk)",
      country: "NO",
      chain: "meny",
      external_store_id: "meny-online",
      channel: "online",
      source: "meny",
      is_demo: false,
    });
  }

  // 4: produkter
  const keys = [...byKey.keys()];
  const existingProducts = keys.length
    ? await chunkedFilter(base44, "Products", "dedup_key", keys)
    : [];
  const existingByKey = new Map(existingProducts.map((p) => [p.dedup_key, p]));
  if (approvedOnly) for (const [key] of byKey) {
    const p = existingByKey.get(key);
    if (!p || p.id !== approvedTargets.get(key)?.id || p.is_demo || p.is_sample || p.source !== "meny" || p.country !== "NO") {
      log.errors.push("Eksisterende identitet endret: "+key);
      byKey.delete(key);
    }
  }
  const toCreate = [];
  for (const [, entry] of byKey) {
    if (approvedOnly || existingByKey.has(entry.key)) continue;
    const item = entry.item;
    toCreate.push({
      name: item.name,
      variant_description: item.title || null,
      brand: item.brand || null,
      category: item.category || null,
      barcode: item.gtin,
      quantity: item.quantity ?? null,
      unit: item.unit || null,
      package_label: item.package_label || null,
      pack_count: item.pack_count ?? null,
      package_uncertain: item.package_uncertain ?? false,
      country: "NO",
      source: "meny",
      source_product_id: item.gtin || null,
      source_url: item.url,
      dedup_key: entry.key,
      image_url: item.image || null,
      is_demo: false,
    });
  }
  if (toCreate.length) {
    const created = await base44.entities.Products.bulkCreate(toCreate);
    const createdArr = Array.isArray(created) ? created : created?.items || [];
    for (const p of createdArr) existingByKey.set(p.dedup_key, p);
    log.products_created = createdArr.length;
  }

  // 4b: behold eksisterende produktidentitet og dokumenterte bilder.
  // Kun entydig pakningsinfo kan fylle manglende/usikre felter. Ved avvik
  // skal ikke en ny pris bekreftes mot den gamle salgspakningen.
  const productUpdates = [];
  const blockedKeys = [];
  for (const [, entry] of byKey) {
    const p = existingByKey.get(entry.key);
    if (!p || toCreate.some((c) => c.dedup_key === entry.key)) continue;
    const result = planMenyProductRefresh(p, entry.item);
    if (result.conflict) {
      blockedKeys.push(entry.key);
      log.errors.push(`Pakningskontroll ${p.id}: ${result.conflict}`);
      continue;
    }
    if (Object.keys(result.patch).length) {
      productUpdates.push({ id: p.id, ...result.patch });
    }
  }
  if (productUpdates.length) {
    await base44.entities.Products.bulkUpdate(productUpdates);
    log.products_updated = productUpdates.length;
  }
  // Skipped rows retain their old price and its original confirmation time.
  for (const key of blockedKeys) byKey.delete(key);

  // 5: prisobservasjoner (én gjeldende pris per produkt; ny innhenting = ny
  // kontroll i dag – prisdatoen gjenspeiler faktisk hentetstidspunkt)
  const fetchedAt = new Date().toISOString();
  const productIds = [
    ...new Set(
      [...byKey.values()]
        .map((e) => existingByKey.get(e.key))
        .filter(Boolean)
        .map((p) => p.id),
    ),
  ];
  const existingObs = productIds.length
    ? await chunkedFilter(
        base44,
        "PriceObservations",
        "product_id",
        productIds,
        100,
      )
    : [];
  const currentObs = new Map();
  const ambiguousCurrent = new Set();
  for (const o of existingObs) {
    if (!o.is_current || o.store_id !== store.id) continue;
    if (!ordinaryMenyObservation(o,store.id) || currentObs.has(o.product_id)) {
      ambiguousCurrent.add(o.product_id);
    }
    currentObs.set(o.product_id,o);
  }
  const obsToCreate = [];
  const obsToUpdate = [];
  const obsToArchive = [];
  for (const [, entry] of byKey) {
    const product = existingByKey.get(entry.key);
    if (!product) continue;
    const item = entry.item;
    const unitPrice = computeUnitPrice(item.price, item.quantity, item.unit);
    const unitPriceUnit = item.unit
      ? { kg: "kg", g: "kg", l: "l", ml: "l", stk: "stk", st: "stk" }[
          item.unit.toLowerCase()
        ] || null
      : null;
    if (ambiguousCurrent.has(product.id)) {
      log.errors.push("Flere eller avvikende gjeldende MENY-priser; beholdes til kontroll: "+product.id);
      continue;
    }
    const existing = currentObs.get(product.id);
    if (!existing) {
      obsToCreate.push({
        product_id: product.id,
        store_id: store.id,
        store_name: store.name,
        store_chain: "meny",
        store_country: "NO",
        source: "meny",
        source_url: item.url,
        channel: "online",
        fetched_at: fetchedAt,
        price_basis: "package",
        price_type: "regular",
        price: item.price,
        currency: item.currency,
        unit_price: unitPrice,
        unit_price_unit: unitPriceUnit,
        price_date: fetchedAt,
        confirmed_at: fetchedAt,
        is_current: true,
        is_demo: false,
        raw: JSON.stringify({ url: item.url, title: item.title, description: item.description }).slice(
          0,
          4000,
        ),
      });
    } else if (Number(existing.price) !== item.price) {
      obsToArchive.push(existing.id);
      obsToCreate.push({
        product_id: product.id,
        store_id: store.id,
        store_name: store.name,
        store_chain: "meny",
        store_country: "NO",
        source: "meny",
        source_url: item.url,
        channel: "online",
        fetched_at: fetchedAt,
        price_basis: "package",
        price_type: "regular",
        price: item.price,
        currency: item.currency,
        unit_price: unitPrice,
        unit_price_unit: unitPriceUnit,
        price_date: fetchedAt,
        confirmed_at: fetchedAt,
        is_current: true,
        is_demo: false,
        raw: JSON.stringify({ url: item.url, title: item.title, description: item.description }).slice(
          0,
          4000,
        ),
      });
    } else if (existing.confirmed_at !== fetchedAt) {
      // Samme pris hentet igjen: dette er en ny kontroll, ikke en eldre rapport.
      // Enhetsprisen recomputes alltid, så pakningskorreksjoner slår gjennom
      // også når prisen er uendret.
      obsToUpdate.push({
        id: existing.id,
        confirmed_at: fetchedAt,
        fetched_at: fetchedAt,
        source_url: item.url,
        channel: "online",
        price_basis: "package",
        price_date: fetchedAt,
        unit_price: unitPrice,
        unit_price_unit: unitPriceUnit,
        raw: JSON.stringify({ url: item.url, title: item.title, description: item.description }).slice(0, 4000),
      });
    }
  }
  if (obsToCreate.length) {
    await base44.entities.PriceObservations.bulkCreate(obsToCreate);
    log.observations_created = obsToCreate.length;
  }
  if (obsToArchive.length) {
    const oldById = new Map(existingObs.map(o=>[o.id,o]));
    const replacementByProduct = new Map(obsToCreate.map(o=>[o.product_id,o]));
    // If the write failed or the read-back is incomplete, keep all old prices.
    const persisted = await chunkedFilter(base44,"PriceObservations","product_id",
      [...replacementByProduct.keys()],100);
    const verifiedIds = obsToArchive.filter(id=>{
      const old = oldById.get(id);
      const expected = old && replacementByProduct.get(old.product_id);
      const ok = verifiedReplacement(expected,persisted,id);
      if (!ok) log.errors.push("Ny MENY-pris ikke bekreftet lagret; gammel beholdes: "+id);
      return ok;
    });
    if (verifiedIds.length) await base44.entities.PriceObservations.updateMany(
      { id: { $in: verifiedIds }, is_current:true, source:"meny", store_id:store.id },
      { $set: { is_current: false } },
    );
  }
  if (obsToUpdate.length) {
    await base44.entities.PriceObservations.bulkUpdate(obsToUpdate);
    log.observations_updated = obsToUpdate.length;
  }

  // 6: koblinger – lik GTIN/EAN mot svenske produkter godkjennes, navnelikhet
  // foreslås som pending
  if (!approvedOnly) {
  const seProducts =
    (await base44.entities.Products.filter({ country: "SE" }, { limit: 500 }))
      .items || [];
  const noProductsNew = productIds.length
    ? (
        await base44.entities.Products.filter(
          { id: { $in: productIds } },
          { limit: 100 },
        )
      ).items || []
    : [];
  const allMatches =
    (await base44.entities.ProductMatches.list({ limit: 1000 })).items || [];
  const matchKeySet = new Set(
    allMatches.map((m) => `${m.no_product_id}|${m.se_product_id}`),
  );
  const matchesToCreate = [];
  for (const noP of noProductsNew) {
    let matchedAny = false;
    if (noP.barcode) {
      for (const seP of seProducts) {
        if (seP.barcode !== noP.barcode) continue;
        const key = `${noP.id}|${seP.id}`;
        if (matchKeySet.has(key)) continue;
        const compat =
          !!unitFamily(seP.unit) &&
          unitFamily(seP.unit) === unitFamily(noP.unit) &&
          Number(seP.quantity) > 0 &&
          Number(noP.quantity) > 0;
        matchesToCreate.push({
          no_product_id: noP.id,
          se_product_id: seP.id,
          status: "pending",
          match_method: "gtin",
          confidence: 1,
          notes: compat
            ? "Lik GTIN/EAN – kontroller størrelse og variant før godkjenning"
            : "Lik GTIN/EAN, ulik størrelse – kontrolleres",
        });
        matchKeySet.add(key);
        matchedAny = true;
      }
    }
    if (matchedAny || targetedUrls.length) continue;
    // Målrettede varepar vurderes på variant, ikke bare generisk navnelikhet.
    let best = null;
    for (const seP of seProducts) {
      const sim = nameSimilarity(noP.name, seP.name);
      if (sim >= 0.6 && (!best || sim > best.sim)) best = { product: seP, sim };
    }
    if (best) {
      const key = `${noP.id}|${best.product.id}`;
      if (!matchKeySet.has(key)) {
        matchesToCreate.push({
          no_product_id: noP.id,
          se_product_id: best.product.id,
          status: "pending",
          match_method: "fuzzy",
          confidence: Math.round(best.sim * 100) / 100,
          notes: "Foreslått av navnelikhet – må godkjennes",
        });
        matchKeySet.add(key);
      }
    }
  }
  if (matchesToCreate.length) {
    await base44.entities.ProductMatches.bulkCreate(matchesToCreate);
    log.matches_created = matchesToCreate.length;
  }
  }

  log.status =
    log.errors.length === 0
      ? "ok"
      : log.products_created + log.observations_created > 0
        ? "partial"
        : "error";
  await base44.entities.SyncLogs.create({
    source: "meny",
    query: log.groups
      ? `grupper: ${Object.entries(log.groups)
          .map(([name, count]) => `${name}=${count}`)
          .join(", ")}`
      : log.query,
    status: log.status,
    products_fetched: log.products_fetched,
    products_created: log.products_created,
    products_updated: log.products_updated,
    observations_created: log.observations_created,
    matches_created: log.matches_created,
    errors: log.errors.join(" | ").slice(0, 4000) || null,
  });
  return { summary: log };
}