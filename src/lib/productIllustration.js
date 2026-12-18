import { normalizeSearch } from "../../base44/shared/catalogPolicy.js";

// Presentation only. Never use these types as evidence of product identity,
// matching, quantity, ingredients, price or an actual product photograph.
// Match explicit names, not a broad store category or a brand alone.
const RULES = [
  ["diaper", /\b(?:bleie(?:r)?|buksebleie(?:r)?|bloja|blojor|byxbloja|byxblojor)\b/],
  ["wipes", /vatserviett|vatservett|baby wipes|babywipes/],
  ["babyfood", /barnemat|barnmat|babymat|babygr[oø]t|barnegr[oø]t|barngr[oø]t|fruktmums|flerkornsgrot/],
  ["formula", /morsmelkerstatning|modersmjolksersattning|mjolkersattning|tilskuddsblanding|tillskottsnaring|\bnan\s*(?:pro|sensilac|[1-4])\b|babysemp|combiotik/],
  ["brie", /^(?:(?:koli)?brie(?:ost|\s+(?:ost|vitmogelost|hvitmuggost))?)(?:\s+\d+(?:[.,]\d+)?\s*%)?(?:\s+\d+(?:[.,]\d+)?\s*(?:g|kg))?$/],
  ["feta", /\b(?:fetaost|feta|salladsost|salatost)\b/],
  ["goatcheese", /\b(?:getost|chevre)\b/],
  ["spreadcheese", /mjukost|smoreost|baconost|kremost|farskost/],
  ["ribs", /\b(?:ribbe|familieribbe|tynnribbe)\b/],
  ["yogurt", /yoghurt|yogurt/],
  ["cookedmeatballs", /^(?:(?:ferdigstekte?|stekte?|fardigstekta|stekta|fardiglagade)\s+)?(?:(?:kalkun|kalkon|kylling|kyckling|storfe|not|flask)\s*)?(?:kjottboller|kottbullar)(?:\s+(?:ferdigstekte?|stekte?|fardigstekta|stekta|fardiglagade|fryst|frossen|frosne|klassiske|klassiska|sma fina))*?(?:\s+\d+(?:[.,]\d+)?\s*(?:g|kg))?$/],
  ["turkeyroast", /^(?:kalkunbrystste[kg]|kalkonbroststek|kalkunbryststeg)(?:\s+(?:fryst|frossen|fersk|ra|smormarinert|smormarinerad))*?(?:\s+\d+(?:[.,]\d+)?\s*(?:g|kg))?$/],
  ["turkeybacon", /^(?:kalkonbacon|kalkunbacon)(?:\s+(?:skivat|skivad|skivet|rokt|roket|varmrokt|varmroket|[0-9]+\s*pack))*?(?:\s+\d+(?:[.,]\d+)?\s*(?:g|kg))?$/],
  ["dicedbacon", /^(?:(?:bacon\s*(?:terninger?|tarningar?)|(?:ternet|ternede|tarnad|tarnat) bacon|terninger av bacon))(?:\s+(?:ekonomipack|ojamna|rokt|roket|fryst|frossen|fersk|ra|naturell))*?(?:\s+\d+(?:[.,]\d+)?\s*(?:g|kg))?$/],
  ["bacon", /bacon|pancetta/],
  ["sausage", /polse|polser|korv|salami|chorizo|wiener|falukorv/],
  ["chicken", /kyllingfilet|kycklingfil[eé]|kycklingfile|kyllingbryst|minutstrimlor|strimlet kylling|strimlad kyckling/],
  ["mince", /kjottdeig|karbonadedeig|kottfars|notfars|blandfars|flaskfars/],
  ["steak", /\bbiff(?:snadder|strimler)?\b|entrecote|ytrefilet|indrefilet|ryggbiff|oxfile/],
  ["shreddedmozzarella", /^(?:(?:revet|riven|rivet) mozzarella|mozzarella (?:revet|riven|rivet))(?: ost)?(?:\s+\d+(?:[.,]\d+)?\s*(?:g|kg))?$/],
  ["cheese", /gulost|hvitost|jarlsberg|norvegia|gouda|cheddar|hushallsost|prastost|graddost|herrgardsost|revet ost|riven ost/],
  ["butter", /margarin|smorgasmargarin|meierismor|\bsmor\b/],
  ["milk", /\b(?:melk|mjolk|helmelk|lettmelk|mellanmjolk|standardmjolk)\b/],
  ["egg", /\b(?:egg|eggs|agg)\b/],
  // Kaffekapsler er en dagligvare, ikke utstyr. Maskiner og filtre holdes
  // utenfor over, så en kapsel aldri forveksles med en kaffemaskin.
  ["capsule", /kaffekaps(?:el|lar|ler)|kaffepods?|kapselkaffe|espressokaps(?:el|lar|ler)|espresso\s*kaps(?:el|lar|ler)|nespresso/],
  ["coffee", /\b(?:kaffe|filterkaffe|bryggkaffe|mellanrost|morkrost|coffee|espresso)\b/],
  ["tropicalsoda", /^fanta (?:exotic(?: zero(?: sugar)?)?|zero sugar exotic)(?:\s+\d+(?:[.,]\d+)?\s*(?:ml|cl|l))?$/],
  ["soda", /coca[\s-]?cola|\bcola\b|pepsi|zingo|7up|sprite|fanta|\bbrus\b|\blask\b/],
  ["energy", /energidr|\bred bull\b|\bmonster energy\b/],
  ["juice", /juice|apelsinjuice|appelsinjuice/],
  ["crunchypeanutbutter", /^(?:peanottsmor|jordnotssmor|peanut butter) (?:crunchy|chunky|grov|grovt)(?:\s+\d+(?:[.,]\d+)?\s*(?:g|kg))?$/],
  ["soysauce", /^(?:soyasaus|sojasaus|sojasas|soy sauce)(?:\s+\d+(?:[.,]\d+)?\s*(?:ml|cl|l))?$/],
  ["sauce", /pastas[aå]s|pastasaus|tomats[aå]s|tomatsaus|passerade tomater/],
  ["pasta", /spaghetti|spagetti|penne|makaron|fusilli|\bpasta\b/],
  ["pizza", /\bpizza\b|frossenpizza|frystpizza|grandiosa/],
  ["chocolate", /sjokolade|choklad/],
  ["candy", /godis|godteri|vingummi|lakris|lakrits|karamell|ahlgrens bilar/],
  ["chips", /\bchips\b|potatischips|potetgull|grillchips/],
  ["banana", /\bbanan(?:er|or)?\b/],
  ["oats", /^havregryn(?:\s+\d+(?:[.,]\d+)?\s*(?:g|kg))?$/],
  ["bread", /\b(?:brod|limpa|rundstykke|rundstykker|fralla|frallor)\b/],
];

