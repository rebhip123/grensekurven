import { MME_TARGETS } from "../../base44/shared/mmeSourcePreview.js";
import { reviewMmeProduct } from "../../base44/shared/mmeProductReview.js";
import { controlTime } from "../../base44/shared/pricePolicy.js";

const text = (value, fallback = "Ikke oppgitt") =>
  typeof value === "string" && value.trim() ? value.trim() :
    typeof value === "number" && Number.isFinite(value) ? String(value) : fallback;
const formatAmount = (value) => {
  const n = typeof value === "number" || typeof value === "string"
    ? Number(String(value).trim().replace(",", ".")) : NaN;
  return Number.isFinite(n) && n > 0
    ? n.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "Ugyldig beløp";
};
const dateLabel = (value, now) => {
  const at = controlTime(value, now);
  return at == null ? null : new Intl.DateTimeFormat("nb-NO", {
    dateStyle: "short", timeStyle: "short", timeZone: "Europe/Oslo",
  }).format(new Date(at));
};
const ISSUES = {
  currency_missing: "Valuta mangler i kilden.",
  currency_unexpected: "Oppgitt valuta må avklares for den svenske prisen.",
  gtin_not_documented_for_target: "Strekkoden er ikke dokumentert for denne målvaren.",
  name_or_stage_conflicts_with_target: "Navn, serie eller trinn stemmer ikke med målvaren.",
  brand_conflicts_with_target: "Merket stemmer ikke med målvaren.",
  different_formula_variant: "En annen MME-variant er oppgitt.",
  liquid_or_conflicting_form: "Drikkeklar eller motstridende produktform er oppgitt.",
  multipack_not_documented_for_target: "Flerpakningen er ikke dokumentert som én målboks.",
  reported_dry_weight_conflict: "Oppgitt pakning strider mot dokumentert tørrvekt.",
  reported_country_conflict: "Oppgitt land er ikke Sverige.",
};
const PRICE_LABELS = {
  regular: "Ordinært kildebeløp", member: "Medlemsbeløp",
  multiprice: "Flerkjøp", member_multiprice: "Medlemsflerkjøp", offer: "Tilbud",
};

function pricesView(row) {
  const currency = text(row.currency_reported, "valuta mangler");
  return Object.entries(PRICE_LABELS).flatMap(([key, label]) => {
    const value = row.prices_reported?.[key];
    if (value == null) return [];
    const object = typeof value === "object";
    const amount = `${formatAmount(object ? value.price : value)} ${currency}`;
    const details = key.includes("multiprice") && object
      ? [`Antall ${text(value.quantity)} · oppgitt beløp ${amount}`]
      : [amount];
    if (key === "offer" && object) {
      if (value.label) details.push(text(value.label));
      if (value.valid_from) details.push(`Fra ${text(value.valid_from)}`);
      if (value.valid_until) details.push(`Til og med ${text(value.valid_until)}`);
    }
    return [{ label, value: details.join(" · ") }];
  });
}

function rowView(row, target, now) {
  // Vurder råfeltene på nytt; ikke stol på en vedlagt eller eldre produktvurdering.
  const review = reviewMmeProduct(row, target.key);
  const confirmed = dateLabel(row.confirmed_at, now);
  const issues = review.issues.map((key) => ISSUES[key] || "Produktopplysningene må kontrolleres.");
  if (!confirmed) issues.push("Gyldig kontrolltidspunkt for prisen mangler.");
  const prices = pricesView(row);
  if (!prices.length) issues.push("Ingen prisbeløp er oppgitt.");
  return {
    name: text(row.name, "Vare uten navn"),
    identity: review.identity_status === "documented_sku" ? "Dokumentert svensk SKU" :
      review.identity_status === "conflict" ? "Motstridende produktopplysninger" : "Produktet må dokumenteres",
    facts: [
      { label: "Kildekjede", value: text(row.chain) },
      { label: "GTIN", value: text(row.gtin) },
      { label: "Kildens mengde", value: `${text(row.amount_reported)} ${text(row.unit_reported, "")}`.trim() },
      { label: "Kildens pakningsetikett", value: text(row.package_label) },
      { label: "Dokumentert pulver", value: review.dry_weight_g ? `${review.dry_weight_g} g` : "Ikke avklart" },
      { label: "Kildens kontrolltid (Oslo)", value: confirmed || "Ikke dokumentert" },
    ],
    prices, issues,
    conditions: [row.conditions, row.valid_from && `Fra ${text(row.valid_from)}`,
      row.valid_until && `Til og med ${text(row.valid_until)}`].filter((v) => typeof v === "string" && v),
    evidence: review.identity_status === "documented_sku" ? review.evidence : null,
    can_import: false, can_compare: false,
  };
}

export function buildMmeSourceView(data, { now = Date.now() } = {}) {
  if (!data || !["ok", "partial", "error"].includes(data.status) || data.can_import !== false ||
    data.scope !== "returned_demo_rows" || !Array.isArray(data.queries) || !Array.isArray(data.targets) ||
    !dateLabel(data.checked_at, now)) throw new Error("Ukjent svar fra MME-kildekontrollen");
  const targets = MME_TARGETS.map((target) => {
    const matches = data.targets.filter((t) => t?.key === target.key);
    const queries = data.queries.filter((q) => q?.query === (target.key.startsWith("hipp") ? "hipp" : "nan"));
    if (matches.length !== 1 || !Array.isArray(matches[0].rows) || queries.length !== 1 ||
      !["ok", "error"].includes(queries[0].status)) throw new Error("Ufullstendig MME-kildekontroll");
    const query = queries[0];
    const rows = query.status === "ok" ? matches[0].rows.map((row) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("Ugyldig kilderad");
      return rowView(row, target, now);
    }) : [];
    return { key: target.key, name: target.query, rows,
      state: query.status === "error" ? "error" : rows.length ? "found" : "empty",
      truncated: query.truncated === true };
  });
  return { checkedLabel: dateLabel(data.checked_at, now), targets,
    foundCount: targets.filter((t) => t.state === "found").length,
    errorCount: targets.filter((t) => t.state === "error").length,
    can_import: false, can_compare: false };
}

export function mmeSourceError(error) {
  const status = error?.response?.status ?? error?.status;
  return status === 401 ? "Logg inn igjen for å kjøre kildekontrollen." :
    status === 403 ? "Kildekontrollen er bare tilgjengelig for administratorer." :
      "Kildekontrollen kunne ikke gjennomføres. Prøv igjen senere.";
}
