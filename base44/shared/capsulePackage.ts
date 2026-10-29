// MENYs antall × vekt kan være en pakkebetegnelse. Mellomrom og x/×
// er aldri dokumentasjon for nettoinnhold; bruk eksplisitt nettovekt.
export function resolveCapsuleAmount(size, unit, count, hay, extra, mode) {
  const context = `${hay} ${extra.description || ""} ${extra.category || ""} ${extra.url || ""}`;
  if (!/kaps|tablett/i.test(context) || !["g", "kg"].includes(unit) || !(count > 1)) return null;
  const uncertain = () => ({ quantity: null, unit: null, pack_count: null, package_label: null, package_uncertain: true });
  const grams = (value, u) => u.toLowerCase() === "kg" ? value * 1000 : value;
  const same = (a, b) => Math.abs(a - b) < 0.000001;
  const documented = [...`${hay} ${extra.description || ""}`.matchAll(/(?:nettovekt|netto(?:mengde)?)\s*[:\s–-]*(\d+[.,]?\d*)\s*(kg|g)\b/gi)]
    .map((m) => grams(Number(m[1].replace(",", ".")), m[2]));
  if (documented.some((n) => !(n > 0) || !same(n, documented[0]))) return uncertain();
  const net = documented[0];
  const stated = grams(size, unit);
  const total = stated * count;
  const meny = /^https:\/\/(?:www\.)?meny\.no\//i.test(extra.url || "") || /\bhos MENY\b/i.test(hay);
  const label = (n) => `${String(n).replace(".", ",")} ${unit}`;
  const multiplied = () => ({ quantity: Number((size * count).toPrecision(12)), unit, pack_count: count, package_label: `${count} × ${label(size)}` });
  if (mode !== "stkWeight" && net != null && same(net, total)) return multiplied();
  if (net != null && same(net, stated)) return { quantity: size, unit, pack_count: count, package_label: `${count} stk · ${label(size)}` };
  if (net != null || meny || mode === "stkWeight") return uncertain();
  // Et vanlig multiplikasjonsuttrykk uten den kjente MENY-tvetydigheten.
  return multiplied();
}