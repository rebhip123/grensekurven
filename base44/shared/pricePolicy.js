// Date-only campaigns include the entire advertised day in Sweden.
export function stockholmDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
  }).format(new Date(now));
}

export function campaignStatus(obs, now = new Date()) {
  if (!obs || obs.is_current === false) return "inactive";
  for (const [field, direction] of [
    ["valid_from", "start"],
    ["valid_until", "end"],
  ]) {
    const value = obs[field];
    if (!value) continue;
    if (!Number.isFinite(Date.parse(value))) return "invalid";
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const current = dateOnly ? stockholmDate(now) : new Date(now).getTime();
    const boundary = dateOnly ? value : new Date(value).getTime();
    if (direction === "start" && current < boundary) return "upcoming";
    if (direction === "end" && current > boundary) return "expired";
  }
  if (obs.source === "store_offers" && !obs.valid_until) return "invalid";
  return "active";
}

export function perPackagePrice(obs) {
  if (!obs || !Number.isFinite(Number(obs.price)) || Number(obs.price) <= 0)
    return null;
  const quantity = Math.max(1, Number(obs.min_packages) || 1);
  // Primat multiprice is already PER ITEM, also in existing rows without basis.
  const isBundle =
    obs.price_basis === "bundle" ||
    (!obs.price_basis &&
      obs.price_type === "multiprice" &&
      obs.source !== "primat");
  return Number(obs.price) / (isBundle ? quantity : 1);
}

export function bundlePrice(obs) {
  const price = perPackagePrice(obs);
  return price == null
    ? null
    : price * Math.max(1, Number(obs.min_packages) || 1);
}
