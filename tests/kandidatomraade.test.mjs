// Regresjoner for produktområde og hele smaksvarianten. Hver test beskriver en
// feil som den mekaniske katalogkontrollen avdekket: testene feiler på
// 2ee553f og består etter rettelsen. Ingen priser, ingen koblinger, ingen
// skriving – bare motoren.

import test from "node:test";
import assert from "node:assert/strict";
import { finnKandidater } from "../base44/shared/matching/kandidater.js";
import { lesProdukt } from "../base44/shared/matching/egenskaper.js";

const norsk = (over = {}) => ({
  id: "no-1",
  country: "NO",
  name: "",
  brand: null,
  quantity: 500,
  unit: "g",
  ...over,
});

const svensk = (id, name, over = {}) => ({
  id,
  country: "SE",
  name,
  brand: null,
  quantity: 500,
  unit: "g",
  ...over,
});

const kjor = (norskVare, svenske) => finnKandidater({ norsk: norskVare, svenske });
const finn = (utfall, seId) => utfall.forslag.find((f) => f.seId === seId);

// --- Feil 5: produktområde avgjorde ikke før ingrediens ---------------------

// Radene under er de faktiske katalograder: Nestlé «Rotfrukter m/laks» i
// kategorien Barneprodukter med alderen i varianten, og Dreamies «Lax Kattgodis»
// i kategorien djur > katt > kattgodis.
const barnemaltid = () =>
  norsk({
    name: "Rotfrukter m/laks",
    brand: "Nestle",
    category: "Barneprodukter",
    variant_description: "Kjøp Rotfrukter m/laks. 8mnd 190g Nestle hos MENY",
    quantity: 190,
  });

const kattegodbiter = () =>
  svensk("se-katt", "Lax Kattgodis", {
    brand: "Dreamies",
    category: "djur > katt > kattgodis",
    quantity: 60,
  });

test("et barnemåltid med laks kobles ikke til kattegodbiter med laks", () => {
  const utfall = kjor(barnemaltid(), [kattegodbiter()]);
  assert.equal(utfall.status, "uten-forslag");
  assert.equal(utfall.forkastet["dyrefôr mot menneskemat"], 1);
  assert.equal(utfall.forslag.length, 0);
});

test("et barnemåltid med laks kobles ikke til en ren laksefilet", () => {
  const utfall = kjor(barnemaltid(), [
    svensk("se-file", "Lax Filé", { quantity: 400 }),
  ]);
  assert.equal(utfall.status, "uten-forslag");
  assert.equal(utfall.forkastet["sammensatt måltid mot enkel vare"], 1);
});

test("omvendt retning: kattegodbiter møter ikke et barnemåltid", () => {
  const utfall = kjor(kattegodbiter(), [barnemaltid()]);
  assert.equal(utfall.status, "uten-forslag");
  assert.equal(utfall.forkastet["dyrefôr mot menneskemat"], 1);
});

test("målgruppen leses aldri fra merke alene", () => {
  const vare = lesProdukt({
    name: "Lax Filé",
    brand: "Dreamies",
    country: "SE",
    quantity: 400,
    unit: "g",
  });
  assert.equal(vare.malgruppe, "menneske");
  assert.equal(vare.sammensatt, false);
});

test("kategorien alene gjør ikke en råvare til et måltid", () => {
  const vare = lesProdukt({
    name: "Kyllingfilet",
    brand: "Prior",
    category: "Kylling og fjærkre",
    quantity: 460,
    unit: "g",
  });
  assert.equal(vare.sammensatt, false);
  assert.deepEqual(vare.komponenter, []);
});

test("to sammensatte måltider av samme type kan fortsatt kobles", () => {
  const utfall = kjor(
    norsk({ name: "Pasta & kylling", quantity: 400 }),
    [svensk("se-1", "Pasta & kyckling", { quantity: 400 })],
  );
  assert.equal(finn(utfall, "se-1")?.relasjon, "tilsvarende");
  assert.ok(finn(utfall, "se-1").begrunnelser.includes("samme kjøttslag: kylling"));
});

test("MME-reglene står uendret etter områdereglene", () => {
  const uliktTrinn = kjor(
    norsk({ name: "Nan Pro 1", brand: "NAN", quantity: 800 }),
    [svensk("se-1", "Nan Pro 2", { brand: "NAN", quantity: 800 })],
  );
  assert.equal(uliktTrinn.status, "uten-forslag");
  assert.equal(uliktTrinn.forkastet["MME: ulikt trinn"], 1);

  const sammeTrinn = kjor(
    norsk({ name: "Nan Pro 1", brand: "NAN", quantity: 800 }),
    [svensk("se-2", "Nan Pro 1", { brand: "NAN", quantity: 800 })],
  );
  assert.equal(finn(sammeTrinn, "se-2")?.relasjon, "usikker");
  assert.ok(
    finn(sammeTrinn, "se-2").dokumentasjonsmangler.includes(
      "variant er ikke oppgitt for noen av varene",
    ),
  );
});

