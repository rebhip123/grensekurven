// Leser egenskaper fra et produkt og gjør dem sammenlignbare på tvers av
// norsk og svensk. Bare det som faktisk står i navn, merke eller
// variantbeskrivelse blir konkludert med; alt annet havner i `ukjente`.

import {
  TYPER,
  ETTERSLEP,
  KJOTTSLAG,
  FISKART,
  MELKEKLASSE,
  SMAK,
  PROSESS,
  TILSTAND,
  KOSTHOLD,
  PLANTEBASERT,
  KREVDE,
  DYREFOR,
  BASIS,
  PROTEIN,
  RETTORD,
  RETTKATEGORI,
  STOPPORD,
  MERKE_ALIAS,
} from "./ordbok.js";
import { normaliser, ordsett, har, lesStorrelse, tall } from "./tekst.js";

function kanoniske(sett, lexikon) {
  const treff = [];
  for (const [key, aliaser] of Object.entries(lexikon)) {
    if (aliaser.some((alias) => har(sett, alias))) treff.push(key);
  }
  return treff.sort();
}

export function finnType(sett) {
  for (const type of TYPER) {
    const treff =
      type.no.some((alias) => har(sett, alias)) ||
      type.se.some((alias) => har(sett, alias));
    if (treff) return type;
  }
  return null;
}

export function normaliserMerke(merke) {
  const navn = normaliser(merke);
  return MERKE_ALIAS[navn] || navn || null;
}

function lesFett(produkt) {
  const tekst = [produkt.name, produkt.variant_description]
    .filter(Boolean)
    .join(" ");
  const treff = tekst.match(/(\d+(?:[.,]\d+)?)\s*%/);
  return treff ? tall(treff[1]) : null;
}

// MME krever samme merke, serie, trinn og variant. Trinnet er tallet i navnet,
// serien er produktlinjen (Pro, BabySemp, Sensilac) og varianten er variantnavnet.
function lesMme(type, sett, merke) {
  if (!type || type.key !== "mme") return null;
  const serie = sett.tokens.has("pro")
    ? "pro"
    : sett.tokens.has("sensilac")
      ? "sensilac"
      : sett.tokens.has("babysemp")
        ? "babysemp"
        : sett.tokens.has("combiotik")
          ? "combiotik"
          : null;
  const trinn = ["1", "2", "3", "4"].find((tallet) => sett.tokens.has(tallet)) || null;
  const varianter = ["sensipro", "sensisoft", "combiotik"].filter((v) => sett.tokens.has(v));
  const variant = varianter.length
    ? `${varianter.sort().join("+")}${sett.tokens.has("plus") ? "+" : ""}`
    : null;
  const merker = ["nan", "semper", "hipp"];
  const funnet =
    merker.find((m) => sett.tokens.has(m)) ||
    (merke ? merker.find((m) => merke.startsWith(m)) : null) ||
    merke ||
    null;
  return { merke: funnet, serie, trinn, variant };
}

// Produktområdet leses før ingrediensene: er varen dyrefôr, og er den et
// sammensatt måltid eller en råvare? Bare navn, variant og kategori teller –
// merke alene avgjør aldri hvem varen er for. Alt som ikke er dokumentert som
// dyrefôr regnes som menneskemat.
function lesOmraade(produkt = {}) {
  const navn = ordsett(produkt.name, produkt.variant_description);
  const kategori = ordsett(produkt.category);
  const dyrefor = DYREFOR.some((alias) => har(navn, alias) || har(kategori, alias));
  const basis = BASIS.filter((alias) => har(navn, alias));
  const protein = PROTEIN.filter((alias) => har(navn, alias));
  // Et måltid har både en base og en proteinkilde i navnet, eller et eksplisitt
  // rettord. En råvare har bare den ene.
  const sammensatt =
    (basis.length > 0 && protein.length > 0) ||
    RETTORD.some((alias) => har(navn, alias)) ||
    RETTKATEGORI.some((alias) => har(kategori, alias));
  return {
    malgruppe: dyrefor ? "dyr" : "menneske",
    sammensatt,
    komponenter: [...new Set([...basis, ...protein])],
  };
}

function finnUkjente(egenskaper) {
  const krav = (egenskaper.type && KREVDE[egenskaper.type.key]) || [];
  return krav.filter((navn) => !egenskaper[navn] || egenskaper[navn].length === 0);
}

export function lesProdukt(produkt = {}) {
  const sett = ordsett(produkt.name, produkt.brand, produkt.variant_description);
  // Produkttypen leses bare fra navn og merke. Variantbeskrivelsen er butikkens
  // fritekst og kan nevne flere varer i samme pakning («Utvalgte pålegg»), så den
  // brukes til egenskaper – ikke til å avgjøre hva varen er.
  const type = finnType(ordsett(produkt.name, produkt.brand));
  const omraade = lesOmraade(produkt);
  const merke = normaliserMerke(produkt.brand);
  const plantebasert = PLANTEBASERT.some((alias) => har(sett, alias));
  const kjottslag = kanoniske(sett, KJOTTSLAG);
  // Produkttypen kan selv fastslå kjøttslaget (bacon er svin, kalkonbacon er
  // kalkun). Det er en dokumentert egenskap ved typen, ikke en gjetning. En
  // plantebasert vare arver aldri kjøttslaget fra produkttypen.
  if (type?.kjott && !plantebasert && !kjottslag.includes(type.kjott)) {
    kjottslag.push(type.kjott);
  }

  const egenskaper = {
    id: produkt.id || null,
    navn: produkt.name || "",
    merke,
    strekkode: produkt.barcode || null,
    type: type ? { key: type.key, etikett: type.etikett, familie: type.familie } : null,
    kjottslag: kjottslag.sort(),
    plantebasert,
    malgruppe: omraade.malgruppe,
    sammensatt: omraade.sammensatt,
    komponenter: omraade.komponenter,
    // Et tilbud som dekker flere varianter er ikke én vare, uansett hvor mange
    // likheter teksten ellers viser.
    variantgruppe: produkt.is_variant_group === true,
    fiskart: kanoniske(sett, FISKART),
    melkeklasse: kanoniske(sett, MELKEKLASSE),
    smak: kanoniske(sett, SMAK),
    brusSukker: type?.key === "brus" ? kanoniske(sett, {
      sukkerfri: ["zero", "colazero", "sukkerfri", "sukkerfritt", "sockerfri", "sockerfritt", "utan socker", "uten sukker", "light"],
      sukker: ["original", "original taste", "orig", "med sukker", "med socker"],
    }) : [],
    brusKoffein: type?.key === "brus" ? kanoniske(sett, {
      koffeinfri: ["koffeinfri", "koffeinfritt", "caffeine free", "uten koffein", "utan koffein"],
      koffein: ["med koffein", "contains caffeine"],
    }) : [],
    prosess: kanoniske(sett, PROSESS),
    tilstand: kanoniske(sett, TILSTAND),
    kosthold: kanoniske(sett, KOSTHOLD),
    etterslep: type && ETTERSLEP[type.key] ? kanoniske(sett, ETTERSLEP[type.key]) : [],
    fett: lesFett(produkt),
    storrelse: lesStorrelse(produkt),
    mme: lesMme(type, sett, merke),
    navneord: [...sett.tokens].filter(
      (token) => token.length > 2 && !STOPPORD.includes(token) && token !== merke,
    ),
  };
  egenskaper.ukjente = finnUkjente(egenskaper);
  return egenskaper;
}