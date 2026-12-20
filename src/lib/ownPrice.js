import { packageText, seToNok, unitFamily } from "./pricing.js";

export function parseOwnPrice(raw) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: true, empty: true, value: null, error: null };
  if (!/^\d+([.,]\d{1,2})?$/.test(text)) {
    return {
      ok: false,
      empty: false,
      value: null,
      error: "Oppgi et gyldig tall med opptil 2 desimaler (for eksempel 49,90).",
    };
  }
  const value = Number(text.replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) {
    return {
      ok: false,
      empty: false,
      value: null,
      error: "Prisen må være større enn 0.",
    };
  }
  if (value >= 100000) {
    return {
      ok: false,
      empty: false,
      value: null,
      error: "Prisen må være under 100 000.",
    };
  }
  return { ok: true, empty: false, value, error: null };
}

export function ownPriceUnitInfo(product) {
  const pack = packageText(product);
  if (product?.sold_by_weight) {
    const unit = unitFamily(product.unit) === "l" ? "liter" : "kg";
    return { short: unit, label: `per ${unit}` };
  }
  if (unitFamily(product?.unit) === "stk" && Number(product?.quantity) === 1) {
    return { short: "stk.", label: "per stk." };
  }
  return {
    short: "pakke",
    label: pack ? `per pakke (${pack})` : "per pakke",
  };
}

// Preserves the existing registration date when the price value itself did not change.
export function buildOwnSePricePatch({
  raw,
  includesPant,
  existingValue,
  existingRecordedAt,
  existingIncludesPant,
  now = () => new Date().toISOString(),
}) {
  const parsed = parseOwnPrice(raw);
  if (!parsed.ok) return { ok: false, error: parsed.error, patch: null };
  if (parsed.empty) {
    if (existingValue == null && existingRecordedAt == null && existingIncludesPant == null) {
      return { ok: true, unchanged: true, patch: null };
    }
    return {
      ok: true,
      unchanged: false,
      patch: {
        personal_se_price: null,
        personal_se_price_recorded_at: null,
        personal_se_price_includes_pant: null,
      },
    };
  }
  const prevVal = existingValue == null ? null : Number(existingValue);
  const prevPant = Boolean(existingIncludesPant);
  const nextPant = Boolean(includesPant);
  const valueChanged = prevVal == null || Math.abs(prevVal - parsed.value) > 0.0001;
  if (!valueChanged && prevPant === nextPant) {
    return { ok: true, unchanged: true, patch: null };
  }
  return {
    ok: true,
    unchanged: false,
    patch: {
      personal_se_price: parsed.value,
      personal_se_price_recorded_at: valueChanged
        ? now()
        : existingRecordedAt || now(),
      personal_se_price_includes_pant: nextPant,
    },
  };
}

export function buildOwnNoPricePatch({
  raw,
  existingValue,
  existingRecordedAt,
  now = () => new Date().toISOString(),
}) {
  const parsed = parseOwnPrice(raw);
  if (!parsed.ok) return { ok: false, error: parsed.error, patch: null };
  if (parsed.empty) {
    if (existingValue == null && existingRecordedAt == null) {
      return { ok: true, unchanged: true, patch: null };
    }
    return {
      ok: true,
      unchanged: false,
      patch: {
        personal_no_price: null,
        personal_no_price_recorded_at: null,
      },
    };
  }
  const prevVal = existingValue == null ? null : Number(existingValue);
  if (prevVal != null && Math.abs(prevVal - parsed.value) <= 0.0001) {
    return { ok: true, unchanged: true, patch: null };
  }
  return {
    ok: true,
    unchanged: false,
    patch: {
      personal_no_price: parsed.value,
      personal_no_price_recorded_at: now(),
    },
  };
}

export function resetOwnPricePatch(side) {
  if (side === "se") {
    return {
      personal_se_price: null,
      personal_se_price_recorded_at: null,
      personal_se_price_includes_pant: null,
    };
  }
  return {
    personal_no_price: null,
    personal_no_price_recorded_at: null,
  };
}

// Live NOK preview for the SEK input using the app's strict FX guard.
// Returns nok: null whenever input is empty/invalid or FX is missing/stale.
export function previewOwnSeNok(raw, rate) {
  const parsed = parseOwnPrice(raw);
  if (!parsed.ok || parsed.empty) {
    return { status: parsed.ok ? "empty" : "invalid", sek: null, nok: null };
  }
  const nok = seToNok(parsed.value, rate);
  if (nok == null || !Number.isFinite(nok)) {
    return { status: "fx-missing", sek: parsed.value, nok: null };
  }
  return { status: "ok", sek: parsed.value, nok: Math.round(nok * 100) / 100 };
}
