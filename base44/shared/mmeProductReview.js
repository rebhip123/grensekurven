import { normalizeSearch, productMatchesQuery } from "./catalogPolicy.js";

// Produktfakta kontrollert 02.11.2026. Ingen priser eller norsk/svensk
// likeverdighet følger av denne listen. Brukes bare av den lesende prøven.
export const MME_PRODUCT_EVIDENCE = Object.freeze(Object.fromEntries([
  ["hipp_1", "HiPP Combiotik 1", "4062300365667", 600, "hipp-combiotik-1-pulver-600-g"],
  ["hipp_2", "HiPP Combiotik 2", "4062300365681", 600, "hipp-combiotik-2-pulver-600-g"],
  ["nan_1", "NAN PRO 1", "8445290382825", 800, "nestle-nan-pro-1-800-g"],
  ["nan_2", "NAN PRO 2", "8445290179715", 800, "nestle-nan-pro-2-800-g"],
].map(([key, query, gtin, grams, slug]) => [key, Object.freeze({
  query, gtin, dry_weight_g: grams, form: "powder", market: "SE",
  evidence_url: `https://www.apotea.se/${slug}`, checked_on: "2026-11-02",
})])));

function canonicalGtin(value) {
  const code = String(value ?? "").trim();
  return /^\d{13,14}$/.test(code) ? code.padStart(14, "0") : null;
}
function positiveNumber(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const n = Number(String(value).trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}
function weightClaims(value) {
  const claims = [...normalizeSearch(String(value || "")).matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|g)\b/g)];
  return claims.map((m) => positiveNumber(m[1]) * (m[2] === "kg" ? 1000 : 1));
}

export function reviewMmeProduct(row, targetKey) {
  const evidence = Object.hasOwn(MME_PRODUCT_EVIDENCE, targetKey)
    ? MME_PRODUCT_EVIDENCE[targetKey] : null;
  const issues = [];
  const currency = typeof row?.currency_reported === "string"
    ? row.currency_reported.trim().toUpperCase() : "";
  const currencyStatus = !currency ? "missing" : currency === "SEK" ? "reported_sek" : "unexpected";
  if (currencyStatus !== "reported_sek") issues.push(`currency_${currencyStatus}`);
  const gtinMatches = !!evidence && !!canonicalGtin(row?.gtin) &&
    canonicalGtin(row.gtin) === canonicalGtin(evidence.gtin);
  let conflict = false;
  if (!evidence || !gtinMatches) issues.push("gtin_not_documented_for_target");
  if (evidence && !productMatchesQuery(row || {}, evidence.query)) {
    issues.push("name_or_stage_conflicts_with_target"); conflict = true;
  }
  const name = normalizeSearch(String(row?.name || ""));
  const brand = normalizeSearch(String(row?.brand || ""));
  if (evidence && brand.trim() && !(targetKey.startsWith("hipp")
    ? /\bhipp\b/.test(brand) : /\b(nan|nestle)\b/.test(brand))) {
    issues.push("brand_conflicts_with_target"); conflict = true;
  }
  if (/\b(ha|h\s+a|sensilac|sensipro|sensisoft|supreme|expertpro|expert|comfort|sensitive|ar|laktosefri|laktosfri|melkefri|mjolkfri)\b/.test(name)) {
    issues.push("different_formula_variant"); conflict = true;
  }
  if (["liquid", "conflicting"].includes(row?.form_reported) ||
    /\b(drf|drikkeklar|drickfardig|fardigblandad|rtd)\b/.test(name)) {
    issues.push("liquid_or_conflicting_form"); conflict = true;
  }
  const multi = [name, normalizeSearch(String(row?.package_label || ""))].flatMap((value) =>
    [...value.matchAll(/(\d+)\s*(?:[x×]|-?\s*(?:pack|pakker|pakke|pakk|stk|st|pcs|pk|p)\b)/g)]);
  const unit = String(row?.unit_reported || "").trim().toLowerCase();
  const amount = positiveNumber(row?.amount_reported);
  if (multi.some((m) => Number(m[1]) > 1) ||
    (["st", "stk"].includes(unit) && amount > 1)) {
    issues.push("multipack_not_documented_for_target"); conflict = true;
  }
  const grams = ["g", "kg"].includes(unit) && amount != null
    ? amount * (unit === "kg" ? 1000 : 1) : null;
  const claims = [...weightClaims(row?.name), ...weightClaims(row?.package_label)];
  if (evidence && (claims.some((g) => g !== evidence.dry_weight_g) ||
    (["g", "kg"].includes(unit) && row?.amount_reported != null && grams !== evidence.dry_weight_g))) {
    issues.push("reported_dry_weight_conflict"); conflict = true;
  }
  if (row?.country_reported && String(row.country_reported).toUpperCase() !== "SE") {
    issues.push("reported_country_conflict"); conflict = true;
  }
  const linked = gtinMatches && !conflict;
  // En svensk produkts dokumenterte tørrvekt er ikke godkjenning av et
  // norsk/svensk varepar. Ingen valuta utledes fra land, kjede eller domene.
  return {
    identity_status: conflict ? "conflict" : linked ? "documented_sku" : "not_documented",
    evidence: evidence ? { ...evidence } : null,
    gtin_matches_evidence: gtinMatches,
    dry_weight_g: linked ? evidence.dry_weight_g : null,
    dry_weight_basis: linked ? "linked_gtin_evidence" : null,
    form_from_evidence: linked ? "powder" : null,
    reported_amount_role: ["ml", "cl", "l"].includes(unit)
      ? "volume_not_used_as_powder_weight" : grams != null ? "reported_weight" : "unresolved",
    currency_status: currencyStatus,
    currency_code: currencyStatus === "reported_sek" ? "SEK" : null,
    issues, requires_market_pair_review: true, can_import: false, can_compare: false,
  };
}
