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

test("kjøttdeig finner nötfärs på tvers av merke og pakningsstørrelse", () => {
  const utfall = kjor(
    norsk({ name: "Kjøttdeig Storfe 14 % Fett", brand: "Gilde" }),
    [
      svensk("se-1", "Nötfärs 12%", { brand: "Coop", quantity: 500, unit: "g" }),
      svensk("se-2", "Fläskfärs 500 g", { brand: "Scan" }),
    ],
  );
  assert.equal(utfall.status, "forslag");
  assert.equal(utfall.forslag.length, 1);
  const treff = finn(utfall, "se-1");
  assert.equal(treff.relasjon, "tilsvarende");
  assert.ok(treff.begrunnelser.includes("samme kjøttslag: storfe"));
  assert.ok(treff.forskjeller.includes("ulikt merke: gilde mot coop"));
  assert.ok(
    treff.forskjeller.some((tekst) => tekst.includes("ulik pakningsstørrelse")),
  );
  assert.ok(treff.forskjeller.includes("fettinnhold: 14 % mot 12 %"));
  // Feil kjøttslag forkastes, og blir ikke et forslag nummer to.
  assert.equal(utfall.forkastet["ulikt kjøttslag"], 1);
});

test("feil kjøttslag gir ingen kobling", () => {
  const utfall = kjor(norsk({ name: "Kjøttdeig Storfe" }), [
    svensk("se-1", "Fläskfärs 500 g", { brand: "Scan" }),
  ]);
  assert.equal(utfall.status, "uten-forslag");
  assert.equal(utfall.forslag.length, 0);
  assert.equal(utfall.forkastet["ulikt kjøttslag"], 1);
});

test("helmelk og standardmjölk er tilsvarende, lettmelk er det ikke", () => {
  const hel = kjor(
    norsk({ name: "TINE Helmelk 1 L", brand: "TINE", quantity: 1000, unit: "ml" }),
    [svensk("se-1", "Standardmjölk 1 l", { brand: "Arla", quantity: 1, unit: "l" })],
  );
  assert.equal(hel.forslag[0].relasjon, "tilsvarende");
  assert.ok(hel.forslag[0].begrunnelser.includes("samme melkeklasse: hel"));
  assert.ok(
    hel.forslag[0].begrunnelser.includes("samme pakningsstørrelse: 1000 ml"),
  );

  const lett = kjor(
    norsk({ name: "TINE Lettmelk 1 L", brand: "TINE", quantity: 1000, unit: "ml" }),
    [svensk("se-1", "Standardmjölk 1 l", { brand: "Arla", quantity: 1, unit: "l" })],
  );
  assert.equal(lett.status, "uten-forslag");
  assert.equal(lett.forkastet["ulik melkeklasse"], 1);
});

test("pasta kobles ikke til pastasaus", () => {
  const utfall = kjor(norsk({ name: "Spaghetti 500 g" }), [
    svensk("se-1", "Pastasås Basilika 400 g", { brand: "Barilla", quantity: 400 }),
    svensk("se-2", "Pasta 500 g", { brand: "Barilla", quantity: 500 }),
  ]);
  assert.equal(utfall.forkastet["annen produkttype"], 1);
  assert.equal(utfall.forslag.length, 1);
  // Generisk «Pasta» bekrefter ikke spaghetti-varianten: forslaget blir usikkert
  // med en tydelig dokumentasjonsmangel.
  const treff = finn(utfall, "se-2");
  assert.equal(treff.relasjon, "usikker");
  assert.ok(
    treff.dokumentasjonsmangler.includes(
      "variant er bare oppgitt for norsk vare",
    ),
  );
});

test("naturell og bringebær blandes ikke, men hallon og bringebær er samme smak", () => {
  const norskYoghurt = norsk({
    name: "Yoghurt Gresk",
    brand: "Synnøve",
    quantity: 350,
    unit: "g",
    variant_description: "Gourmet Kremet Bringebær 350g",
  });
  const utfall = kjor(norskYoghurt, [
    svensk("se-1", "Grekisk Matyoghurt 10%", { brand: "Arla", quantity: 500, unit: "g" }),
    svensk("se-2", "Yoghurt Hallon 500 g", { brand: "Arla", quantity: 500, unit: "g" }),
  ]);
  assert.equal(utfall.forslag.length, 1);
  assert.equal(finn(utfall, "se-1"), undefined);
  assert.equal(utfall.forkastet["ulik smak"], 1);
  assert.equal(finn(utfall, "se-2").relasjon, "tilsvarende");
  assert.ok(
    finn(utfall, "se-2").begrunnelser.includes("samme smak: bringebar"),
  );
});

