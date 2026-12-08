// Only sourced sale-unit GTINs; no product or price writes.
// Names are intentionally strict: conflicting descriptions fall back to the ordinary product view.
export const SOFT_DRINK_PACKS = [
  {
    "variant": "Sprite Original",
    "brand": "sprite",
    "ml": 500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112634129"
  },
  {
    "variant": "Sprite Original",
    "brand": "sprite",
    "ml": 1500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112634136"
  },
  {
    "variant": "Sprite Zero",
    "brand": "sprite",
    "ml": 500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112633795"
  },
  {
    "variant": "Sprite Zero",
    "brand": "sprite",
    "ml": 1500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112633801"
  },
  {
    "variant": "Fanta Appelsin (redusert sukker)",
    "brand": "fanta",
    "ml": 500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112650709"
  },
  {
    "variant": "Fanta Appelsin (redusert sukker)",
    "brand": "fanta",
    "ml": 1500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112650716"
  },
  {
    "variant": "Fanta Appelsin (uten tilsatt sukker)",
    "brand": "fanta",
    "ml": 500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112595581"
  },
  {
    "variant": "Fanta Appelsin (uten tilsatt sukker)",
    "brand": "fanta",
    "ml": 1500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112597356"
  },
  {
    "variant": "Fanta Exotic",
    "brand": "fanta",
    "ml": 500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112636901"
  },
  {
    "variant": "Fanta Exotic",
    "brand": "fanta",
    "ml": 1500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112597363"
  },
  {
    "variant": "Fanta Exotic Zero",
    "brand": "fanta",
    "ml": 1500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112690095"
  },
  {
    "variant": "Fanta Exotic Zero",
    "brand": "fanta",
    "ml": 500,
    "count": 1,
    "kind": "Flaske",
    "code": "5000112629705"
  },
  {
    "variant": "Fanta Exotic Zero",
    "brand": "fanta",
    "ml": 330,
    "count": 1,
    "kind": "Boks",
    "code": "5000112512748"
  },
  {
    "variant": "Fanta Exotic Zero",
    "brand": "fanta",
    "ml": 330,
    "count": 20,
    "kind": "Boks",
    "code": "5449000089021"
  },
  {
    "variant": "Zingo Appelsin",
    "brand": "zingo",
    "ml": 330,
    "count": 1,
    "kind": "Flaske",
    "code": "7310070000163"
  },
  {
    "variant": "Zingo Appelsin",
    "brand": "zingo",
    "ml": 1500,
    "count": 1,
    "kind": "Flaske",
    "code": "7310070378507"
  },
  {
    "variant": "Zingo Appelsin",
    "brand": "zingo",
    "ml": 330,
    "count": 10,
    "kind": "Boks",
    "code": "7310074006253"
  },
  {
    "variant": "Zingo Appelsin",
    "brand": "zingo",
    "ml": 330,
    "count": 20,
    "kind": "Boks",
    "code": "7310074009308"
  },
  {
    "variant": "Zingo Appelsin Zero",
    "brand": "zingo",
    "ml": 500,
    "count": 1,
    "kind": "Flaske",
    "code": "7310070004482"
  },
  {
    "variant": "Zingo Appelsin Zero",
    "brand": "zingo",
    "ml": 1500,
    "count": 1,
    "kind": "Flaske",
    "code": "7310070004505"
  },
  {
    "variant": "Zingo Appelsin Zero",
    "brand": "zingo",
    "ml": 330,
    "count": 6,
    "kind": "Boks",
    "code": "7310072000765"
  },
  {
    "variant": "7UP Free",
    "brand": "7up",
    "ml": 330,
    "count": 1,
    "kind": "Boks",
    "code": "7044610876375"
  },
  {
    "variant": "7UP Free",
    "brand": "7up",
    "ml": 500,
    "count": 1,
    "kind": "Flaske",
    "code": "7310070005694"
  }
];
const byCode = new Map(SOFT_DRINK_PACKS.map(p=>[p.code,p]));
const normalize = value => String(value || "").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/7\s*-\s*up/g,"7up").replace(/[^a-z0-9]+/g," ").trim();
const names = {
  "Sprite Original": /^(?:sprite)(?: original)?$/,
  "Sprite Zero": /^sprite (?:zero(?: sugar)?|sukkerfri|sockerfri)$/,
  "Fanta Appelsin (redusert sukker)": /^fanta (?:appelsin|apelsin|orange) (?:reduced sugar|redusert sukker)$/,
  "Fanta Appelsin (uten tilsatt sukker)": /^fanta (?:appelsin|apelsin|orange) (?:no sugar added|uten tilsatt sukker|utan tillsatt socker)$/,
  "Fanta Exotic": /^fanta exotic$/,
  "Fanta Exotic Zero": /^fanta (?:exotic (?:zero(?: sugar)?|no sugar|sukkerfri|sockerfri)|zero(?: sugar)? exotic)$/,
  "Zingo Appelsin": /^zingo (?:appelsin|apelsin|orange)$/,
  "Zingo Appelsin Zero": /^zingo (?:appelsin|apelsin|orange) (?:zero(?: sugar)?|sockerfri|sukkerfri)$/,
  "7UP Free": /^7up (?:free(?: zero)?|zero(?: sugar)?|sukkerfri|sockerfri)$/,
};
export function softDrinkPack(p) {
  if (!p || p.is_variant_group || p.is_demo || p.is_sample || p.package_uncertain || p.sold_by_weight) return null;
  const entry = byCode.get(String(p.barcode || "").replace(/^0+/,""));
  if (!entry) return null;
  const brand = normalize(p.brand).replace(/ /g,"");
  if (brand && brand !== entry.brand) return null;
  let name = normalize(p.name).replace(/^(?:lask|brus) /,"");
  if (!name.startsWith(entry.brand) && brand) name = entry.brand+" "+name;
  const variant = normalize(p.variant_description);
  // Any extra description is either the same exact variant, a known synonym,
  // or the exact variant suffix. Unrecognized text is not silently ignored.
  const pattern = names[entry.variant];
  if (!pattern.test(name) && !(variant && pattern.test(name+" "+variant))) return null;
  if (variant && !pattern.test(name+" "+variant) && !pattern.test(entry.brand+" "+variant) &&
      !pattern.test(variant) && variant !== name) return null;
  return entry;
}
export function softDrinkFilter(variant) {
  const codes = SOFT_DRINK_PACKS.filter(p=>p.variant===variant).map(p=>p.code);
  return { barcode:{ $in:[...new Set(codes.flatMap(code=>[code,code.padStart(13,"0"),code.padStart(14,"0")]))] } };
}
export const isSoftDrinkVariant = variant => Object.hasOwn(names,variant);
