export const CATEGORIES = [
  {
    id: "baby",
    name: "Baby og barn",
    pattern: /morsmelkerstatning|modersmjölksersättning|tilskuddsblanding|tillskottsnäring|babysemp|\bnan\s*(?:pro|sensilac|[1-4])\b|combiotik|bleier?\b|blöj(?:a|or)\b|buksebleier?|byxblöj(?:a|or)|babygrøt|babygröt|barnemat|barnmat|babymat|våtserviett(?:er)?|våtservett(?:er)?|baby wipes|babywipes|\b(?:libero|pampers)\s+(?:touch|comfort|up\s*&\s*go|premium protection|baby dry|pants|swaddlers)\b|välling|velling|\bspädbarn\b|\bspedbarn\b/i,
  },
  {
    id: "meat",
    name: "Kjøtt og bacon",
    pattern:
      /kjøtt|kott|køtt|kött|bacon|flesk|falukorv|ribbe|storfe|biff|kylling|kyckling|kalkun|partyving|nugget/i,
  },
  {
    id: "dairy",
    name: "Ost og meieri",
    pattern:
      /ost|gouda|melk|mjölk|yoghurt|yogurt|smør|smör|fløte|grädde|mejeri|meieri|feta/i,
  },
  {
    id: "drinks",
    name: "Brus og drikke",
    pattern:
      /cola|pepsi|zingo|7up|brus|läsk|red bull|energidr|drikke|dryck|saft|juice/i,
  },
  {
    id: "coffee",
    name: "Kaffe og te",
    pattern: /kaffe|coffee|espresso|\bte\b/i,
  },
  {
    id: "sweets",
    name: "Godteri og snacks",
    pattern: /godis|godteri|sjokolade|choklad|chips|snacks|kex|kjeks/i,
  },
  {
    id: "pantry",
    name: "Mat og tilbehør",
    pattern:
      /pizza|pasta|ris\b|potet|potatis|brød|bröd|egg|ägg|gratin|mel\b|mjöl|frys|fryst/i,
  },
  {
    id: "produce",
    name: "Frukt og grønt",
    pattern: /banan|gulr|morot|frukt|grønt|grönt|grønnsak|tomat|eple|äpple/i,
  },
];

export function categoryFor(product) {
  const text = [product?.name, product?.category].filter(Boolean).join(" ");
  return CATEGORIES.find((c) => c.pattern.test(text))?.id || "other";
}

export function normalizeSearch(text = "") {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae");
}

const SYNONYMS = {
  melk: ["mjolk"],
  kjott: ["kott", "notfars", "kyckling"],
  kjottdeig: ["kottfars", "notfars"],
  kylling: ["kyckling"],
  smor: ["smor"],
  brod: ["brod"],
  brus: ["lask", "cola", "pepsi", "zingo", "7up"],
  godteri: ["godis", "choklad"],
  flote: ["gradde"],
  gulrot: ["morot"],
};

// Søkeord hjelper bare med å finne varer. De dokumenterer aldri at to varer
// er like, og brukes ikke av prisvalg, kandidatmotor eller godkjenning.
const WORD_GROUPS = [
  ["barnemat", "barnmat", "babymat"],
  ["vatserviett", "vatservietter", "vatservett", "vatservetter", "baby wipes", "babywipes"],
  ["melk", "mjolk"],
  ["kjottdeig", "kottfars", "notfars"],
  ["kylling", "kyckling"],
  ["kyllingfilet", "kycklingfile"],
  ["kalkunbacon", "kalkonbacon"],
  ["strimlet", "strimlad", "strimlor", "minutstrimlor"],
  ["laktosefri", "laktosfri"],
  ["melkefri", "mjolkfri"],
  ["flote", "gradde"],
  ["gulrot", "morot"],
  ["godteri", "godis"],
  ["sjokolade", "choklad"],
  ["kjeks", "kex"],
  ["bleie", "bleier", "bloja", "blojor", "byxbloja", "byxblojor"],
  ["buksebleie", "buksebleier", "byxbloja", "byxblojor", "pants"],
  ["babygrøt", "babygrot", "barnegrøt", "barnegrot", "barngrot"],
  ["morsmelkerstatning", "modersmjolksersattning", "mjolkersattning"],
  ["tilskuddsblanding", "tillskottsnaring"],
];
const MME_TERMS = [
  "morsmelkerstatning",
  "modersmjolksersattning",
  "mjolkersattning",
  "tilskuddsblanding",
  "tillskottsnaring",
  "babysemp",
  "nan",
  "hipp combiotik",
];

