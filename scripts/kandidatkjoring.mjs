#!/usr/bin/env node
// Tørrprøve for kandidatmotoren: kjører motoren på et dokumentert uttrekk fra
// lagret katalog og skriver en rapport til skjerm. Skriver ingenting til
// databasen, foreslår ingen koblinger og rører ikke priser, synk eller import.
//
//   node scripts/kandidatkjoring.mjs
//
// Uttrekket ligger i tests/fixtures/kandidater og er generert fra Products og
// ProductMatches (se metadata.json). Utvalget av norske varer gjøres her, etter
// en regel som er låst før kjøringen: proporsjonalt per område og jevnt fordelt
// over hele den alfabetiske listen, ikke plukket etter forventet treff.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { finnKandidater } from "../base44/shared/matching/kandidater.js";

const mappe = join(dirname(fileURLToPath(import.meta.url)), "..", "tests", "fixtures", "kandidater");
const les = (navn) => JSON.parse(readFileSync(join(mappe, navn), "utf8"));
const MAKS_NORSKE = 50;
const MAKS_FORSLAG = 3;
const RANG = { identisk: 0, tilsvarende: 1, usikker: 2 };

const metadata = les("metadata.json");
const norske = les("no.json");
const svenske = les("se.json");
const koblinger = les("koblinger.json");

// Proporsjonal fordeling med største rest, deretter jevn spredning over hele
// den alfabetiske listen. Samme uttrekk gir alltid samme utvalg.
function velgUt(rader, maks) {
  const grupper = new Map();
  for (const rad of rader) {
    const nokkel = rad.omrade || "annet";
    if (!grupper.has(nokkel)) grupper.set(nokkel, []);
    grupper.get(nokkel).push(rad);
  }
  const kvoter = [...grupper.entries()].map(([omrade, liste]) => {
    const eksakt = (liste.length / rader.length) * maks;
    return { omrade, liste, hel: Math.floor(eksakt), rest: eksakt - Math.floor(eksakt) };
  });
  let sum = kvoter.reduce((acc, k) => acc + k.hel, 0);
  const etterRest = [...kvoter].sort(
    (a, b) => b.rest - a.rest || a.omrade.localeCompare(b.omrade, "nb"),
  );
  for (const kvote of etterRest) {
    if (sum >= maks) break;
    kvote.hel += 1;
    sum += 1;
  }
  const utvalg = [];
  for (const kvote of kvoter) {
    const sortert = [...kvote.liste].sort((a, b) => a.name.localeCompare(b.name, "nb"));
    const antall = Math.min(kvote.hel, sortert.length);
    for (let i = 0; i < antall; i += 1) {
      const posisjon =
        antall === 1
          ? Math.floor((sortert.length - 1) / 2)
          : Math.round((i * (sortert.length - 1)) / (antall - 1));
      utvalg.push({ ...sortert[posisjon], utvalgsregel: `${antall} av ${sortert.length} i ${kvote.omrade}` });
    }
  }
  return utvalg;
}

const tell = (liste, nokkel) =>
  liste.reduce((acc, verdi) => ({ ...acc, [verdi]: (acc[verdi] || 0) + 1 }), {});

const kort = (liste, antall = 3) =>
  liste.length <= antall
    ? liste.join(" · ")
    : `${liste.slice(0, antall).join(" · ")} (+${liste.length - antall} flere)`;

function overskrift(tekst) {
  console.log(`\n${tekst}`);
  console.log("─".repeat(Math.max(tekst.length, 40)));
}

const utvalg = velgUt(norske, MAKS_NORSKE);
const utfall = utvalg.map((norsk) =>
  finnKandidater({ norsk, svenske, koblinger, maks: MAKS_FORSLAG }),
);

const medForslag = utfall.filter((u) => u.status === "forslag");
const utenForslag = utfall.filter((u) => u.status === "uten-forslag");
const utilstrekkelig = utfall.filter((u) => u.status === "utilstrekkelig");
const alleForslag = utfall.flatMap((u) =>
  u.forslag.map((forslag) => ({ ...forslag, noId: u.noId, noNavn: u.noNavn, type: u.type })),
);
const alleKoblede = utfall.flatMap((u) => u.alleredeKoblet);

console.log("KANDIDATKJØRING – tørrprøve, ingen skriving");
console.log(`Kjørt:            ${new Date().toISOString()}`);
console.log(`Uttrekk generert: ${metadata.generert}`);
console.log(`Katalog:          ${metadata.katalog.produkter} produkter (${metadata.katalog.norske} norske, ${metadata.katalog.svenske} svenske), ${metadata.katalog.koblinger} koblinger`);
console.log(`Uttrekksfiler:    no.json ${norske.length} varer · se.json ${svenske.length} varer · koblinger.json ${koblinger.length} rader`);

