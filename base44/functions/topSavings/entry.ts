import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import {
  perPackagePrice,
  isActivePrice,
  freshnessStatus,
  controlTime,
  convertSekToNok,
  rateGuard,
} from "../../shared/pricePolicy.js";

const UNIT_FAMILY = {
  kg: "kg",
  g: "kg",
  l: "l",
  liter: "l",
  cl: "l",
  ml: "l",
  stk: "stk",
  st: "stk",
};

const UNIT_SUBFACTOR = { g: 0.001, cl: 0.01, ml: 0.001 };

function baseUnit(product) {
  const raw = String(product?.unit || "").toLowerCase();
  const qty = Number(product?.quantity);
  const unit = UNIT_FAMILY[raw];
  if (!unit || !Number.isFinite(qty) || qty <= 0) return null;
  const sub = UNIT_SUBFACTOR[raw] || 1;
  return { qty: qty * sub, unit };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // Offentlig forsidevisning: kun godkjente match og valutakurs leses,
    // ingen private data er involvert.
    const body = await req.json().catch(() => ({}));
    const limit = Math.max(1, Math.min(6, Number(body?.limit) || 4));
    const now = Date.now();

    const matchPage = await base44.entities.ProductMatches.filter(
      { status: "approved" },
      { limit: 100 },
    );
    const matches = (matchPage.items || []).filter(
      (m) => m.no_product_id && m.se_product_id,
    );
    const ratePage = await base44.entities.ExchangeRates.filter(
      { currency: "SEK" },
      { sort: "-rate_date", limit: 1 },
    );
    const rate = ratePage.items?.[0] || null;
    // Samme valutavakt som frontend: kursen må ha dokumentert kursdato og være
    // 0–7 kalenderdager gammel for å kunne inngå i en bekreftet besparelse.
    // En veiledende eller ubrukelig kurs gir ingen omregning.
    const guard = rateGuard(rate, new Date(now));
    if (!matches.length || guard.key !== "valid")
      return Response.json({ items: [], rate, rate_key: guard.key });

    const ids = [
      ...new Set(
        matches.flatMap((m) => [m.no_product_id, m.se_product_id]),
      ),
    ];
    const [productPage, obsPage] = await Promise.all([
      base44.entities.Products.filter({ id: { $in: ids } }, { limit: 120 }),
      base44.entities.PriceObservations.filter(
        { product_id: { $in: ids }, is_current: true },
        { limit: 400 },
      ),
    ]);
    const products = new Map((productPage.items || []).map((p) => [p.id, p]));
    const grouped = {};
    for (const obs of obsPage.items || []) (grouped[obs.product_id] ||= []).push(obs);

    // Kun priser nylig kontrollert (confirmed_at 0–7 dager) inngår i de
    // største prisforskjellene. Eksempeldata, veiledende (8–30 dager), manglende
    // /ugyldig/framtidig kontrolltid og utgåtte tilbud er aldri med.
    const usable = (obs) => {
      if (!isActivePrice(obs, now)) return null;
      if (obs.membership_required || obs.price_type === "member") return null;
      if (obs.is_demo) return null;
      if (freshnessStatus(obs, now).key !== "fresh") return null;
      return obs;
    };
    const cheapest = (list, country) => {
      const candidates = (list || [])
        .map(usable)
        .filter(
          (obs) =>
            obs &&
            obs.store_country === country &&
            (!obs.currency || obs.currency === (country === "SE" ? "SEK" : "NOK")),
        );
      if (!candidates.length) return null;
      return candidates.sort(
        (a, b) => Number(perPackagePrice(a)) - Number(perPackagePrice(b)),
      )[0];
    };

    const rows = [];
    for (const match of matches) {
      const no = products.get(match.no_product_id);
      const se = products.get(match.se_product_id);
      if (!no || !se) continue;
      // Eksempelprodukter inngår aldri i listen over reelle besparelser,
      // uansett prisers datoer.
      if (no.is_demo || se.is_demo) continue;
      // Usikker pakningsstørrelse = aldri med i bekreftede besparelser
      if (no.package_uncertain || se.package_uncertain) continue;
      const noBase = baseUnit(no);
      const seBase = baseUnit(se);
      if (!noBase || !seBase || noBase.unit !== seBase.unit) continue;
      const noObs = cheapest(grouped[match.no_product_id], "NO");
      const seObs = cheapest(grouped[match.se_product_id], "SE");
      if (!noObs || !seObs) continue;
      const noPrice = perPackagePrice(noObs);
      const sePrice = perPackagePrice(seObs);
      if (!(noPrice > 0) || !(sePrice > 0)) continue;
      const seNok = convertSekToNok(sePrice, guard, new Date(now));
      if (seNok == null) continue;
      const seEquivalentNok = (seNok * noBase.qty) / seBase.qty;
      const savingKr = noPrice - seEquivalentNok;
      if (!(savingKr > 0)) continue;
      // Forsidens kontrolltid er den ELDSTE gyldige kontrollen av de to.
      const confirmedTimes = [noObs, seObs]
        .map((obs) => controlTime(obs.confirmed_at, now))
        .filter((t) => t != null);
      rows.push({
        match_id: match.id,
        name: se.name,
        brand: se.brand || no.brand || null,
        no_name: no.name,
        se_name: se.name,
        package: no.package_label || (no.quantity != null ? `${no.quantity} ${no.unit}` : null),
        se_package: se.package_label || (se.quantity != null ? `${se.quantity} ${se.unit}` : null),
        same_size: Math.abs(noBase.qty - seBase.qty) < 1e-9,
        unit_family: noBase.unit,
        se_price: sePrice,
        se_currency: seObs.currency || "SEK",
        se_nok: Math.round(seNok * 100) / 100,
        se_store: seObs.store_name || null,
        no_price: noPrice,
        no_currency: noObs.currency || "NOK",
        no_store: noObs.store_name || null,
        saving_kr: Math.round(savingKr * 100) / 100,
        saving_pct: Math.round((1 - seEquivalentNok / noPrice) * 100),
        se_unit_price: seObs.unit_price ?? null,
        se_unit_price_unit: seObs.unit_price_unit || null,
        no_unit_price: noObs.unit_price ?? null,
        no_unit_price_unit: noObs.unit_price_unit || null,
        confirmed_at: confirmedTimes.length
          ? new Date(Math.min(...confirmedTimes)).toISOString()
          : null,
        product_id: se.id,
        demo: !!(no.is_demo || se.is_demo || noObs.is_demo || seObs.is_demo),
      });
    }
    rows.sort(
      (a, b) => b.saving_pct - a.saving_pct || b.saving_kr - a.saving_kr,
    );
    return Response.json({
      items: rows.slice(0, limit),
      rate,
      rate_key: guard.key,
    });
  } catch {
    return Response.json({ error: "Kunne ikke hente besparelser." }, { status: 500 });
  }
}