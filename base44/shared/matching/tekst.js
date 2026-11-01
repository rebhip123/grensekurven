// Teksthjelpere for kandidatmotoren: norsk/svensk normalisering, ordoppslag og
// pakningsstørrelse. Ingen priser, mengder eller valutaer regnes her – bare
// hvilken enhet og familie en pakning tilhører, så vektenheter aldri blandes
// med liter.

const TEGN = [
  ["æ", "ae"], ["ø", "o"], ["å", "a"], ["ä", "a"], ["ö", "o"], ["ü", "u"],
  ["é", "e"], ["è", "e"], ["ê", "e"], ["á", "a"], ["à", "a"], ["ô", "o"],
  ["®", ""], ["+", " plus "],
];

const ENHET = {
  kg: { familie: "vekt", faktor: 1, vis: "kg" },
  kilo: { familie: "vekt", faktor: 1, vis: "kg" },
  g: { familie: "vekt", faktor: 0.001, vis: "g" },
  gram: { familie: "vekt", faktor: 0.001, vis: "g" },
  l: { familie: "volum", faktor: 1, vis: "l" },
  liter: { familie: "volum", faktor: 1, vis: "l" },
  litre: { familie: "volum", faktor: 1, vis: "l" },
  dl: { familie: "volum", faktor: 0.1, vis: "dl" },
  cl: { familie: "volum", faktor: 0.01, vis: "cl" },
  ml: { familie: "volum", faktor: 0.001, vis: "ml" },
  stk: { familie: "stk", faktor: 1, vis: "stk" },
  st: { familie: "stk", faktor: 1, vis: "stk" },
};

export function normaliser(verdi) {
  let tekst = String(verdi ?? "").toLowerCase();
  for (const [fra, til] of TEGN) tekst = tekst.split(fra).join(til);
  return tekst.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

// Hele ord og to-ords uttrykk («creme fraiche», «soft flora»).
export function ordsett(...verdier) {
  const tokens = new Set();
  const bigrams = new Set();
  for (const verdi of verdier) {
    const ord = normaliser(verdi).split(" ").filter(Boolean);
    ord.forEach((token, i) => {
      tokens.add(token);
      if (i > 0) bigrams.add(`${ord[i - 1]} ${token}`);
    });
  }
  return { tokens, bigrams };
}

// Et alias som starter med * treffer ord som slutter på det, f.eks. «*salami»
// for rødvinsalami. Bare brukt der endelsen entydig gir produkttypen.
export function har(sett, alias) {
  if (alias.startsWith("*")) {
    const hale = alias.slice(1);
    for (const token of sett.tokens) {
      if (token.length > hale.length && token.endsWith(hale)) return true;
    }
    return false;
  }
  return alias.includes(" ")
    ? sett.bigrams.has(alias)
    : sett.tokens.has(alias);
}

export function tall(verdi) {
  const n = Number(String(verdi).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function lag(mengde, enhet, kilde) {
  const oppslag = ENHET[enhet];
  if (!oppslag || !(mengde > 0)) return ukjent("mengde og enhet er ikke oppgitt");
  return {
    ukjent: false,
    mengde,
    enhet: oppslag.vis,
    familie: oppslag.familie,
    basis: Math.round(mengde * oppslag.faktor * 10000) / 10000,
    kilde,
  };
}

export function ukjent(grunn) {
  return { ukjent: true, grunn, familie: null, basis: null };
}

// Feltene på produktet er fasit. Bare når de mangler leses navnet, slik at
// «4 × 0,5 l» og «1,1kg» blir forstått uten å gjette.
export function lesStorrelse(produkt = {}) {
  if (produkt.package_uncertain === true) {
    return ukjent("pakningsstørrelsen er merket usikker");
  }
  const enhet = String(produkt.unit || "").toLowerCase().replace(".", "");
  const mengde = Number(produkt.quantity);
  if (mengde > 0 && ENHET[enhet]) return lag(mengde, enhet, "felt");

  const navn = String(produkt.name || "").toLowerCase();
  const flerpakning = navn.match(/(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(kg|kilo|g|gram|l|liter|dl|cl|ml)\b/);
  if (flerpakning) {
    const antall = Number(flerpakning[1]);
    const per = tall(flerpakning[2]);
    if (antall > 1 && per > 0) return lag(antall * per, flerpakning[3], "navn");
  }
  const enkel = navn.match(/(\d+(?:[.,]\d+)?)\s*(kg|kilo|g|gram|l|liter|litre|dl|cl|ml|stk|st)\b/);
  if (enkel) {
    const verdi = tall(enkel[1]);
    if (verdi > 0) return lag(verdi, enkel[2], "navn");
  }
  return ukjent("mengde og enhet er ikke oppgitt");
}

export function beskrivStorrelse(storrelse) {
  if (!storrelse || storrelse.ukjent) return "ukjent pakning";
  const mengde = String(storrelse.mengde).replace(".", ",");
  return `${mengde} ${storrelse.enhet}`;
}