overskrift("UTVALG");
console.log(`Regel:            inntil ${MAKS_NORSKE} norske varer, proporsjonalt per område og jevnt fordelt alfabetisk`);
for (const [omrade, antall] of Object.entries(tell(utvalg.map((n) => n.omrade)))) {
  const pool = norske.filter((n) => n.omrade === omrade).length;
  console.log(`  ${omrade.padEnd(12)} ${String(antall).padStart(3)} av ${pool}`);
}
console.log(`Svenske kandidater: ${svenske.length} (alle kjøres mot hver norsk vare, motoren filtrerer på produkttype)`);

overskrift("RESULTAT");
console.log(`Norske varer vurdert:     ${utfall.length}`);
console.log(`  med forslag:            ${medForslag.length}`);
console.log(`  uten forslag:           ${utenForslag.length}`);
console.log(`  utilstrekkelige data:   ${utilstrekkelig.length}`);
console.log(`Forslag totalt:           ${alleForslag.length} (høyest ${MAKS_FORSLAG} per vare)`);
console.log(`  identisk:               ${alleForslag.filter((f) => f.relasjon === "identisk").length}`);
console.log(`  tilsvarende:            ${alleForslag.filter((f) => f.relasjon === "tilsvarende").length}`);
console.log(`  usikker:                ${alleForslag.filter((f) => f.relasjon === "usikker").length}`);
console.log(`Eksisterende koblinger:   ${alleKoblede.length} på de utvalgte varene, aldri foreslått på nytt`);
for (const [status, antall] of Object.entries(tell(alleKoblede.map((k) => k.status)))) {
  console.log(`  ${status.padEnd(22)} ${antall}`);
}
console.log(`Forkastede svenske varer: ${Object.values(utfall.flatMap((u) => Object.entries(u.forkastet))).reduce((a, [, n]) => a + n, 0)} vurderinger`);
const kobledePar = utfall.flatMap((u) =>
  u.alleredeKoblet.map((k) => ({
    noNavn: u.noNavn,
    seNavn: (svenske.find((s) => s.id === k.seId) || {}).name || k.seId,
    status: k.status,
  })),
);
if (kobledePar.length) {
  console.log("\nAllerede koblet på de utvalgte varene (foreslås ikke på nytt):");
  for (const par of kobledePar) {
    console.log(`  ${par.status.padEnd(9)} ${par.noNavn}  →  ${par.seNavn}`);
  }
}
const grunner = utfall.reduce((acc, u) => {
  for (const [grunn, antall] of Object.entries(u.forkastet)) acc[grunn] = (acc[grunn] || 0) + antall;
  return acc;
}, {});
for (const [grunn, antall] of Object.entries(grunner).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${grunn.padEnd(40)} ${antall}`);
}

overskrift("DE 20 BESTE FORSLAGENE");
const sortert = [...alleForslag].sort(
  (a, b) =>
    RANG[a.relasjon] - RANG[b.relasjon] ||
    b.poeng - a.poeng ||
    a.noNavn.localeCompare(b.noNavn, "nb") ||
    a.seNavn.localeCompare(b.seNavn, "nb"),
);
// Forslagene fordeles rundevis: først det best dokumenterte forslaget for hver
// norske vare, så det nest beste. Da viser listen bredde i stedet for én vare
// med tre nesten like treff.
const perVare = new Map();
for (const forslag of sortert) {
  if (!perVare.has(forslag.noId)) perVare.set(forslag.noId, []);
  perVare.get(forslag.noId).push(forslag);
}
const dybde = Math.max(0, ...[...perVare.values()].map((liste) => liste.length));
const topp = [];
for (let runde = 0; runde < dybde && topp.length < 20; runde += 1) {
  for (const liste of perVare.values()) {
    if (liste[runde] && topp.length < 20) topp.push({ ...liste[runde], runde });
  }
}
console.log(
  `\nDe ${topp.length} forslagene kommer fra ${new Set(topp.map((f) => f.noId)).size} norske varer (rundevis: ett forslag per vare før det andre).`,
);
for (const [i, forslag] of topp.entries()) {
  console.log(
    `\n${String(i + 1).padStart(2)}. ${forslag.noNavn} (${forslag.type})  →  ${forslag.seNavn}`,
  );
  console.log(
    `    ${forslag.relasjon} · ${forslag.poeng} p · pakning ${forslag.storrelse.norsk} mot ${forslag.storrelse.svensk}`,
  );
  console.log(`    likt:    ${kort(forslag.begrunnelser)}`);
  console.log(`    ulikt:   ${forslag.forskjeller.length ? kort(forslag.forskjeller) : "–"}`);
  console.log(`    mangler: ${forslag.dokumentasjonsmangler.length ? kort(forslag.dokumentasjonsmangler) : "–"}`);
}

overskrift("VARER UTEN FORSLAG");
for (const u of utenForslag) {
  console.log(`\n${u.noNavn} (${u.type}, ${u.storrelse})`);
  for (const grunn of u.grunn) console.log(`    ${grunn}`);
}

overskrift("UTILSTREKKELIGE DATA");
for (const u of utilstrekkelig) {
  console.log(`${u.noNavn} (${u.storrelse}) – ${u.grunn.join("; ")}`);
}