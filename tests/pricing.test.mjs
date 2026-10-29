import test from "node:test";
import assert from "node:assert/strict";
import {
  campaignStatus,
  perPackagePrice,
  bundlePrice,
} from "../base44/shared/pricePolicy.js";
import {
  priceInfo,
  comparePair,
  packagesNeeded,
  freshnessStatus,
  packageCost,
  seToNok,
  pickPrice,
  comparisonFreshness,
} from "../src/lib/pricing.js";
import { buildShoppingRows } from "../src/lib/shopping.js";
import { rateRow } from "./helpers.mjs";
const current = {
  id: "obs",
  store_id: "shop",
  price: 30,
  store_country: "SE",
  source: "primat",
  price_type: "regular",
  is_current: true,
  confirmed_at: new Date().toISOString(),
};

test("Primat per-unit multiprice is not divided twice, including existing rows", () => {
  const obs = {
    ...current,
    price: 7,
    price_type: "multiprice",
    min_packages: 5,
  };
  assert.equal(perPackagePrice(obs), 7);
  assert.equal(bundlePrice(obs), 35);
  assert.equal(priceInfo([obs], "SE", { packages: 1, rate: rateRow(100) }).nok, null);
  assert.equal(priceInfo([obs], "SE", { packages: 5, rate: rateRow(100) }).nok * 5, 35);
});
test("bundle totals, leftovers, membership and purchase limits are respected", () => {
  const multi = {
    ...current,
    price: 45,
    price_basis: "bundle",
    min_packages: 3,
    price_type: "multiprice",
  };
  assert.equal(packageCost(multi, 3), 45);
  assert.equal(packageCost(multi, 4), null);
  assert.equal(packageCost(multi, 4, current), 75);
  assert.equal(packageCost(multi, 4, { ...current, store_id: "other" }), null);
  assert.equal(packageCost({ ...multi, max_packages: 3 }, 6), null);
  assert.equal(packageCost({ ...current, membership_required: true }, 1), null);
});
test("offers can be browsed without silently applying their conditions to savings", () => {
  const obs = { ...current, price_type: "member" };
  const info = priceInfo([obs], "SE", { rate: rateRow(94) });
  assert.equal(info.obs, null);
  assert.equal(info.preview.id, obs.id);
  assert.equal(info.nok, null);
});
test("date-only validity ends at Swedish midnight, including DST transition", () => {
  const obs = { ...current, valid_until: "2026-10-25" };
  assert.equal(campaignStatus(obs, "2026-10-25T22:59:59Z"), "active");
  assert.equal(campaignStatus(obs, "2026-10-25T23:00:00Z"), "expired");
  assert.equal(
    campaignStatus(
      { ...obs, valid_from: "2026-10-26" },
      "2026-10-25T12:00:00Z",
    ),
    "upcoming",
  );
  assert.equal(campaignStatus({ ...obs, valid_until: "invalid" }), "invalid");
});
test("fetch date and last changed date do not masquerade as confirmed freshness", () => {
  assert.equal(
    freshnessStatus({
      ...current,
      confirmed_at: null,
      changed_at: new Date().toISOString(),
      fetched_at: new Date().toISOString(),
    }).key,
    "missing",
  );
  assert.equal(
    freshnessStatus({ ...current, changed_at: "2020-01-01" }).key,
    "fresh",
  );
  assert.equal(
    priceInfo([{ ...current, valid_until: "2020-01-01" }], "SE", { rate: rateRow(100) })
      .obs,
    null,
  );
});
test("normalizes units and refuses missing rates or incompatible dimensions", () => {
  const se = priceInfo([current], "SE", { rate: rateRow(100) });
  const no = priceInfo([{ ...current, store_country: "NO", price: 50 }], "NO");
  const equal = comparePair(no, se, {
    noSize: { qty: 1000, unit: "g" },
    seSize: { qty: 1, unit: "kg" },
  });
  // Begge sider er 1 kg: forskjellen er per kg.
  assert.equal(equal.savingKr, 20);
  assert.equal(equal.unit, "kg");
  const half = comparePair(no, se, {
    noSize: { qty: 500, unit: "g" },
    seSize: { qty: 1, unit: "kg" },
  });
  // 500 g til 50 kr er 100 kr/kg mot 30 kr/kg – forskjellen er per kg, ikke
  // per halv pakke.
  assert.equal(half.savingKr, 70);
  assert.equal(half.basisLabel, "per kg");
  assert.equal(
    comparePair(no, se, {
      noSize: { qty: 1, unit: "l" },
      seSize: { qty: 1, unit: "kg" },
    }).status,
    "incompatible",
  );
  assert.equal(
    comparePair(no, priceInfo([current], "SE"), {
      noSize: { qty: 1, unit: "kg" },
      seSize: { qty: 1, unit: "kg" },
    }).status,
    "missing",
  );
  assert.equal(seToNok(20, -1), null);
});
test("shopping list rounds whole packages and permits fractional weighed goods only", () => {
  assert.equal(
    packagesNeeded({ qty: 1, unit: "kg" }, { quantity: 600, unit: "g" }),
    2,
  );
  assert.equal(
    packagesNeeded({ qty: 1, unit: "l" }, { quantity: 600, unit: "g" }),
    null,
  );
  assert.equal(
    packagesNeeded(
      { qty: 0.3, unit: "kg" },
      { quantity: 1, unit: "kg", sold_by_weight: true },
    ),
    0.3,
  );
  assert.equal(packageCost({ ...current, price_basis: "unit" }, 0.3), 9);
  assert.equal(packageCost(current, 0.3), null);
});
test("private Norwegian references work without creating public product matches", () => {
  const product = { id: "se", country: "SE", quantity: 500, unit: "g" };
  const item = {
    id: "item",
    product_id: "se",
    quantity: 2,
    personal_no_price: 50,
    personal_no_price_recorded_at: new Date().toISOString(),
  };
  const [row] = buildShoppingRows(
    [item],
    { se: product },
    { se: [current] },
    {},
    rateRow(100),
  );
  assert.equal(row.noCost, 100);
  assert.equal(row.seCost, 60);
  assert.equal(row.personal, true);
  assert.equal(row.cmp.status, "ok");
  const [unmatched] = buildShoppingRows(
    [{ ...item, personal_no_price: null }],
    { se: product },
    { se: [current] },
    {},
    rateRow(100),
  );
  assert.equal(unmatched.noCost, null);
  assert.equal(unmatched.seCost, 60);
  assert.equal(unmatched.cmp.status, "missing");
});

