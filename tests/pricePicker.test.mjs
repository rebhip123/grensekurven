import test from "node:test";
import assert from "node:assert/strict";
import {
  comparePair,
  offerAlternative,
  pickPrice,
  priceInfo,
} from "../src/lib/pricing.js";
import {
  buildCard,
  sidePrices,
} from "../src/lib/comparisonPreview.js";
import { homeCardView } from "../src/lib/frontPageComparisons.js";
import { buildCatalogRows } from "../src/lib/catalog.js";
import { buildShoppingRows, savingTotals } from "../src/lib/shopping.js";

const DAY = 86400000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();
const dateIn = (days) =>
  new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

// Kurs 100 gjør SEK 1:1 med NOK, så regnestykket kan leses direkte.
const RATE = { rate: 100, rate_date: "2026-10-29" };
const SIZES = {
  noSize: { qty: 1, unit: "kg" },
  seSize: { qty: 1, unit: "kg" },
};

const NO = {
  id: "no",
  name: "Testvare",
  brand: "Test",
  country: "NO",
  source: "meny",
  quantity: 1,
  unit: "kg",
  package_label: "1 kg",
  package_uncertain: false,
};
const SE = {
  id: "se",
  name: "Testvara",
  brand: "Test",
  country: "SE",
  source: "primat",
  quantity: 1,
  unit: "kg",
  package_label: "1 kg",
  package_uncertain: false,
};
const MATCH = {
  id: "m1",
  no_product_id: "no",
  se_product_id: "se",
  status: "approved",
};

const obs = (over) => ({
  is_current: true,
  confirmed_at: daysAgo(1),
  price_type: "regular",
  channel: "store",
  ...over,
});

const noRegular = obs({
  id: "no-reg",
  product_id: "no",
  store_id: "meny",
  store_name: "MENY",
  store_country: "NO",
  source: "meny",
  price: 100,
  currency: "NOK",
});
const seRegular = obs({
  id: "se-reg",
  product_id: "se",
  store_id: "willys",
  store_name: "Willys",
  store_country: "SE",
  source: "primat",
  price: 50,
  currency: "SEK",
});
const noOffer = obs({
  id: "no-offer",
  product_id: "no",
  store_id: "kiwi",
  store_name: "Kiwi",
  store_country: "NO",
  source: "store_offers",
  price_type: "offer",
  price: 80,
  currency: "NOK",
  valid_until: dateIn(3),
});

// Regresjonen fra arbeidsrunden: 1 kg, fersk norsk ordinærpris 100,
// norsk tilbudspris 80 og svensk ordinærpris 50 SEK.
const regressionObs = [noRegular, noOffer, seRegular];

test("regresjon: ordinær pris er grunnlaget i den felles prisvelgeren", () => {
  const picks = pickPrice([noRegular, noOffer], "NO");
  assert.equal(picks.base.id, "no-reg");
  assert.equal(picks.basis, "regular");
  assert.equal(picks.total, 100);
  assert.equal(picks.offerAlt.id, "no-offer");

  const info = priceInfo([noRegular, noOffer], "NO");
  assert.equal(info.obs.id, "no-reg");
  assert.equal(info.nok, 100);
  assert.equal(info.basis, "regular");
  assert.equal(info.hasRegular, true);
  assert.match(offerAlternative(info), /Tilbud 80,00 NOK/);
  assert.match(offerAlternative(info), /hos Kiwi/);
  assert.match(offerAlternative(info), /20,00 NOK under ordinærpris/);
  assert.match(offerAlternative(info), /ikke i beregningen/);
});

test("regresjon: forsiden bruker 100 mot 50 – ikke tilbudet på 80", () => {
  const card = buildCard(
    { match_id: "m1", title: "Test" },
    MATCH,
    { no: NO, se: SE },
    regressionObs,
    RATE,
  );
  const view = homeCardView(card);
  assert.equal(card.price.status, "confirmed");
  assert.equal(card.noSide.primary.obs.price, 100);
  assert.equal(card.seSide.primary.obs.price, 50);
  assert.equal(view.no.nok, 100);
  assert.equal(view.se.nok, 50);
  assert.equal(view.saving.kr, 50);
  assert.equal(view.saving.pct, 50);
  assert.match(
    view.diffText,
    /Ca\. 50,00 kr lavere per kg i Sverige · 50 %$/,
  );
  // Det norske tilbudet vises som alternativ, ikke som grunnlag.
  assert.match(view.no.alternative, /Tilbud 80,00 NOK/);
});

