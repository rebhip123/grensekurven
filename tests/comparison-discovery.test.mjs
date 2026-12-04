import test from "node:test";
import assert from "node:assert/strict";
import { filterCards, priceScope, matchesQuery } from "../src/lib/comparisonFilters.js";

const card = (channel, locationVerified, status = "confirmed") => ({
  title: "Kaffe",
  noSide: { product: { name: "Löfbergs kaffe", brand: "Löfbergs", category: "coffee", package_label: "450 g" } },
  seSide: { product: { name: "Mellanrost", brand: "Löfbergs", variant_description: "Mellanrost filterkaffe" },
    primary: { channel, locationVerified, store: "Nordby" } },
  price: { status },
});

test("bare fysisk stedfestet pris regnes som butikkpris", () => {
  assert.equal(priceScope(card("store", true)), "local");
  assert.equal(priceScope(card("store", false)), "reference");
  assert.equal(priceScope(card("online", true)), "online");
  assert.equal(priceScope(card(null, true)), "reference");
});

test("butikkfilter utelukker nettpris og uverifisert kjedereferanse", () => {
  const local = card("store", true);
  assert.deepEqual(filterCards([local, card("online", true), card("store", false)], { scope: "local" }), [local]);
});

test("søk finner merke, pakning og svensk variant uavhengig av aksent", () => {
  assert.equal(matchesQuery(card("store", true), "lofbergs 450 mellanrost"), true);
  assert.equal(matchesQuery(card("store", true), "espresso"), false);
});

test("bekreftet filter fjerner veiledende og betingede priser", () => {
  const local = card("store", true);
  assert.deepEqual(filterCards([local, card("store", true, "guided"), card("store", true, "conditional")], { confirmedOnly: true }), [local]);
});

test("kombinerer nye og eksisterende filtre uten å endre standardutvalget", () => {
  const local = card("store", true);
  const online = card("online", true);
  const cards = [local, online];
  assert.deepEqual(filterCards(cards), cards);
  assert.deepEqual(filterCards(cards, { category: "Kaffe og te", store: "Nordby", scope: "local", query: "mellanrost", confirmedOnly: true }), [local]);
  assert.deepEqual(filterCards(cards, { category: "Baby og barn" }), []);
});