export function illustrationFor(product) {
  if (!product || product.is_demo || product.is_variant_group) return null;
  const name = normalizeSearch(String(product.name || "")).replace(/[-_]/g, " ");
  const category = normalizeSearch(String(product.category || ""));
  // Never suggest food for pet food, equipment, mixed offers or accessories.
  if (/^(?:djur|tobak|fritid|skonhet)(?:\s*>|$)|leksaker|pussel/.test(category) ||
      /kattgodis|hundgodis|kattemat|hundemat|kattmat|hundmat|kaffefilter|kaffemaskin|kapselmaskin|kapselautomat|grillkol|grilltillbehor|pizza(?:deg|deig)|pizzabotten|ostbagar|ostkrokar|ostkex|ostchips|kryddsmor|chokladmjolk|sjokolademelk|kokosmjolk|kokosmelk|kondensert|kondenserad|nuggets|vegansk|vegetarisk|vegetabilsk/.test(name)) return null;
  // Prefer no illustration when a name combines distinct item types.
  if (/\b(?:utvalgte|utvalda|assorterte|blandade varor|sortiment)\b/.test(name)) return null;
  // These explicit cues override ambiguous ingredient names (cola candy,
  // pizza with minced meat). Narrow category paths are allowed for products
  // whose names only specify flavor or packaging, not broad categories.
  if (/^(?:godis|glass, godis & snacks|godis, glass & snacks)\s*>.*(?:godis|godispasar)/.test(category) ||
      /sour cola|sura colamattor|cola bottles|godis|godteri|vingummi|lakrits|lakris/.test(name)) return "candy";
  if (/grandiosa|\bpizza\b|frossenpizza|frystpizza/.test(name)) return "pizza";
  if (/\b(?:pizzarull|pizzarulle|pizzasnurr|pizzasnurrer)\b|paj|lasagne|soppa|suppe|cevapcici|kottfarsbiff|banan(?:sch?a?rlott|sjalott|schalott)|bananrulle|yoghurtdryck|yogurtdryck|drickyoghurt|drikkeyoghurt|yoghurtsmoothie|yoghurtkvarg|ayran|korvbrod|polsebrod|kycklingbacon|(?:ytrefilet|indrefilet) av svin/.test(name)) return null;
  if (/^(?:snacks|glass, godis & snacks)\s*>.*\bchips\b/.test(category) ||
      /^(?:sorlandschips|bjarechips)$/.test(normalizeSearch(String(product.brand || "")))) return "chips";
  if (/^pepsi max lime(?:\s+\d+(?:[.,]\d+)?\s*(?:ml|cl|l))?$/.test(name) &&
      /^(?:drikke|drinks|dryck|brus og drikke|brus|lask)(?:\s*>|$)/.test(category) &&
      !product.is_sample && !product.package_uncertain &&
      ["l","cl","ml"].includes(String(product.unit || "").toLowerCase()) &&
      Number(product.quantity) > 0 && Number(product.pack_count || 1) === 1) return "colalime";
  // Tonic is clear, unlike the general cola fallback. Only explicit plain tonic bottles.
  if (/^schweppes (?:indian )?tonic(?: zero(?: sugar)?)?(?:\s+\d+(?:[.,]\d+)?\s*(?:ml|cl|l))?$/.test(name) &&
      /^(?:drikke|drinks|dryck|brus og drikke|brus|lask)(?:\s*>|$)/.test(category) &&
      !product.is_sample && !product.package_uncertain &&
      ["l","cl","ml"].includes(String(product.unit || "").toLowerCase()) &&
      Number(product.quantity) > 0 && Number(product.pack_count || 1) === 1) return "tonic";
  // Use the citrus bottle only for reviewed Sprite single-bottle rows.
  if (["6b171bf02881bfb1f4ba6529","6b17178c80b9185499566f32"].includes(product.id) &&
      name === "sprite" && normalizeSearch(String(product.brand || "")) === "sprite" &&
      ["NO","SE"].includes(product.country) && Number(product.quantity) === 1.5 &&
      product.unit === "l" && Number(product.pack_count) === 1 &&
      !product.is_sample && !product.package_uncertain &&
      /^(?:drikke|dryck|drinks|brus|lask)(?:\s*>|$)/.test(category)) return "citrussoda";
  if (/^dryck\s*>\s*lask(?:\s*>|$)/.test(category) &&
      /^(?:coca[ -]?cola|coca[ -]?cola zero|pepsi|pepsi max)$/.test(normalizeSearch(String(product.brand || "")))) return "soda";
  // Additional soda brands are only recognized in an explicit beverage category.
  // Do not treat syrups, candy, alcoholic drinks or equipment as ready-to-drink soda.
  if (/^(?:drikke|drinks|dryck|brus og drikke|brus|lask)(?:\s*>|$)/.test(category) &&
      !/alkohol|(?:^|\s)(?:ol|vin|cider|likor|sprit)(?:\s|$)/.test(category) &&
      /(?:^|\s)(?:trocadero|pommac|champis|(?:jul|pask)must|dr\.?\s+pepper|mountain\s+dew|schweppes|cuba\s+cola|sockerdricka|7\s+up)(?:\s|$)/.test(name)) {
    if (/koncentrat|konsentrat|syrup|sirap|saft|smaksattning|smakstilsetning|arom|godis|godteri|candy|gummi|tuggummi|tyggegummi|glass|isbit|soda\s*stream|sodastream|essen[cs]|(?:^|\s)(?:ol|vin|cider|likor|sprit|vodka|rom|gin)(?:\s|$)/.test(name)) return null;
    return "soda";
  }
  if (/^(?:baby|barneprodukter|barnprodukter)$/.test(category) && /smoothie/.test(name)) return "babyfood";
  if (/drikkeklar|drickfardig/.test(name) && /nan|combiotik|mjolkersattning|morsmelkerstatning/.test(name)) return null;
  // Swedish getost is not the Norwegian brown cheese called geitost.
  // Generic raw pork belly is inappropriate for cooked ribs or an unknown cut.
  if (/\b(?:ribbe|familieribbe|tynnribbe)\b/.test(name)) {
    const detail = normalizeSearch(String(product.variant_description || ""));
    if (/(?:nystekt|ferdigstekt|varmeskap|grillet|stekt|kokt)/.test(name + " " + detail) ||
        !/\b(?:fersk|fryst|frossen|ra|rasprengt)\b/.test(name + " " + detail)) return null;
  }
  if (/^monster(?: energy)?$/.test(normalizeSearch(String(product.brand || ""))) &&
      /^monster\b/.test(name) && /^(?:drikke|drinks|dryck|brus og drikke)(?:\s*>|$)/.test(category)) return "energy";
  if (/\b(?:libero|pampers)\s+(?:touch|comfort|up\s*&\s*go|premium protection|baby dry|pants|swaddlers)\b/.test(name) &&
      /^(?:baby|barneprodukter|barnprodukter|baby og barn)(?:\s*>|$)/.test(category)) return "diaper";
  // Reviewed raw plain strips, not sliced breast, diced meat or cooked/marinated strips.
  // Swedish identities checked against Garant and Kronfågel product listings.
  const stripRows = [
    ["6b1301d50990aadd7e566442","NO","kyllingfilet naturell strimlet","ytteroy",450,""],
    ["6add04183bc06e0c9aca4f1a","SE","kycklingfile strimlad","garant",300,"7340083452093"],
    ["6add04183bc06e0c9aca4f1b","SE","kycklingfile minutstrimlor","kronfagel",550,"7300328592007"],
  ];
  if (!product.is_sample && !product.package_uncertain && !product.sold_by_weight &&
      product.unit === "g" && Number(product.pack_count || 1) === 1 &&
      !String(product.variant_description || "").trim() &&
      stripRows.some(([id,country,n,b,q,gtin]) => product.id === id && product.country === country &&
        name === n && normalizeSearch(String(product.brand || "")) === b &&
        Number(product.quantity) === q && String(product.barcode || "") === gtin &&
        String(product.package_label || "") === q + " g")) return "chickenstrips";
  // Reviewed Norwegian raw sliced breast; shares the existing sliced chicken image.
  // https://frifor.app/no/p/p_afL7IKtbm8PCiYmWd
  // Products_export (27)(1).csv and approved Swedish comparison.
  if (product.id === "6b1301d8e096435911146519" && product.country === "NO" &&
      name === "kyllingfilet skivet naturell" && normalizeSearch(String(product.brand || "")) === "ytteroy" &&
      Number(product.quantity) === 500 && product.unit === "g" &&
      product.package_label === "500 g" && Number(product.pack_count) === 1 &&
      category === "dagligvare" && !String(product.barcode || "").trim() &&
      !product.is_sample && !product.package_uncertain && !product.sold_by_weight &&
      !String(product.variant_description || "").trim()) return "slicedchicken";
  // Reviewed thin-sliced breast, distinct from whole fillets and strips.
  // Identity: https://www.coop.se/handla/varor/kott-fagel-chark/kyckling-fagel/hel-kyckling-kycklingfile/kycklingfile-tunnskivad-2307111100000/
  if (product.id === "6add04183bc06e0c9aca4f1f" && product.country === "SE" &&
      name === "kycklingfile tunnskivad" && normalizeSearch(String(product.brand || "")) === "guldfageln" &&
      String(product.barcode || "") === "2307111100000" && Number(product.quantity) === 700 &&
      product.unit === "g" && product.package_label === "700 g" &&
      Number(product.pack_count || 1) === 1 && !product.is_sample && !product.package_uncertain &&
      !product.sold_by_weight && !String(product.variant_description || "").trim()) return "slicedchicken";
  // Reviewed Norwegian Löfbergs Kharisma ground coffee: its name lacks "kaffe".
  // https://www.lofbergs.no/var-kaffe/filterkaffe/kharisma/
  if (product.id === "6b129cb5db099757738796bf" && product.country === "NO" &&
      name === "kharisma filtermalt" && normalizeSearch(String(product.brand || "")) === "lofbergs" &&
      category === "coffee" && Number(product.quantity) === 450 && product.unit === "g" &&
      normalizeSearch(String(product.package_label || "")) === "450 g, morkbrent" &&
      !product.is_sample && !product.package_uncertain && !product.sold_by_weight &&
      Number(product.pack_count || 1) === 1 && !String(product.variant_description || "").trim()) return "coffee";
  // Reviewed 15 Dec catalogue snapshots: ordinary liquid milk. A generic milk
  // illustration does not assert the brand, fat content, lactose level or pack.
  // https://www.coop.se/handla/varor/mejeri-agg/mjolk/lattmjolk/lattmjolk-7300156596833/
  // https://www.norrmejerier.se/produkter/mjolk/mellanmjolk/1063
  const milkRows = [
    ["6adcd456424bde2709f0f6c1","lattmjolk","coop",1000,"7300156596833","mejeri & agg > mjolk > lattmjolk"],
    ["6adcd454c5f6c07b733936b7","mellanmjolken","norrmejerier",1750,"7310861000822","mejeri & agg > mjolk > mellanmjolk"],
    ["6adcd44b7656e400ec365e88","mjolkdryck","garant",1000,"7340083435980","mejeri, ost & agg > mjolk & dryck > laktosfri mjolk"],
    ["6adcd44942a29db87ac8f2ec","mjolken","norrmejerier",1750,"7310861000884","mejeri & agg > mjolk > standardmjolk"],
  ];
  const reviewedPlainPack = !product.is_sample && !product.package_uncertain && !product.sold_by_weight &&
    product.country === "SE" && !String(product.variant_description || "").trim() &&
    (product.pack_count == null || product.pack_count === "" || Number(product.pack_count) === 1);
  const reviewedBrand = normalizeSearch(String(product.brand || ""));
  if (reviewedPlainPack && product.unit === "ml" &&
      milkRows.some(([id,n,b,q,gtin,c]) => product.id === id && name === n && reviewedBrand === b &&
        Number(product.quantity) === q && product.barcode === gtin &&
        category === c && product.package_label === q + " ml")) return "milk";
  // Explicit whole-bean Hazienda; use the existing brand-free coffee illustration.
  // https://www.coop.se/handla/varor/dryck/kaffe/hela-kaffebonor/kaffebonor-hazienda-7310731101840/
  if (reviewedPlainPack && product.id === "6adcd49ad03ba28fbf3783e1" &&
      name === "kaffebonor hazienda" && reviewedBrand === "zoegas" &&
      category === "dryck > kaffe > hela kaffebonor" && Number(product.quantity) === 450 &&
      product.unit === "g" && product.package_label === "450 g" &&
      product.barcode === "7310731101840") return "coffee";
  // Reviewed frozen raw breast fillets, in brine (80% chicken), not a claim
  // about ingredients, brand, quantity or a precise photograph.
  // https://www.eldoradovaror.se/Produkthjaltar/fagel/fryst/brostfile-900/
  if (reviewedPlainPack && product.id === "6add04183bc06e0c9aca4f24" &&
      name === "kyckling file fryst" && reviewedBrand === "eldorado" &&
      category === "fryst > kott-och-kyckling > kyckling-och-ovrig-fagel" &&
      Number(product.quantity) === 900 && product.unit === "g" &&
      product.package_label === "900 g" && product.barcode === "7340083410956") return "wholechickenbreast";
  const type = RULES.find(([, pattern]) => pattern.test(name))?.[0] || null;
  // A separate whole-fillet photo for reviewed frozen breast fillets
  // and explicit whole, unprepared breast fillets. Never infer cut from category.
  if (type === "chicken") {
    const detail = normalizeSearch(String(product.variant_description || ""));
    const evidence = name + " " + detail;
    const reviewed = ["6b163df0f3832bbe70fd341e","6b0d03b49da4133af3668186","6b03c95694320956e95e9fd8","6ae96abf89ed8eeeeb1c0827","6adedeb8fdd13aa8acf4243c"].includes(product.id) &&
      product.country === "SE" && name === "kyllingbrystfilet" &&
      /^(?:guldfageln|emsland)$/.test(normalizeSearch(String(product.brand || ""))) &&
      Number(product.quantity) === 2 && product.unit === "kg" && /\bfryst\b/.test(detail);
    const explicit = /^(?:hel(?:e)? (?:kylling(?:bryst)?filet(?:er)?|kyckling(?:brost)?file(?:er)?)|(?:kylling(?:bryst)?filet(?:er)?|kyckling(?:brost)?file(?:er)?) (?:hel|hele))\b/.test(name) &&
      /\b(?:ra|ratt|fryst|frossen|fersk|farsk|naturell)\b/.test(evidence);
    if ((reviewed || explicit) && !/striml|skivet|skivad|tunnskiv|ternet|tarnad|i bit|to delt|tva del|2 del|todel|tvadel|stekt|grill|kokt|tillagad|mariner|paner|krydret|kryddad|fylt|fylld|bacon|sous vide/.test(evidence)) return "wholechickenbreast";
  }
  // Frozen alone does not establish preparation. Reviewed Ingelsta 400 g
  // rows match the manufacturer's ready-to-eat frozen product (art. 6050).
  // https://ingelstakalkon.se/produkter/fryst/sma-fina-kalkonkottbullar/
  if (type === "cookedmeatballs") {
    const detail = normalizeSearch(String(product.variant_description || ""));
    const evidence = name + " " + detail;
    if (/\b(?:ra|rae|raa|ratt|ostekt|ostekta|otillagad|otillagade|ikke stekt|ej stekt|ej tillagad|ikke ferdigstekt|ej fardigstekt|plantebasert|vaxtbaserad|vego)\b/.test(evidence)) return null;
    const reviewed = ["6b0d03b5ffa5c9afdef1e6bf","6b03c9531e0c3518a474a8c6"].includes(product.id) &&
      name === "kalkunkjottboller" &&
      normalizeSearch(String(product.brand || "")) === "ingelsta kalkon" &&
      product.country === "SE" && Number(product.quantity) === 400 && product.unit === "g" &&
      /\bfryst\b/.test(detail);
    if (!reviewed && !/\b(?:ferdigstekte?|stekte?|fardigstekta|stekta|fardiglagade|forstekte?|fardig att atas|klar til a spises)\b/.test(evidence)) return null;
    if (/\b(?:saus|sas|graddsas|tomatsas|spaghetti|pasta|med mos)\b/.test(detail)) return null;
  }
  // Do not fall through to ordinary pork bacon for a different turkey bacon cut.
  if (/kalkonbacon|kalkunbacon/.test(name)) {
    if (type !== "turkeybacon") return null;
    const detail = normalizeSearch(String(product.variant_description || ""));
    if (/\b(?:ra|ratt|ostekt|otillagad|terninger|tarningar|ternet|tarnad|strimlet|strimlad)\b/.test(detail)) return null;
  }
  // Only raw breast roasts; unknown preparation and other cuts stay neutral.
  if (type === "turkeyroast") {
    const detail = normalizeSearch(String(product.variant_description || ""));
    if (/\b(?:ferdigstekt|nystekt|fardigstekt|forstekt|grillet|grillad|kokt|stekt|tillagad|skivet|skivad|sous vide)\b/.test(detail) ||
        !/\b(?:fryst|frossen|fersk|ra|smormarinert|smormarinerad)\b/.test(name + " " + detail)) return null;
  }
  if (type === "dicedbacon" && /ferdigstekt|nystekt|fardigstekt|forstekt|grillet|grillad|kokt|stekt|tillagad|kalkun|kalkon|kylling|kyckling|plantebasert|vaxtbaserad/.test(normalizeSearch(String(product.variant_description || "")))) return null;
  return type;
}

export function productImageChoice(product, failedSource = null) {
  const url = typeof product?.image_url === "string" && product.image_url.trim() ? product.image_url : null;
  if (url && url !== failedSource && !isReviewedImageConflict(product)) return { kind: "photo", url };
  const type = illustrationFor(product);
  return type ? { kind: "illustration", type } : { kind: "icon" };
}
 // Reversible presentation-only holds on reviewed image URLs.
 // The database URL and provenance are preserved; a corrected photo can win.
export function isReviewedImageConflict(product) {
  if (product?.id === "6add04183bc06e0c9aca4f08" &&
      String(product.barcode || "") === "7331044002839" &&
      product.image_url === "https://images.openfoodfacts.org/images/products/733/104/400/2839/front_es.5.400.jpg") return true;
  return product?.id === "6add044aa1bbb99de4fbcebc" &&
    String(product.barcode || "").replace(/^0+/, "") === "7318690056577" &&
    product.image_url === "https://images.openfoodfacts.org/images/products/731/075/189/8928/front_en.3.400.jpg";
}