// --- Feil 6: én felles smak ble dokumentert som samme smak ------------------

const kvarg = (navn) => norsk({ name: navn, brand: "Yoplait", quantity: 420 });
const renVanilje = (id, navn = "Yoghurt Vanilj") => svensk(id, navn, { quantity: 500 });

test("bjørnebær og vanilje er ikke ren vanilje", () => {
  const utfall = kjor(kvarg("Yoghurt Bjørnebær & vanilje"), [renVanilje("se-1")]);
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(treff.forskjeller.includes("ulik smak: bjornebaer, vanilje mot vanilje"));
  assert.ok(treff.begrunnelser.every((tekst) => !tekst.startsWith("samme smak")));
});

test("jordbær og vanilje er ikke ren vanilje, selv når alle ordene er kjent", () => {
  const utfall = kjor(kvarg("Yoghurt Jordbær & vanilje"), [renVanilje("se-1")]);
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(treff.forskjeller.includes("ulik smak: jordbar, vanilje mot vanilje"));
});

test("omvendt retning: ren vanilje mot jordbær og vanilje er usikker", () => {
  const utfall = kjor(
    norsk({ name: "Yoghurt Vanilje", quantity: 500 }),
    [svensk("se-1", "Yoghurt Jordbær & vanilje", { quantity: 500 })],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(treff.forskjeller.includes("ulik smak: vanilje mot jordbar, vanilje"));
});

test("vanilje mot vanilj er fortsatt samme smak", () => {
  const utfall = kjor(
    norsk({ name: "Yoghurt Vanilje", quantity: 500 }),
    [svensk("se-1", "Yoghurt Vanilj", { quantity: 500 })],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "tilsvarende");
  assert.ok(treff.begrunnelser.includes("samme smak: vanilje"));
  assert.deepEqual(treff.forskjeller, []);
});

test("bjørnebær og björnbär er samme smak på tvers av språkene", () => {
  const utfall = kjor(
    norsk({ name: "Yoghurt Bjørnebær", quantity: 500 }),
    [svensk("se-1", "Yoghurt Björnbär", { quantity: 500 })],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "tilsvarende");
  assert.ok(treff.begrunnelser.includes("samme smak: bjornebaer"));
});

test("bjørnebær er ikke jordbær", () => {
  const utfall = kjor(
    norsk({ name: "Yoghurt Jordbær", quantity: 500 }),
    [svensk("se-1", "Yoghurt Björnbär", { quantity: 500 })],
  );
  assert.equal(utfall.status, "uten-forslag");
  assert.equal(utfall.forkastet["ulik smak"], 1);
});

// --- Vern: de gode treffene fra katalogkontrollen skal bestå ---------------

test("strimlet kylling mot strimlad kyckling er fortsatt tilsvarende", () => {
  const utfall = kjor(
    norsk({
      name: "Kyllingfilet",
      brand: "Kyllinggården",
      category: "Kylling og fjærkre",
      variant_description: "Kjøp Kyllingfilet. Strimlet 600g Kyllinggården hos MENY",
      quantity: 600,
    }),
    [
      svensk("se-1", "Kycklingfilé minutstrimlor", {
        brand: "Kronfågel",
        category: "Kött, Fågel & Chark > Kyckling & fågel > Hel kyckling & kycklingfilé",
        quantity: 550,
      }),
    ],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "tilsvarende");
  assert.ok(treff.begrunnelser.includes("samme bearbeiding: strimlet"));
  assert.deepEqual(treff.dokumentasjonsmangler, []);
});

test("kalkunbacon mot kalkonbacon er fortsatt tilsvarende", () => {
  const utfall = kjor(
    norsk({
      name: "Kalkunbacon",
      brand: "Prior",
      category: "Pålegg & frokost",
      variant_description: "Kjøp Kalkunbacon. skivet 140g Prior hos MENY",
      quantity: 140,
    }),
    [
      svensk("se-1", "Kalkonbacon", {
        brand: "TULIP",
        category: "Chark > Bacon > BACON, BACON SKIVAT",
        quantity: 110,
      }),
    ],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "tilsvarende");
  assert.ok(treff.begrunnelser.includes("samme kjøttslag: kalkun"));
});