test("regresjon: søket bruker samme grunnlag og viser tilbudet som alternativ", () => {
  const [row] = buildCatalogRows({
    items: [NO],
    observations: [noRegular, noOffer],
    related_products: [SE],
    related_observations: [seRegular],
    matches: [MATCH],
    rate: RATE,
  });
  assert.equal(row.display.id, "no-reg");
  assert.match(row.priceText, /^100,00 NOK$/);
  assert.equal(row.saving.kr, 50);
  assert.equal(row.saving.pct, 50);
  assert.match(row.savingText, /50,00 kr lavere per kg i Sverige · 50 %/);
  assert.match(row.offerText, /Tilbud 80,00 NOK/);
});

test("regresjon: produktsiden bruker samme grunnlag og viser tilbudet", () => {
  const noInfo = priceInfo([noRegular, noOffer], "NO");
  const seInfo = priceInfo([seRegular], "SE", { rate: RATE.rate });
  const comparison = comparePair(noInfo, seInfo, SIZES);
  assert.equal(comparison.status, "ok");
  assert.equal(comparison.unit, "kg");
  assert.equal(comparison.savingKr, 50);
  assert.equal(comparison.savingPct, 50);
  assert.match(offerAlternative(noInfo), /Tilbud 80,00 NOK/);
  assert.equal(offerAlternative(seInfo), null);
});

test("regresjon: handlelisten bruker samme grunnlag og summerer 50 kroner", () => {
  const rows = buildShoppingRows(
    [{ id: "i1", product_id: "no", quantity: 1 }],
    { no: NO, se: SE },
    { no: [noRegular, noOffer], se: [seRegular] },
    { no: MATCH, se: MATCH },
    RATE,
  );
  const [row] = rows;
  assert.equal(row.cmp.status, "ok");
  assert.equal(row.noReferenceCost, 100);
  assert.equal(row.seReferenceCost, 50);
  assert.equal(row.savingSame, 50);
  assert.equal(row.savingPct, 50);
  assert.match(row.noOfferAlt, /Tilbud 80,00 NOK/);
  assert.equal(savingTotals(rows).saving, 50);
});

test("ferskt tilbud slår veiledende ordinærpris, og merkes som tilbud", () => {
  const guidedRegular = obs({
    ...noRegular,
    id: "no-guided",
    store_id: "extra",
    store_name: "Extra",
    confirmed_at: daysAgo(20),
    price: 90,
  });
  const picks = pickPrice([guidedRegular, noOffer], "NO");
  assert.equal(picks.base.id, "no-offer");
  assert.equal(picks.basis, "offer");
  assert.equal(picks.offerAlt, null);
  assert.equal(picks.guidedAlt.id, "no-guided");

  const card = buildCard(
    { match_id: "m1", title: "Test" },
    MATCH,
    { no: NO, se: SE },
    [guidedRegular, noOffer, seRegular],
    RATE,
  );
  assert.equal(card.price.status, "confirmed");
  // Den ferske tilbudsprisen er grunnlaget, den veiledende ordinærprisen er
  // bare et alternativ.
  assert.equal(card.noSide.primary.obs.id, "no-offer");
  assert.match(card.noSide.primary.label, /Tilbud/);
  assert.equal(card.noSide.info.guidedAlt.id, "no-guided");
  assert.equal(
    card.noSide.alternatives.some((alt) => alt.obs.id === "no-guided"),
    true,
  );
});

test("utgått tilbud brukes aldri – verken som grunnlag eller alternativ", () => {
  const expired = { ...noOffer, id: "no-expired", valid_until: dateIn(-1) };
  const picks = pickPrice([noRegular, expired], "NO");
  assert.equal(picks.base.id, "no-reg");
  assert.equal(picks.offerAlt, null);
  const info = priceInfo([noRegular, expired], "NO");
  assert.equal(offerAlternative(info), null);
});

test("medlemspris er aldri et grunnlag, men vises med vilkåret sitt", () => {
  const member = obs({
    ...seRegular,
    id: "se-member",
    price_type: "member",
    membership_required: true,
    price: 40,
  });
  const info = priceInfo([member], "SE", { rate: RATE.rate });
  assert.equal(info.obs, null);
  assert.equal(info.nok, null);
  assert.equal(info.preview.id, "se-member");

  const side = sidePrices([member], "se", "SE");
  assert.equal(side.base, null);
  assert.equal(side.primary.id, "se-member");
  assert.equal(side.conditional, true);

  const card = buildCard(
    { match_id: "m1", title: "Test" },
    MATCH,
    { no: NO, se: SE },
    [noRegular, member],
    RATE,
  );
  assert.equal(card.price.status, "conditional");
  assert.equal(card.price.saving, null);
  assert.match(card.price.blocking.join(" "), /medlemskap/i);
});

