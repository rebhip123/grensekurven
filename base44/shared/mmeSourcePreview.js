import { productMatchesQuery, normalizeSearch } from "./catalogPolicy.js";
import { controlTime } from "./pricePolicy.js";
import { accessDecision } from "./syncAlert.js";
import { reviewMmeProduct } from "./mmeProductReview.js";

// Kun en lesende prøve av det begrensede demoutvalget, aldri en importjobb.
export const MME_QUERIES = Object.freeze(["hipp", "nan"]);
export const MME_TARGETS = Object.freeze([
  { key: "hipp_1", query: "HiPP Combiotik 1", expected_powder_g: 600 },
  { key: "hipp_2", query: "HiPP Combiotik 2", expected_powder_g: 600 },
  { key: "nan_1", query: "NAN PRO 1", expected_powder_g: 800 },
  { key: "nan_2", query: "NAN PRO 2", expected_powder_g: 800 },
].map(Object.freeze));
const SOURCE = "https://primat.nu/api/v3/demo/products";
const MAX_ROWS = 250;
const MAX_BYTES = 2 * 1024 * 1024;
const text = (value, max = 300) => typeof value === "string" ? value.slice(0, max) : null;
const scalar = (value) => typeof value === "number" && Number.isFinite(value)
  ? value : text(value, 80);

async function readPayload(response) {
  if (response.status >= 300 && response.status < 400)
    throw new Error(`Kilden svarte med videresending (HTTP ${response.status}); den følges ikke`);
  if (!response.ok) throw new Error(`Kilden svarte HTTP ${response.status}`);
  if (Number(response.headers.get("content-length")) > MAX_BYTES)
    throw new Error("Kildesvaret er for stort");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Kildesvaret mangler innhold");
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error("Kildesvaret er for stort");
      }
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  let payload;
  try { payload = JSON.parse(body + decoder.decode()); }
  catch { throw new Error("Kilden returnerte ikke gyldig JSON"); }
  if (!payload || !Array.isArray(payload.data))
    throw new Error("Kildesvaret mangler data-listen");
  return payload;
}

function previewRow(item, now) {
  const prices = {};
  for (const key of ["regular", "member"])
    if (item.prices?.[key] != null) prices[key] = scalar(item.prices[key]);
  for (const key of ["multiprice", "member_multiprice"]) {
    if (item.prices?.[key] == null) continue;
    const multi = item.prices[key];
    prices[key] = multi && typeof multi === "object"
      ? { price: scalar(multi.price), quantity: scalar(multi.quantity) }
      : scalar(multi);
  }
  if (item.prices?.offer != null) {
    const offer = item.prices.offer;
    prices.offer = offer && typeof offer === "object" ? {
      price: scalar(offer.price), label: text(offer.label),
      valid_from: text(offer.valid_from, 80), valid_until: text(offer.valid_until, 80),
    } : scalar(offer);
  }
  const name = text(item.name) || "";
  const brand = text(item.brand);
  const category = text(item.category);
  const packageLabel = text(item.package);
  const description = normalizeSearch([name, category, packageLabel].filter(Boolean).join(" "));
  const powder = /\b(pulver|powder)\b/.test(description);
  const liquid = /\b(drf|drikkeklar|drickfardig|fardigblandad|rtd)\b/.test(description);
  const confirmed = text(item.confirmed_at, 80);
  return {
    name, brand, category, package_label: packageLabel,
    gtin: scalar(item.gtin), product_id: scalar(item.product_id),
    chain: text(item.chain, 80), store_id: scalar(item.store_id),
    country_reported: text(item.store_country || item.country, 8),
    amount_reported: scalar(item.amount), unit_reported: text(item.unit, 20),
    form_reported: powder && liquid ? "conflicting" : powder ? "powder" : liquid ? "liquid" : "unknown",
    currency_reported: text(item.currency, 12), prices_reported: prices,
    confirmed_at: confirmed,
    confirmed_at_status: !confirmed ? "missing" : controlTime(confirmed, now) == null ? "invalid" : "recorded",
    changed_at: text(item.changed_at, 80),
    valid_from: text(item.valid_from, 80), valid_until: text(item.valid_until, 80),
    conditions: text(item.conditions),
    location_status: "not_verified_by_probe",
    match_basis: "name_only", requires_product_review: true,
  };
}

export async function previewMmeSources({ user = null, fetcher = fetch, now = Date.now() } = {}) {
  const denied = accessDecision(user);
  if (denied) return denied;
  const queries = await Promise.all(MME_QUERIES.map(async (query) => {
    try {
      const response = await fetcher(`${SOURCE}?q=${query}`, {
        method: "GET", redirect: "manual", signal: AbortSignal.timeout(15000),
      });
      const payload = await readPayload(response);
      const inspected = payload.data.slice(0, MAX_ROWS);
      const valid = inspected.filter((row) => row && typeof row === "object" && !Array.isArray(row) &&
        typeof row.name === "string" && row.name.trim());
      if (inspected.length && !valid.length)
        throw new Error("Data-listen mangler gyldige varenavn");
      return {
        query, status: "ok", rows_returned: payload.data.length,
        rows_inspected: inspected.length, invalid_rows: inspected.length - valid.length,
        truncated: payload.data.length > MAX_ROWS,
        rows: valid.map((row) => previewRow(row, now)),
      };
    } catch (error) {
      return { query, status: "error", error: error?.name === "TimeoutError"
        ? "Tidsavbrudd ved lesing av kilden" : text(error?.message) || "Kilden kunne ikke leses" };
    }
  }));
  const available = queries.filter((q) => q.status === "ok");
  const rows = available.flatMap((q) => q.rows);
  const unique = [...new Map(rows.map((row) => [JSON.stringify(row), row])).values()];
  return {
    httpStatus: 200,
    body: {
      status: available.length === MME_QUERIES.length ? "ok" : available.length ? "partial" : "error",
      checked_at: new Date(now).toISOString(),
      scope: "returned_demo_rows", can_import: false,
      notice: "Navnetreff i et begrenset demoutvalg. Ikke godkjente varepar eller bekreftede priser. Ingen appdata er skrevet.",
      queries: queries.map(({ rows: _rows, ...summary }) => summary),
      targets: MME_TARGETS.map((target) => ({
        ...target,
        rows: unique.filter((row) =>
          (!row.country_reported || row.country_reported.toUpperCase() === "SE") &&
          productMatchesQuery(row, target.query))
          .map((row) => ({ ...row, product_review: reviewMmeProduct(row, target.key) })),
      })),
    },
  };
}
