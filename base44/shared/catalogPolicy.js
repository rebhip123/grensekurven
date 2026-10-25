export const CATEGORIES = [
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
export function searchTerms(query) {
  const term = normalizeSearch(query).trim().slice(0, 80);
  return term ? [term, ...(SYNONYMS[term] || [])] : [];
}
export function productMatchesQuery(product, query) {
  const terms = searchTerms(query);
  const text = normalizeSearch(
    [
      product.name,
      product.brand,
      product.barcode,
      product.category,
      product.variant_description,
    ]
      .filter(Boolean)
      .join(" "),
  );
  return !terms.length || terms.some((term) => text.includes(term));
}