test("guided pairs (8-30 days) show numbers but are never confirmed savings", () => {
  const now = Date.now();
  const size = { noSize: { qty: 1, unit: "kg" }, seSize: { qty: 1000, unit: "g" } };
  const se = priceInfo([current], "SE", { rate: rateRow(100) });
  const guidedNo = priceInfo(
    [
      {
        ...current,
        store_country: "NO",
        price: 50,
        confirmed_at: new Date(now - 20 * 86400000).toISOString(),
      },
    ],
    "NO",
  );
  const guided = comparePair(guidedNo, se, size);
  assert.equal(guided.status, "guided");
  assert.equal(guided.freshness?.key, "guided");
  assert.equal(guided.savingKr, 20);
  const freshNo = priceInfo(
    [{ ...current, store_country: "NO", price: 50 }],
    "NO",
  );
  const ok = comparePair(freshNo, se, size);
  assert.equal(ok.status, "ok");
  assert.equal(ok.freshness?.key, "fresh");
  assert.equal(ok.savingKr, 20);
  assert.equal(freshnessStatus({
    ...current,
    confirmed_at: new Date(now - 40 * 86400000).toISOString(),
  }).key, "missing");
  assert.equal(freshnessStatus({
    ...current,
    confirmed_at: new Date(now + 60 * 60000).toISOString(),
  }).key, "missing");
  assert.equal(freshnessStatus({
    ...current,
    confirmed_at: new Date(now - 9 * 86400000).toISOString(),
  }).key, "guided");
});

test("a cheaper guided price never displaces a fresh price in confirmed savings", () => {
  const now = Date.now();
  const freshObs = {
    ...current,
    id: "obs-fresh",
    store_id: "shop-fresh",
    store_country: "NO",
    price: 50,
    currency: "NOK",
  };
  const guidedCheaper = {
    ...current,
    id: "obs-guided",
    store_id: "shop-guided",
    store_country: "NO",
    price: 30,
    currency: "NOK",
    confirmed_at: new Date(now - 20 * 86400000).toISOString(),
  };
  const picks = pickPrice([freshObs, guidedCheaper], "NO");
  assert.equal(picks.base.id, "obs-fresh");
  assert.equal(picks.total, 50);
  assert.equal(picks.guidedAlt.id, "obs-guided");
  // Uten fersk pris forblir veiledende valgbar, som eget grunnlag.
  const onlyGuided = pickPrice([guidedCheaper], "NO");
  assert.equal(onlyGuided.base.id, "obs-guided");
  assert.equal(onlyGuided.guidedAlt, null);
  // Sammenligning av fersk norsk pris mot fersk svensk pris forblir ok,
  // selv om en veiledende norsk pris var billigere.
  const seFresh = priceInfo([current], "SE", { rate: rateRow(100) });
  const noFresh = priceInfo([freshObs], "NO");
  const ok = comparePair(noFresh, seFresh, {
    noSize: { qty: 1, unit: "kg" },
    seSize: { qty: 1000, unit: "g" },
  });
  assert.equal(ok.status, "ok");
  assert.equal(ok.savingKr, 20);
});

