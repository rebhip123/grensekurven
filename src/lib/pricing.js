export const UNIT_FACTOR = { kg: 1, g: 0.001, l: 1, ml: 0.001, stk: 1 };

export const PRICE_TYPE_LABELS = {
  regular: "Vanlig pris",
  offer: "Kampanjepris",
  member: "Medlemspris",
  multiprice: "Flerpakningstilbud",
  deposit: "Pant",
};

export function formatKr(value, decimals = 2) {
  if (value == null || Number.isNaN(Number(value))) return "–";
  return (
    Number(value).toLocaleString("nb-NO", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + " kr"
  );
}

export function seToNok(sek, rate) {
  if (sek == null || !rate) return null;
  return sek * (rate / 100);
}

export function effectivePriceNok(obs, country, rate) {
  if (!obs || obs.price == null) return null;
  if (country === "SE") return seToNok(obs.price, rate);
  return Number(obs.price);
}

export function unitPriceText(obs) {
  if (!obs || obs.unit_price == null) return null;
  const unit = obs.unit_price_unit || "";
  const val = Number(obs.unit_price).toLocaleString("nb-NO", { maximumFractionDigits: 2 });
  return `${val} kr/${unit}`;
}

export function priceStatus(obs) {
  if (!obs) return null;
  if (obs.is_demo) {
    return { label: "Eksempeldata", tone: "amber", description: "Ikke ekte butikkpris" };
  }
  if (obs.confirmed_at) {
    const age = Date.now() - new Date(obs.confirmed_at).getTime();
    if (age > 7 * 24 * 3600 * 1000) {
      return { label: "Eldre pris", tone: "slate", description: "Prisen er ikke nylig bekreftet" };
    }
    return { label: "Ekte pris", tone: "green", description: "Bekreftet nylig" };
  }
  return { label: "Ukjent prisstatus", tone: "slate", description: "" };
}

export function bestPrice(observations, country) {
  const candidates = (observations || []).filter(
    (o) => o.is_current && o.store_country === country && o.price != null
  );
  if (!candidates.length) return null;
  return candidates.reduce((best, o) => (best == null || o.price < best.price ? o : best), null);
}

export function fmtDate(d) {
  if (!d) return "–";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "–";
  return dt.toLocaleDateString("nb-NO", { day: "numeric", month: "short", year: "numeric" });
}

export function packageText(product) {
  if (product?.package_label) return product.package_label;
  if (product?.quantity != null && product?.unit) return `${product.quantity} ${product.unit}`;
  return null;
}