test("flerkjøp brukes bare når antallet faktisk oppfyller vilkåret", () => {
  const multi = obs({
    ...seRegular,
    id: "se-multi",
    price_type: "multiprice",
    price_basis: "bundle",
    min_packages: 3,
    price: 30,
  });
  // Én pakke oppfyller ikke «3 for 30».
  assert.equal(priceInfo([multi], "SE", { rate: RATE.rate }).obs, null);
  const three = priceInfo([multi], "SE", { rate: RATE.rate, packages: 3 });
  assert.equal(three.obs.id, "se-multi");
  assert.equal(three.nok, 10);
  // Maksantall og utløpsdato kontrolleres som før.
  const capped = priceInfo(
    [{ ...multi, max_packages: 2 }],
    "SE",
    { rate: RATE.rate, packages: 3 },
  );
  assert.equal(capped.obs, null);
  const expired = priceInfo(
    [{ ...multi, valid_until: dateIn(-1) }],
    "SE",
    { rate: RATE.rate, packages: 3 },
  );
  assert.equal(expired.obs, null);
  // Finnes en ordinær pris, er den grunnlaget – også når flerkjøpet er billigere.
  const regular = obs({
    ...seRegular,
    id: "se-single",
    store_id: "willys",
    price: 12,
  });
  const picks = pickPrice([multi, regular], "SE", { packages: 3 });
  assert.equal(picks.base.id, "se-single");
  assert.equal(picks.basis, "regular");
  assert.equal(picks.total, 36);
});

// Regresjon fra GitHub-kontrollen: prisvelgeren avviser en norsk pris som står
// i SEK, men reserveprisen ble likevel regnet med og ga en «bekreftet»
// prisforskjell på forsiden.
const foreignNo = obs({
  id: "no-sek",
  product_id: "no",
  store_id: "meny",
  store_name: "MENY",
  store_country: "NO",
  source: "meny",
  price: 40,
  currency: "SEK",
});

test("regresjon: norsk pris i feil valuta gir ingen beregnet besparelse", () => {
  const side = sidePrices([foreignNo], "no", "NO");
  assert.equal(side.base, null);
  assert.equal(side.primary.id, "no-sek");

  const card = buildCard(
    { match_id: "m1", title: "Test" },
    MATCH,
    { no: NO, se: SE },
    [foreignNo, seRegular],
    RATE,
  );
  const view = homeCardView(card);
  assert.equal(card.price.status, "blocked");
  assert.equal(card.price.saving, null);
  assert.equal(card.ready, false);
  assert.match(card.price.blocking.join(" "), /norsk pris står i SEK/);
  assert.match(card.price.blocking.join(" "), /forventet NOK/);
  // Reserveprisen vises i sin egen valuta, uten omregning og uten beløp.
  assert.equal(view.no.nok, null);
  assert.match(view.no.amountText, /40,00 SEK/);
  assert.equal(view.diffText, null);
  assert.equal(view.saving, null);
  assert.doesNotMatch(JSON.stringify(card.price), /pct/);
});

test("regresjon: gyldig pris ved siden av valutafeilen er fortsatt grunnlaget", () => {
  const card = buildCard(
    { match_id: "m1", title: "Test" },
    MATCH,
    { no: NO, se: SE },
    [foreignNo, noRegular, seRegular],
    RATE,
  );
  assert.equal(card.price.status, "confirmed");
  assert.equal(card.noSide.base.obs.id, "no-reg");
  assert.equal(card.price.saving.kr, 50);
  assert.equal(card.price.saving.pct, 50);
});

test("regresjon: samme valutafeil gir ingen besparelse i søket, på produktsiden eller i handlelisten", () => {
  const noInfo = priceInfo([foreignNo], "NO");
  const seInfo = priceInfo([seRegular], "SE", { rate: RATE.rate });
  assert.equal(noInfo.obs, null);
  assert.equal(noInfo.nok, null);
  const comparison = comparePair(noInfo, seInfo, SIZES);
  assert.equal(comparison.status, "missing");
  assert.equal(comparison.savingKr, undefined);

  const [row] = buildCatalogRows({
    items: [NO],
    observations: [foreignNo],
    related_products: [SE],
    related_observations: [seRegular],
    matches: [MATCH],
    rate: RATE,
  });
  assert.equal(row.display, null);
  assert.equal(row.saving, null);
  assert.equal(row.savingText, null);
  assert.equal(row.status, "missing");

  const [shopRow] = buildShoppingRows(
    [{ id: "i1", product_id: "no", quantity: 1 }],
    { no: NO, se: SE },
    { no: [foreignNo], se: [seRegular] },
    { no: MATCH, se: MATCH },
    RATE,
  );
  assert.equal(shopRow.cmp.status, "missing");
  assert.equal(shopRow.noReferenceCost, null);
  assert.equal(shopRow.savingSame, null);
  assert.equal(savingTotals([shopRow]).saving, null);
});