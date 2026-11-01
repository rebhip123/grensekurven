// Regresjonstester for kandidatmotoren. Hver test beskriver en feil som ble
// funnet i den første versjonen (9eec751): testen feiler på den versjonen og
// består etter rettelsen. Ingen priser, ingen koblinger, ingen skriving.

import test from "node:test";
import assert from "node:assert/strict";
import { finnKandidater } from "../base44/shared/matching/kandidater.js";
import { lesProdukt } from "../base44/shared/matching/egenskaper.js";

const norsk = (over = {}) => ({
  id: "no-1",
  country: "NO",
  name: "",
  brand: null,
  quantity: 400,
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

const kjor = (norskVare, svenske, ekstra = {}) =>
  finnKandidater({ norsk: norskVare, svenske, ...ekstra });

const finn = (utfall, seId) => utfall.forslag.find((f) => f.seId === seId);

// --- Feil 1: ukjent, kritisk variant ble merket dokumentert lik --------------

test("bacon uten oppgitt smak mot krydret bacon er usikkert, ikke tilsvarende", () => {
  const utfall = kjor(
    norsk({ name: "Stjernebacon", brand: "Gilde", quantity: 140 }),
    [
      svensk("se-1", "Grillbacon Sweet Hickory", { brand: "ICA", quantity: 300 }),
      svensk("se-2", "Grillbacon Chili & Ingefära", { brand: "Scan", quantity: 350 }),
    ],
  );
  for (const id of ["se-1", "se-2"]) {
    const treff = finn(utfall, id);
    assert.ok(treff, `${id} skal fortsatt foreslås, men merkes usikker`);
    assert.equal(treff.relasjon, "usikker");
    assert.ok(
      treff.dokumentasjonsmangler.includes(
        "smak er bare oppgitt for svensk vare",
      ),
    );
  }
});

test("én side med oppgitt smak gir usikkert forslag, ikke konflikt", () => {
  const utfall = kjor(
    norsk({ name: "Yoghurt", brand: "Tine", quantity: 500 }),
    [svensk("se-1", "Yoghurt Vanilj", { brand: "Arla", quantity: 500 })],
  );
  const treff = finn(utfall, "se-1");
  assert.ok(treff, "paret skal fortsatt foreslås");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(treff.dokumentasjonsmangler.some((tekst) => tekst.startsWith("smak er")));
});

// --- Feil 2: vesentlige undertyper og sammensatte varer ---------------------

test("rødvinsalami og fiocco&salami er ikke pizzasalami", () => {
  for (const navn of ["Rødvinsalami", "Fiocco&salami"]) {
    const utfall = kjor(
      norsk({ name: navn, brand: "Bjerke", quantity: 100 }),
      [svensk("se-1", "Pizzasalami", { brand: "Tulip", quantity: 100 })],
    );
    assert.equal(utfall.status, "uten-forslag", `${navn} skal ikke kobles`);
    assert.equal(utfall.forkastet["ulik variant"], 1, navn);
  }
});

test("udokumentert salamivariant gir usikkert forslag, ikke likt forslag", () => {
  const utfall = kjor(
    norsk({ name: "Salami", brand: "Negrini", quantity: 125 }),
    [svensk("se-1", "Salami", { brand: "Tulip", quantity: 125 })],
  );
  assert.equal(finn(utfall, "se-1").relasjon, "usikker");
  assert.ok(
    finn(utfall, "se-1").dokumentasjonsmangler.some((tekst) =>
      tekst.startsWith("variant er"),
    ),
  );
});

test("laks og torsk er ikke samme vare, og en generisk fisk bekrefter ingen", () => {
  const ulike = kjor(norsk({ name: "Laks 400 g", quantity: 400 }), [
    svensk("se-1", "Torsk 400 g", { quantity: 400 }),
  ]);
  assert.equal(ulike.status, "uten-forslag");
  assert.equal(ulike.forkastet["ulik fiskart"], 1);

  const generisk = kjor(norsk({ name: "Laks 400 g", quantity: 400 }), [
    svensk("se-2", "Fisk 400 g", { quantity: 400 }),
  ]);
  assert.equal(finn(generisk, "se-2").relasjon, "usikker");
  assert.ok(
    finn(generisk, "se-2").dokumentasjonsmangler.includes(
      "fiskart er bare oppgitt for norsk vare",
    ),
  );

  const likt = kjor(norsk({ name: "Laks 400 g", quantity: 400 }), [
    svensk("se-3", "Lax 400 g", { quantity: 400 }),
  ]);
  assert.equal(finn(likt, "se-3").relasjon, "tilsvarende");
  assert.ok(finn(likt, "se-3").begrunnelser.includes("samme fiskart: laks"));
});

test("skarpsill er ikke torsk, og bekrefter ikke en torsk", () => {
  assert.deepEqual(
    lesProdukt({ name: "Fisk skarpsill", country: "SE", quantity: 400, unit: "g" }).fiskart,
    [],
  );
  const utfall = kjor(norsk({ name: "Torsk fisk", quantity: 400 }), [
    svensk("se-1", "Fisk skarpsill", { quantity: 400 }),
  ]);
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(
    treff.dokumentasjonsmangler.includes("fiskart er bare oppgitt for norsk vare"),
  );
});

test("vegetarisk bacon er ikke svinebacon, i begge retninger", () => {
  const animalsk = kjor(norsk({ name: "Bacon", brand: "Gilde", quantity: 140 }), [
    svensk("se-1", "Vegansk bacon", { brand: "Oumph", quantity: 140 }),
  ]);
  assert.equal(animalsk.status, "uten-forslag");
  assert.equal(animalsk.forkastet["animalsk mot vegetarisk"], 1);

  const plantebasert = kjor(
    norsk({ name: "Vegetarisk bacon", brand: "Naturli", quantity: 140 }),
    [svensk("se-2", "Bacon", { brand: "Tulip", quantity: 140 })],
  );
  assert.equal(plantebasert.status, "uten-forslag");
  assert.equal(plantebasert.forkastet["vegetarisk mot animalsk"], 1);
});

test("en plantebasert vare arver ikke kjøttslaget fra produkttypen", () => {
  const vare = lesProdukt({ name: "Vegansk bacon", brand: "Oumph", quantity: 140, unit: "g" });
  assert.equal(vare.type.key, "bacon");
  assert.equal(vare.plantebasert, true);
  assert.deepEqual(vare.kjottslag, []);
});

test("en stykningsdel er ikke et kjøttslag", () => {
  const utfall = kjor(
    norsk({ name: "Storfe Mørbrad", brand: "First Price", quantity: 150 }),
    [svensk("se-1", "Indrefilet av svin", { brand: "Danish Crown", quantity: 1000 })],
  );
  assert.equal(utfall.status, "uten-forslag");
  assert.equal(utfall.forkastet["ulikt kjøttslag"], 1);

  assert.deepEqual(
    lesProdukt({ name: "Indrefilet av svin", country: "SE" }).kjottslag,
    ["svin"],
  );
  assert.ok(
    lesProdukt({ name: "Nötfilé 1 kg", country: "SE", quantity: 1, unit: "kg" }).kjottslag.includes(
      "storfe",
    ),
  );
});

test("en pizzarulle med mozzarella er ikke en mozzarella", () => {
  assert.equal(
    lesProdukt({
      name: "Pizzarulle Mozzarella & Skinka",
      brand: "Grandiosa",
      quantity: 155,
      unit: "g",
    }).type.key,
    "pizza",
  );
  const utfall = kjor(norsk({ name: "Mozzarella", brand: "Eldorado", quantity: 210 }), [
    svensk("se-1", "Pizzarulle Mozzarella & Skinka", {
      brand: "Grandiosa",
      quantity: 155,
    }),
  ]);
  assert.equal(utfall.status, "uten-forslag");
  assert.equal(utfall.forkastet["annen produkttype"], 1);
});

test("is_variant_group gir usikkert forslag, aldri dokumentert likhet", () => {
  const utfall = kjor(norsk({ name: "Bacon Skivat", brand: "Garant", quantity: 420 }), [
    svensk("se-1", "Bacon", { brand: "Tulip", quantity: 420, is_variant_group: true }),
  ]);
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(
    treff.dokumentasjonsmangler.includes(
      "tilbudet dekker flere varianter og er ikke én vare",
    ),
  );
});

test("melkefri og laktosefri holdes adskilt, men melkefri møter melkefri", () => {
  const blandet = kjor(norsk({ name: "Sjokolade Melkefri", quantity: 100 }), [
    svensk("se-1", "Choklad Laktosfri", { quantity: 100 }),
  ]);
  assert.equal(blandet.status, "uten-forslag");
  assert.equal(blandet.forkastet["melkefri mot laktosefri"], 1);

  const likt = kjor(norsk({ name: "Sjokolade Melkefri", quantity: 100 }), [
    svensk("se-2", "Choklad Mjölkfri", { quantity: 100 }),
  ]);
  assert.equal(finn(likt, "se-2").relasjon, "tilsvarende");
  assert.ok(
    finn(likt, "se-2").begrunnelser.includes("samme kosthold: melkefri"),
  );
});

// --- Feil 3: makaroni og makaroner ble behandlet som ulike varianter --------

test("makaroni og makaroner er samme pastaform, ulike former skilles", () => {
  const likt = kjor(norsk({ name: "Makaroni 500 g", quantity: 500 }), [
    svensk("se-1", "Makaroner 500 g", { quantity: 500 }),
  ]);
  assert.equal(finn(likt, "se-1").relasjon, "tilsvarende");
  assert.ok(finn(likt, "se-1").begrunnelser.includes("samme variant: makaroni"));

  const ulikt = kjor(norsk({ name: "Makaroni 500 g", quantity: 500 }), [
    svensk("se-2", "Penne 500 g", { quantity: 500 }),
  ]);
  assert.equal(ulikt.status, "uten-forslag");
  assert.equal(ulikt.forkastet["ulik variant"], 1);

  const udokumentert = kjor(norsk({ name: "Makaroni 500 g", quantity: 500 }), [
    svensk("se-3", "Pasta 500 g", { quantity: 500 }),
  ]);
  assert.equal(finn(udokumentert, "se-3").relasjon, "usikker");
});

// --- Feil 4: lik GTIN overstyrte motstridende produktdata ------------------

test("lik strekkode med motstridende fettinnhold flagges for kontroll", () => {
  const utfall = kjor(
    norsk({ name: "Kjøttdeig Storfe 5 %", brand: "Gilde", barcode: "7037204303258" }),
    [
      svensk("se-1", "Nötfärs 20 %", {
        brand: "Coop",
        barcode: "7037204303258",
        quantity: 400,
      }),
    ],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(
    treff.forskjeller.includes("fettinnhold: 5 % mot 20 %"),
  );
  assert.ok(
    treff.dokumentasjonsmangler.some((tekst) =>
      tekst.startsWith("samme strekkode (7037204303258), men opplysningene spriker"),
    ),
  );
});

// Identisk krever at ingenting er dokumentert forskjellig. Hjelperen finner
// kontrollvarselet, slik at hver negativa test også viser forklaringen.
const spriker = (treff) =>
  treff.dokumentasjonsmangler.find((tekst) =>
    tekst.startsWith("samme strekkode (7037204303258), men opplysningene spriker"),
  );

test("lik strekkode med faktisk samsvarende opplysninger er identisk", () => {
  const utfall = kjor(
    norsk({
      name: "Kjøttdeig Storfe 14 %",
      brand: "Gilde",
      barcode: "7037204303258",
      quantity: 400,
    }),
    [
      svensk("se-1", "Nötfärs 14 %", {
        brand: "Gilde",
        barcode: "7037204303258",
        quantity: 400,
      }),
    ],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "identisk");
  assert.deepEqual(treff.forskjeller, []);
  assert.ok(treff.begrunnelser.includes("samme strekkode: 7037204303258"));
});

test("to prosentpoengs fettforskjell er ikke en identitetsgrense", () => {
  const utfall = kjor(
    norsk({
      name: "Kjøttdeig Storfe 14 %",
      brand: "Gilde",
      barcode: "7037204303258",
      quantity: 400,
    }),
    [
      svensk("se-1", "Nötfärs 12 %", {
        brand: "Gilde",
        barcode: "7037204303258",
        quantity: 400,
      }),
    ],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(treff.forskjeller.includes("fettinnhold: 14 % mot 12 %"));
  assert.ok(spriker(treff)?.includes("fettinnhold: 14 % mot 12 %"));
});

test("ulik pakningsstørrelse med lik strekkode gir kontroll, ikke identisk", () => {
  const utfall = kjor(
    norsk({
      name: "Kjøttdeig Storfe 14 %",
      brand: "Gilde",
      barcode: "7037204303258",
      quantity: 400,
    }),
    [
      svensk("se-1", "Nötfärs 14 %", {
        brand: "Gilde",
        barcode: "7037204303258",
        quantity: 800,
      }),
    ],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(
    treff.forskjeller.some((tekst) => tekst.startsWith("ulik pakningsstørrelse")),
  );
  assert.ok(spriker(treff)?.includes("ulik pakningsstørrelse"));
});

test("dokumentert ulikt merke med lik strekkode gir kontroll, ikke identisk", () => {
  const utfall = kjor(
    norsk({
      name: "Kjøttdeig Storfe 14 %",
      brand: "Gilde",
      barcode: "7037204303258",
      quantity: 400,
    }),
    [
      svensk("se-1", "Nötfärs 14 %", {
        brand: "Coop",
        barcode: "7037204303258",
        quantity: 400,
      }),
    ],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(treff.forskjeller.includes("ulikt merke: gilde mot coop"));
  assert.ok(spriker(treff)?.includes("ulikt merke: gilde mot coop"));
});

test("ulik strekkode hindrer ikke gode tilsvarende-par", () => {
  const utfall = kjor(
    norsk({
      name: "Kjøttdeig Storfe 14 %",
      brand: "Gilde",
      quantity: 400,
      barcode: "7037204303258",
    }),
    [
      svensk("se-1", "Nötfärs 12 %", {
        brand: "Coop",
        quantity: 500,
        barcode: "7394376612345",
      }),
    ],
  );
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "tilsvarende");
  assert.ok(treff.begrunnelser.includes("samme kjøttslag: storfe"));
  assert.ok(treff.begrunnelser.every((tekst) => !tekst.startsWith("samme strekkode")));
});

test("MME-vernet holder også når strekkoden er lik", () => {
  const uliktTrinn = kjor(
    norsk({ name: "Nan Pro 1", brand: "NAN", quantity: 800, barcode: "7042140001234" }),
    [
      svensk("se-1", "Nan Pro 2", {
        brand: "NAN",
        quantity: 800,
        barcode: "7042140001234",
      }),
    ],
  );
  assert.equal(uliktTrinn.status, "uten-forslag");
  assert.equal(uliktTrinn.forkastet["MME: ulikt trinn"], 1);

  const utenVariant = kjor(
    norsk({ name: "Nan Pro 1", brand: "NAN", quantity: 800, barcode: "7042140001234" }),
    [
      svensk("se-2", "Nan Pro 1", {
        brand: "NAN",
        quantity: 800,
        barcode: "7042140001234",
      }),
    ],
  );
  const treff = finn(utenVariant, "se-2");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(
    treff.dokumentasjonsmangler.includes("variant er ikke oppgitt for noen av varene"),
  );
});

test("MME uten dokumentert variant er fortsatt usikker", () => {
  const utfall = kjor(
    norsk({ name: "Nan Pro 1", brand: "NAN", quantity: 800 }),
    [svensk("se-1", "Nan Pro 1", { brand: "NAN", quantity: 800 })],
  );
  assert.equal(utfall.forslag[0].relasjon, "usikker");
  assert.ok(
    utfall.forslag[0].dokumentasjonsmangler.includes(
      "variant er ikke oppgitt for noen av varene",
    ),
  );
});

// --- Vern: gode treff og eksisterende koblinger skal bestå -----------------

test("gode treff på tvers av merke og pakningsstørrelse består", () => {
  const utfall = kjor(norsk({ name: "Kjøttdeig Storfe 14 %", brand: "Gilde" }), [
    svensk("se-1", "Nötfärs 12 %", { brand: "Coop", quantity: 500 }),
  ]);
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "tilsvarende");
  assert.deepEqual(treff.dokumentasjonsmangler, []);
  assert.ok(treff.begrunnelser.includes("samme kjøttslag: storfe"));
});

test("eksisterende approved, pending og rejected foreslås aldri på nytt", () => {
  const utfall = kjor(
    norsk({ name: "Bacon Skivat", brand: "Garant", quantity: 420 }),
    [
      svensk("se-1", "Bacon", { brand: "Tulip", quantity: 420 }),
      svensk("se-2", "Bacon Skivat", { brand: "ICA", quantity: 420 }),
      svensk("se-3", "Restaurangbacon", { brand: "Scan", quantity: 420 }),
    ],
    {
      koblinger: [
        { no_product_id: "no-1", se_product_id: "se-1", status: "approved" },
        { no_product_id: "no-1", se_product_id: "se-2", status: "pending" },
        { no_product_id: "no-1", se_product_id: "se-3", status: "rejected" },
      ],
    },
  );
  assert.equal(utfall.forslag.length, 0);
  assert.equal(utfall.forkastet["allerede koblet"], 3);
  assert.deepEqual(
    utfall.alleredeKoblet.map((k) => k.status).sort(),
    ["approved", "pending", "rejected"],
  );
});