import { campaignStatus, freshnessStatus, seToNok, rateStatus } from "./pricing.js";

// Kontrollerte par er en administrativ forhåndsvisning. Prisene er ekte lagrede
// rader, men et besparelsestall skal aldri bygge på en pris som ikke gjelder i
// dag. Derfor gjenbrukes den felles gyldighetsregelen (campaignStatus) før noe
// velges eller regnes ut, og ferskheten følger med videre til visningen.

// Velger én vanlig pris for en vare. En utløpt, framtidig eller inaktiv pris er
// ikke et kandidat i det hele tatt.
export function pickControlledPrice(observations, productId, prefer) {
  const list = (observations || []).filter(
    (o) =>
      o.product_id === productId &&
      !o.is_demo &&
      o.price_type === "regular" &&
      campaignStatus(o) === "active",
  );
  return list.find((x) => x.source === prefer) || list[0] || null;
}

// Bygger radene for de manuelt kontrollerte parene. `kr`/`pct` er null når en
// av prisene ikke kan brukes som en aktuell pris, slik at et gammelt eller
// ubrukelig grunnlag aldri presenteres som dagens besparelse.
export function buildControlledPairRows(
  matches,
  productsById,
  observations,
  storeById,
  rate,
  { prefix = "Kontrollert par" } = {},
) {
  const rows = [];
  for (const match of matches || []) {
    if (!String(match.notes || "").startsWith(prefix)) continue;
    const noP = productsById[match.no_product_id];
    const seP = productsById[match.se_product_id];
    if (!noP || !seP || noP.is_demo || seP.is_demo) continue;
    const noObs = pickControlledPrice(observations, match.no_product_id, "meny");
    const seObs = pickControlledPrice(observations, match.se_product_id, "primat");
    if (!noObs || !seObs) continue;
    const noFresh = freshnessStatus(noObs);
    const seFresh = freshnessStatus(seObs);
    const usable = ["fresh", "guided"].includes(noFresh.key) && ["fresh", "guided"].includes(seFresh.key);
    const guided = noFresh.key === "guided" || seFresh.key === "guided" || rateStatus(rate).key === "guided";
    // Valutavakten: uten dokumentert kursdato blir det ingen omregning.
    const nok = seToNok(seObs.price, rate);
    const kr = usable && nok != null ? noObs.price - nok : null;
    const pct =
      kr != null && noObs.price > 0
        ? Math.round((1 - nok / noObs.price) * 100)
        : null;
    rows.push({
      match,
      noP,
      seP,
      noObs,
      seObs,
      nok,
      kr,
      pct,
      usable,
      guided,
      noFresh,
      seFresh,
      store: storeById[seObs.store_id] || null,
    });
  }
  return rows;
}