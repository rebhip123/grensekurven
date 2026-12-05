export const CATEGORIES = [
  {
    id: "baby",
    name: "Baby og barn",
    pattern: /morsmelkerstatning|modersmjölksersättning|tilskuddsblanding|tillskottsnäring|babysemp|\bnan\s*(?:pro|sensilac|[1-4])\b|combiotik|bleier?\b|blöj(?:a|or)\b|buksebleier?|byxblöj(?:a|or)|babygrøt|babygröt|barnegrøt|barngröt|barnemat|barnmat|babymat|våtserviett(?:er)?|våtservett(?:er)?|baby wipes|babywipes|\b(?:libero|pampers)\s+(?:touch|comfort|up\s*&\s*go|premium protection|baby dry|pants|swaddlers)\b|välling|velling|\bspädbarn\b|\bspedbarn\b/i,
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
  const raw = String(product?.category || "").trim();
  const name = String(product?.name || "");
  const text = [name, raw].filter(Boolean).join(" ");
  const normalized = normalizeSearch(raw);
  const named = normalizeSearch(name);
  // Do not mistake pet treats, toys or grill equipment for groceries.
  if (/^(?:djur|tobak|fritid|skonhet)(?:\s*>|$)/.test(normalized) || /^barn\s*>\s*leksaker/.test(normalized)) return "other";
  // Baby classification must precede milk, fruit and other food categories.
  if (/^(?:baby|barneprodukter|barnprodukter|baby och barn|baby og barn|barn)(?:\s*>\s*|$)/i.test(raw) &&
      !/leksaker|spel|pussel/i.test(raw)) return "baby";
  if (CATEGORIES[0].pattern.test(text)) return "baby";
  // Specific product types win over broad or misleading store categories.
  if (/sjokolade|choklad|godteri|godis|lakris|lakrits|\bchips\b|ostbagar|kjeks|ostkex|sour cola skulls|karamell|\bcandy\b/.test(named)) return "sweets";
  if (/\b(?:pizza(?:rull|ruller|snurr|snurrer)?|grandiosa|pommes)\b|potet(?:er)?\b|potteter|potatis/.test(named)) return "pantry";
  if (/kaffe|coffee|espresso/.test(named)) return "coffee";
  if (/juice|saft|cola|pepsi|red bull|energidr|zingo|7up/.test(named) ||
      /^monster(?: energy)?$/i.test(String(product?.brand || "").trim())) return "drinks";
  // Navngitte grensehandelvarer som ikke fanges av de brede kildemønstrene.
  if (/\b(?:blandfars|notfars|flaskfars|karbonadedeig|andebryst|ankbrost|(?:angus|hamburg|cheese)?burg(?:er|are)(?:e|r|ne|na)?|hamburgare|schnitzel|cordon bleu|juleskinke|julskinka|skinke|skinka)\b/.test(named)) return "meat";
  if (/\b(?:jarlsberg|cheddar|brie|camembert|edamer|edam|melange|margarin)\b/.test(named)) return "dairy";
  if (/\b(?:vingummi|vingummin|gelégodis|gelegodis|gelatgodis)\b/.test(named)) return "sweets";
  if (/\b(?:sild|sill|laks|lax|torsk|makrell|makrill)\b/.test(named)) return "pantry";
  const aliases = {
    "kjott": "meat", "kjott og bacon": "meat", "kylling og fjaerkre": "meat",
    "kott": "meat", "kott, chark & fagel": "meat",
    "ost": "dairy", "meieri": "dairy", "meieri & egg": "dairy", "ost og meieri": "dairy",
    "drikke": "drinks", "dryck": "drinks", "brus og drikke": "drinks",
    "kaffe og te": "coffee", "kaffe": "coffee",
    "snacks & godteri": "sweets", "godteri og snacks": "sweets", "bakevarer og kjeks": "sweets",
    "frysevarer": "pantry", "middag": "pantry", "middagstilbehor": "pantry",
    "mat og tilbehor": "pantry", "bakeri": "pantry",
    "palegg & frokost": "pantry", "frukt og gronnsaker": "produce",
    "frukt og gront": "produce",
  };
  const canonical = CATEGORIES.find((c) => c.id === normalized || normalizeSearch(c.name) === normalized);
  if (canonical) return canonical.id;
  // Prefer the product name before generic raw categories like "Pålegg & frokost".
  const fromName = CATEGORIES.find((c) => c.pattern.test(name))?.id;
  if (fromName) return fromName;
  if (Object.hasOwn(aliases, normalized)) return aliases[normalized];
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
  ["buksebleie", "buksebleier", "byxbloja", "byxblojor"],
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
