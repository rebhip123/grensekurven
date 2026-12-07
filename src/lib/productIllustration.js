import { normalizeSearch } from "../../base44/shared/catalogPolicy.js";

// Presentation only. Never use these types as evidence of product identity,
// matching, quantity, ingredients, price or an actual product photograph.
// Match explicit names, not a broad store category or a brand alone.
const RULES = [
  ["diaper", /\b(?:bleie(?:r)?|buksebleie(?:r)?|bloja|blojor|byxbloja|byxblojor)\b/],
  ["wipes", /vatserviett|vatservett|baby wipes|babywipes/],
  ["babyfood", /barnemat|barnmat|babymat|babygr[oø]t|barnegr[oø]t|barngr[oø]t|fruktmums|flerkornsgrot/],
  ["formula", /morsmelkerstatning|modersmjolksersattning|mjolkersattning|tilskuddsblanding|tillskottsnaring|\bnan\s*(?:pro|sensilac|[1-4])\b|babysemp|combiotik/],
  ["bacon", /bacon|pancetta/],
  ["sausage", /polse|polser|korv|salami|chorizo|wiener|falukorv/],
  ["chicken", /kyllingfilet|kycklingfil[eé]|kycklingfile|kyllingbryst|minutstrimlor/],
  ["mince", /kjottdeig|karbonadedeig|kottfars|notfars|blandfars|flaskfars/],
  ["steak", /\bbiff(?:snadder|strimler)?\b|entrecote|ytrefilet|indrefilet|ryggbiff|oxfile/],
  ["cheese", /gulost|hvitost|jarlsberg|norvegia|gouda|cheddar|hushallsost|prastost|graddost|herrgardsost|revet ost|riven ost/],
  ["butter", /margarin|smorgasmargarin|meierismor|\bsmor\b/],
  ["milk", /\b(?:melk|mjolk|helmelk|lettmelk|mellanmjolk|standardmjolk)\b/],
  ["egg", /\b(?:egg|eggs|agg)\b/],
  ["coffee", /\b(?:kaffe|filterkaffe|bryggkaffe|mellanrost|morkrost|coffee|espresso)\b/],
  ["soda", /coca[\s-]?cola|\bcola\b|pepsi|zingo|7up|sprite|fanta|\bbrus\b|\blask\b/],
  ["energy", /energidr|\bred bull\b|\bmonster energy\b/],
  ["juice", /juice|apelsinjuice|appelsinjuice/],
  ["sauce", /pastas[aå]s|pastasaus|tomats[aå]s|tomatsaus|passerade tomater/],
  ["pasta", /spaghetti|spagetti|penne|makaron|fusilli|\bpasta\b/],
  ["pizza", /\bpizza\b|frossenpizza|frystpizza|grandiosa/],
  ["chocolate", /sjokolade|choklad/],
  ["candy", /godis|godteri|vingummi|lakris|lakrits|karamell|ahlgrens bilar/],
  ["chips", /\bchips\b|potatischips/],
  ["banana", /banan/],
  ["bread", /\b(?:brod|limpa|rundstykke|rundstykker|fralla|frallor)\b/],
];

export function illustrationFor(product) {
  if (!product || product.is_demo || product.is_variant_group) return null;
  const name = normalizeSearch(String(product.name || "")).replace(/[-_]/g, " ");
  const category = normalizeSearch(String(product.category || ""));
  // Never suggest food for pet food, equipment, mixed offers or accessories.
  if (/^(?:djur|tobak|fritid|skonhet)(?:\s*>|$)|leksaker|pussel/.test(category) ||
      /kattgodis|hundgodis|kattemat|hundemat|kattmat|hundmat|kaffefilter|kaffekaps|kapslar|kaffemaskin|grillkol|grilltillbehor|pizza(?:deg|deig)|pizzabotten|ostbagar|ostkrokar|ostkex|ostchips|kryddsmor|chokladmjolk|sjokolademelk|kokosmjolk|kokosmelk|kondensert|kondenserad|nuggets|vegansk|vegetarisk|vegetabilsk/.test(name)) return null;
  // Prefer no illustration when a name combines distinct item types.
  if (/\b(?:utvalgte|utvalda|assorterte|blandade varor|sortiment)\b/.test(name)) return null;
  return RULES.find(([, pattern]) => pattern.test(name))?.[0] || null;
}

export function productImageChoice(product, failedSource = null) {
  const url = typeof product?.image_url === "string" && product.image_url.trim() ? product.image_url : null;
  if (url && url !== failedSource) return { kind: "photo", url };
  const type = illustrationFor(product);
  return type ? { kind: "illustration", type } : { kind: "icon" };
}