test("revet og fast ost forkastes, ukjent bearbeiding gir usikkert forslag", () => {
  const revet = kjor(norsk({ name: "Mozzarella revet 200 g" }), [
    svensk("se-1", "Mozzarella 500 g", {
      variant_description: "fast ost, 500 g",
    }),
  ]);
  assert.equal(revet.status, "uten-forslag");
  assert.equal(revet.forkastet["revet mot hel"], 1);

  const ukjent = kjor(norsk({ name: "Mozzarella 250 g", quantity: 250 }), [
    svensk("se-2", "Mozzarella 125 g", { quantity: 125 }),
  ]);
  assert.equal(ukjent.forslag.length, 1);
  assert.equal(ukjent.forslag[0].relasjon, "usikker");
  assert.ok(
    ukjent.forslag[0].dokumentasjonsmangler.includes(
      "bearbeiding er ikke oppgitt for norsk vare",
    ),
  );
  assert.ok(
    ukjent.forslag[0].dokumentasjonsmangler.includes(
      "bearbeiding er ikke oppgitt for svensk vare",
    ),
  );
});

test("fersk og fryst kan ikke være samme vare", () => {
  const begge = kjor(norsk({ name: "Fryst kyllingfilet 460 g", quantity: 460 }), [
    svensk("se-1", "Kycklingfilé färsk 900 g", { quantity: 900 }),
  ]);
  assert.equal(begge.status, "uten-forslag");
  assert.equal(begge.forkastet["fersk mot fryst"], 1);

  const enSide = kjor(norsk({ name: "Kyllingfilet 460 g", quantity: 460 }), [
    svensk("se-2", "Kycklingfilé Fryst 1000 g", { quantity: 1000 }),
  ]);
  assert.equal(enSide.forslag[0].relasjon, "usikker");
  assert.ok(
    enSide.forslag[0].dokumentasjonsmangler.includes(
      "fersk/fryst er bare oppgitt for svensk vare",
    ),
  );
});

test("vekt kan ikke sammenlignes med liter", () => {
  const utfall = kjor(norsk({ name: "Kesam", quantity: 420, unit: "g" }), [
    svensk("se-1", "Kvarg 1 l", { quantity: 1, unit: "l" }),
  ]);
  assert.equal(utfall.status, "uten-forslag");
  assert.equal(utfall.vurdert, 0);
  assert.equal(utfall.forkastet["ulik enhet (vekt/volum/stk)"], 1);
});

test("MME krever samme merke, serie, trinn og variant", () => {
  const mme = norsk({ name: "Nan Pro 1", brand: "NAN", quantity: 800, unit: "g" });

  const annetMerke = kjor(mme, [
    svensk("se-1", "Mjölkersättning BabySemp 2 SensiPro+ 700 g", {
      brand: "SEMPER",
      quantity: 700,
    }),
  ]);
  assert.equal(annetMerke.status, "uten-forslag");
  assert.equal(annetMerke.forkastet["MME: ulikt merke"], 1);

  const annetTrinn = kjor(mme, [
    svensk("se-2", "Nan Pro 2 800 g", { brand: "NAN", quantity: 800 }),
  ]);
  assert.equal(annetTrinn.status, "uten-forslag");
  assert.equal(annetTrinn.forkastet["MME: ulikt trinn"], 1);

  const liktTrinn = kjor(mme, [
    svensk("se-3", "Nan Pro 1 800 g", { brand: "NAN", quantity: 800 }),
  ]);
  assert.equal(liktTrinn.forslag.length, 1);
  // Varianten er ikke oppgitt på noen av sidene, så likheten kan ikke bekreftes.
  assert.equal(liktTrinn.forslag[0].relasjon, "usikker");
  assert.ok(
    liktTrinn.forslag[0].dokumentasjonsmangler.includes(
      "variant er ikke oppgitt for noen av varene",
    ),
  );

  const enVariant = kjor(mme, [
    svensk("se-4", "Nan Pro 1 SensiPro 800 g", { brand: "NAN", quantity: 800 }),
  ]);
  assert.equal(enVariant.status, "uten-forslag");
  assert.equal(
    enVariant.forkastet["MME: variant er ikke oppgitt på begge sider"],
    1,
  );
});