function words(text) {
  return normalizeSearch(text)
    // NAN2 og 550g skal også kunne finnes som «NAN 2» og «550 g».
    .replace(/(\p{L})(\d)/gu, "$1 $2")
    .replace(/(\d)(\p{L})/gu, "$1 $2")
    .match(/[\p{L}\p{N}]+(?:[.,]\d+)?/gu) || [];
}

function alternatives(word) {
  return [
    ...new Set([
      word,
      ...(SYNONYMS[word] || []),
      ...WORD_GROUPS.filter((group) => group.includes(word)).flat(),
      ...(word === "mme" ? MME_TERMS : []),
    ]),
  ];
}

function containsWords(haystack, term) {
  const needle = words(term);
  return (
    needle.length > 0 &&
    needle.every((word) =>
      haystack.some((candidate) => {
        // Tall, enheter og NAN må være hele ord. Andre ord kan være starten
        // på et navn, også når bare 1–3 bokstaver er skrevet. Merke og serie
        // kan stå i ulike felt; HiPP alene betyr ikke morsmelkerstatning.
        const exact = /^\d/.test(word) ||
          ["nan", "g", "kg", "l", "ml", "st", "stk"].includes(word);
        return exact ? candidate === word : candidate.startsWith(word);
      }),
    )
  );
}

function mmeStageMatches(product, queryWords) {
  if (!queryWords.some((word) =>
    word === "mme" || word === "combiotik" || MME_TERMS.includes(word))) return true;
  const stageNumbers = (tokens) => tokens.filter((word, index) =>
    /^[1-4]$/.test(word) && tokens[index - 1] !== "x" &&
    ![
      "x", "g", "kg", "l", "ml", "st", "stk", "pack", "pakk", "pakke", "pakker",
      "boks", "bokser", "mnd", "maned", "maneder", "man", "manad", "manader", "ar",
    ].includes(tokens[index + 1]));
  const requested = stageNumbers(queryWords);
  if (!requested.length) return true;
  // I et MME-søk skal trinnet være oppgitt i navn eller variant, aldri bare
  // i pakningsetiketten. Navnet går foran generell beskrivelsestekst.
  const named = stageNumbers(words(product.name || ""));
  const recorded = named.length ? named : stageNumbers(words(product.variant_description || ""));
  return requested.every((stage) => recorded.includes(stage));
}

export function searchTerms(query) {
  const term = normalizeSearch(query).trim().slice(0, 80);
  return term ? [term, ...(SYNONYMS[term] || [])] : [];
}
export function productMatchesQuery(product, query) {
  const term = normalizeSearch(query).trim().slice(0, 80);
  if (!term) return true;
  // En full strekkode skal ikke treffe en annen kode eller et tall i fritekst.
  if (/^\d{8,14}$/.test(term)) return String(product.barcode || "") === term;
  const queryWords = words(term);
  if (!queryWords.length) return false;
  if (!mmeStageMatches(product, queryWords)) return false;
  // A generic diaper search can include both types, but a pants query must
  // never expand to plain diapers. English Pants and Swedish byxblöja are valid.
  if (queryWords.some(w => ["buksebleie", "buksebleier", "byxbloja", "byxblojor", "pants"].includes(w))) {
    const text = normalizeSearch([product.name, product.variant_description, product.category].filter(Boolean).join(" "));
    if (!/\\b(?:bukseblei\\w*|byxbloj\\w*|pants)\\b/.test(text)) return false;
  }
  const text = words(
    [
      product.name,
      product.brand,
      product.category,
      product.variant_description,
      product.package_label,
    ]
      .filter(Boolean)
      .join(" "),
  );
  // Alle oppgitte ord kreves, men hvert ord kan stå på norsk eller svensk og
  // i ulike produktfelt. Merke, trinn, variant og pakning blir ikke valgfritt
  // fordi et generelt ord som MME eller melk er oversatt.
  return queryWords.every((word) =>
    alternatives(word).some((alternative) => containsWords(text, alternative)),
  );
}