test("comparisonFreshness picks the actually oldest control time on whole-day ties", () => {
  const now = Date.now();
  const newerNo = {
    ...current,
    confirmed_at: new Date(now - 2.1 * 86400000).toISOString(),
  };
  const olderSe = {
    ...current,
    confirmed_at: new Date(now - 2.9 * 86400000).toISOString(),
  };
  const cmp = comparisonFreshness(newerNo, olderSe, now);
  assert.equal(cmp.key, "fresh");
  assert.equal(cmp.oldest_age_days, 2);
  assert.equal(new Date(cmp.oldest_at).getTime(), Date.parse(olderSe.confirmed_at));
  // Reversert rekkefølge gir samme eldste kontrolltid.
  const cmpReversed = comparisonFreshness(olderSe, newerNo, now);
  assert.equal(
    new Date(cmpReversed.oldest_at).getTime(),
    Date.parse(olderSe.confirmed_at),
  );
});

test("fuel savings point to the correct country and never turn a missing price into zero", async () => {
  const { fuelDifferenceText } = await import("../src/lib/pricing.js");
  assert.match(fuelDifferenceText(1000, 800), /200,00 kr lavere i Sverige/);
  assert.match(fuelDifferenceText(800, 1000), /200,00 kr dyrere/);
  assert.equal(fuelDifferenceText(800, 800), "Samme beregnede pris");
  assert.equal(fuelDifferenceText(null, 800), "Prisgrunnlag mangler");
});

test("a fresh multi-buy keeps an older single price for the remainder, but is never confirmed fresh", () => {
  const day = 86400000;
  const recent = new Date(Date.now() - 1 * day).toISOString();
  const older = new Date(Date.now() - 20 * day).toISOString();
  const bundle = {
    id: "multi",
    store_id: "willys",
    store_name: "Willys",
    store_country: "SE",
    source: "store_offers",
    channel: "store",
    price_type: "multiprice",
    price_basis: "bundle",
    min_packages: 3,
    price: 30,
    currency: "SEK",
    is_current: true,
    confirmed_at: recent,
    valid_until: "2030-01-01",
    location_verified: true,
  };
  const single = {
    id: "single",
    store_id: "willys",
    store_name: "Willys",
    store_country: "SE",
    source: "primat",
    channel: "store",
    price_type: "regular",
    price: 12,
    currency: "SEK",
    is_current: true,
    confirmed_at: older,
    location_verified: true,
  };
  // 4 pakker = 3 for 30 + 1 à 12 fra samme butikk.
  assert.equal(packageCost(bundle, 4, single), 42);
  const pick = pickPrice([bundle, single], "SE", { packages: 4 });
  assert.equal(pick.total, 42);
  assert.equal(pick.base.id, "multi");
  assert.equal(pick.parts.length, 2);
  // Eldste ledd avgjør: totalen er veiledende, aldri bekreftet fersk.
  assert.equal(pick.freshness.key, "guided");
  assert.notEqual(pick.freshness.key, "fresh");
  // En stykkpris i en annen butikk kan ikke prissette resten.
  assert.equal(packageCost(bundle, 4, { ...single, store_id: "ica" }), null);
});

test("future offers are never used as an active price", () => {
  const now = Date.now();
  const tomorrow = new Date(now + 86400000).toISOString().slice(0, 10);
  const future = {
    id: "future",
    store_id: "willys",
    store_name: "Willys",
    store_country: "SE",
    source: "store_offers",
    channel: "store",
    price_type: "offer",
    price: 9.9,
    currency: "SEK",
    is_current: true,
    confirmed_at: new Date(now - 3600000).toISOString(),
    valid_from: tomorrow,
    valid_until: "2030-01-01",
  };
  assert.equal(campaignStatus(future, now), "upcoming");
  assert.equal(freshnessStatus(future, now).key, "missing");
  const regular = {
    ...current,
    id: "regular",
    price: 25,
    confirmed_at: new Date(now - 3600000).toISOString(),
  };
  const pick = pickPrice([future, regular], "SE", { packages: 1 });
  assert.equal(pick.base.id, "regular");
  assert.equal(pick.preview.id, "regular");
  assert.equal(pick.total, 25);
});