test("eksisterende koblinger beholdes og foreslås aldri på nytt", () => {
  const utfall = kjor(
    norsk({ name: "Kjøttdeig Storfe", id: "no-1" }),
    [
      svensk("se-1", "Nötfärs 12%", { brand: "Coop" }),
      svensk("se-2", "Nötfärs 17%", { brand: "Coop", quantity: 700 }),
      svensk("se-3", "Nötfärs 12%", { brand: "Scan" }),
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
  assert.equal(utfall.alleredeKoblet.length, 3);
  assert.deepEqual(
    utfall.alleredeKoblet.map((k) => k.status).sort(),
    ["approved", "pending", "rejected"],
  );
  assert.equal(utfall.forkastet["allerede koblet"], 3);
});

test("høyst tre forslag, best dokumentert først, og bare ett per vare", () => {
  const utfall = kjor(norsk({ name: "Kjøttdeig Storfe" }), [
    svensk("se-1", "Nötfärs 12%", { brand: "Coop", quantity: 500 }),
    svensk("se-2", "Nötfärs 12%", { brand: "Coop", quantity: 800 }),
    svensk("se-3", "Nötfärs 12%", { brand: "Coop", quantity: 500 }),
    svensk("se-4", "Färs 500 g", { brand: "ICA", quantity: 500 }),
    svensk("se-5", "Färs 500 g", { brand: "Garant", quantity: 500 }),
    svensk("se-6", "Nötfärs 12%", { brand: "Scan", quantity: 500 }),
  ]);
  assert.equal(utfall.forslag.length, 3);
  assert.ok(utfall.forslag.every((f) => f.relasjon !== "identisk"));
  // En usikker kandidat (ukjent kjøttslag) skal aldri foran en dokumentert.
  const rekke = utfall.forslag.map((f) => f.relasjon);
  assert.deepEqual(rekke, [...rekke].sort((a, b) => (a === "tilsvarende" ? -1 : 1)));
  // To identiske rader for samme svenske vare gir bare ett forslag.
  const ider = utfall.forslag.map((f) => f.seId);
  assert.equal(new Set(ider).size, ider.length);
});

test("utilstrekkelige data rapporteres som det, ikke som manglende treff", () => {
  const utenPakning = kjor(
    { id: "no-1", country: "NO", name: "Kesam", quantity: null, unit: null },
    [svensk("se-1", "Kvarg 1 kg", { quantity: 1000, unit: "g" })],
  );
  assert.equal(utenPakning.status, "utilstrekkelig");
  assert.deepEqual(utenPakning.grunn, ["mengde og enhet er ikke oppgitt"]);
  assert.equal(utenPakning.forslag.length, 0);

  const ukjentType = kjor(
    norsk({ name: "Havredrikk", brand: "Oatly", quantity: 1, unit: "l" }),
    [svensk("se-1", "Havredryck 1 l", { quantity: 1, unit: "l" })],
  );
  assert.equal(ukjentType.status, "utilstrekkelig");
  assert.deepEqual(ukjentType.grunn, ["produkttypen er ikke gjenkjent i ordlisten"]);
});

test("pris og prisforskjell påvirker ikke forslagene", () => {
  const svenske = [
    svensk("se-1", "Nötfärs 12%", { brand: "Coop", quantity: 500 }),
    svensk("se-2", "Nötfärs 17%", { brand: "Scan", quantity: 700 }),
  ];
  const utenPris = kjor(norsk({ name: "Kjøttdeig Storfe" }), svenske);
  const medPris = kjor(
    norsk({ name: "Kjøttdeig Storfe" }),
    svenske.map((vare, i) => ({ ...vare, price: i === 0 ? 1 : 999, currency: "SEK" })),
  );
  assert.deepEqual(medPris, utenPris);
});

test("egenskapslesing normaliserer norsk og svensk likt", () => {
  const norskVare = lesProdukt({ name: "Kjøttdeig Storfe 400 g", brand: "Gilde" });
  const svenskVare = lesProdukt({ name: "Nötfärs 12% 500 g", brand: "Coop", country: "SE" });
  assert.equal(norskVare.type.key, "kjottdeig");
  assert.equal(svenskVare.type.key, "kjottdeig");
  assert.deepEqual(norskVare.kjottslag, ["storfe"]);
  assert.deepEqual(svenskVare.kjottslag, ["storfe"]);
  assert.equal(norskVare.storrelse.basis, 0.4);
  assert.equal(svenskVare.storrelse.basis, 0.5);
});