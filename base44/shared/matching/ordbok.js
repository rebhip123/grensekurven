// Norsk/svensk ordliste for kandidatmotoren.
// Alle oppslag står i normalisert form (æ→ae, ø→o, å→a, ä→a, ö→o), samme form
// som tekst.js lager. Listene er bevisst eksplisitte: bare hele ord gir treff,
// slik at «bananer» ikke blir «nan» og «mjølkfri» ikke blir «mjølk».

// Rekkefølgen er viktig: spesifikk type før generisk, ellers ville
// «Pastasås Basilika» blitt pasta og «Baconost» blitt bacon.
// `kjott` brukes bare der produkttypen selv fastslår kjøttslaget.
export const TYPER = [
  { key: "mme", etikett: "morsmelkerstatning", familie: "barn", no: ["mme", "morsmelkerstatning", "nan", "sensilac"], se: ["mjolkersattning", "modersmjolksersattning", "babysemp"] },
  { key: "barngrot", etikett: "barngrøt", familie: "barn", no: ["graut", "velling", "fruktgraut", "pulvergraut"], se: ["valling", "grot"] },
  { key: "snacks", etikett: "snacks", familie: "basis", no: ["snacks", "snack", "chips", "popcorn", "baconsnacks"], se: ["snacks", "snack", "chips", "popcorn"] },
  { key: "baconost", etikett: "baconost", familie: "ost", no: ["baconost"], se: ["baconost"] },
  // Sammensatte retter må leses før ingrediensen: en pizzarulle med mozzarella
  // er en pizzarulle, ikke en mozzarella.
  { key: "pizza", etikett: "pizza", familie: "basis", no: ["pizza", "pizzarulle"], se: ["pizza", "pizzarulle"] },
  { key: "mjukost", etikett: "mjukost", familie: "ost", no: ["mjukost", "kremost", "smoreost", "kremgo"], se: ["mjukost", "creamcheese", "farkost"] },
  { key: "mozzarella", etikett: "mozzarella", familie: "ost", no: ["mozzarella"], se: ["mozzarella"] },
  { key: "feta", etikett: "fetaost", familie: "ost", no: ["fetaost", "feta"], se: ["fetaost", "feta"] },
  { key: "brie", etikett: "brie", familie: "ost", no: ["brie"], se: ["brie"] },
  { key: "camembert", etikett: "camembert", familie: "ost", no: ["camembert"], se: ["camembert"] },
  { key: "parmesan", etikett: "parmesan", familie: "ost", no: ["parmesan"], se: ["parmesan"] },
  { key: "cheddar", etikett: "cheddar", familie: "ost", no: ["cheddar"], se: ["cheddar"] },
  { key: "gouda", etikett: "gouda", familie: "ost", no: ["gouda"], se: ["gouda"] },
  { key: "salladsost", etikett: "salatost", familie: "ost", no: ["salatost"], se: ["salladsost"] },
  { key: "greddost", etikett: "fløteost", familie: "ost", no: ["greddost"], se: ["graddost"] },
  { key: "hvitost", etikett: "hvitost", familie: "ost", no: ["hvitost", "gulost", "norvegia", "jarlsberg"], se: ["hushallsost", "prastost", "herrgardsost"] },
  { key: "ost", etikett: "ost", familie: "ost", no: ["ost"], se: ["ost"] },
  // Fugl utenom kylling og kalkun har ingen egen type i butikkene, men både
  // norske og svenske tilbud fører andebryst. Bare sammensatte ord listes:
  // «and» alene er for generelt til å bære en produkttype.
  { key: "and", etikett: "and", familie: "kjott", no: ["andebryst", "andebrystfilet", "andelar", "andefilet"], se: ["ankbryst", "ankbrost", "ankfile", "anklar"] },
  { key: "kalkunbacon", etikett: "kalkunbacon", familie: "kjott", no: ["kalkunbacon"], se: ["kalkonbacon"], kjott: "kalkun" },
  { key: "kyllingbacon", etikett: "kyllingbacon", familie: "kjott", no: ["kyllingbacon"], se: ["kycklingbacon"], kjott: "kylling" },
  { key: "bacontarning", etikett: "baconterninger", familie: "kjott", no: ["baconterninger"], se: ["bacontarning", "bacontarningar"], kjott: "svin" },
  { key: "bacon", etikett: "bacon", familie: "kjott", no: ["bacon", "stjernebacon"], se: ["bacon", "baconskivor", "restaurangbacon", "grillbacon"], kjott: "svin" },
  { key: "salami", etikett: "salami/spekepølse", familie: "kjott", no: ["salami", "spekepolse", "pepperoni", "chorizo", "salchichon", "fennikelsalami", "caramba", "lomo", "fiocco", "*salami"], se: ["salami", "pepparoni", "chorizo", "salchichon", "*salami"] },
  { key: "spekeskinke", etikett: "spekeskinke", familie: "kjott", no: ["spekeskinke", "parmaskinke", "serranoskinke", "strandaskinke"], se: ["parmaskinka", "serranoskinka", "jamonskinka"], kjott: "svin" },
  // «Juleskinke», «koktskinke» og «røykeskinke» er sammensatte ord som ellers
  // ikke fikk noen produkttype.
  { key: "skinke", etikett: "skinke", familie: "kjott", no: ["skinke", "koktskinke", "tacoskinke", "provenceskinke", "*skinke"], se: ["skinka", "skinkstek", "*skinka"], kjott: "svin" },
  { key: "stekeflesk", etikett: "stekeflesk", familie: "kjott", no: ["stekeflesk", "flesk"], se: ["stekflask", "flask"], kjott: "svin" },
  // Norske butikknavn skriver ofte «Familieribbe» som ett ord. Endelsestreffet
  // fanger sammensetningen uten å gjøre «ribbe» til en del av et annet ord.
  { key: "ribbe", etikett: "ribbe", familie: "kjott", no: ["ribbe", "ribbestek", "*ribbe"], se: ["ribba", "ribbestek", "spareribs"], kjott: "svin" },
  { key: "polse", etikett: "pølse", familie: "kjott", no: ["polse", "grillpolse", "wienerpolse"], se: ["korv", "grillkorv", "falukorv", "prinskorv"] },
  { key: "kjottdeig", etikett: "kjøttdeig", familie: "kjott", no: ["kjottdeig", "karbonadedeig", "kjottfars", "medisterdeig"], se: ["notfars", "flaskfars", "blandfars", "kottfars", "fars"] },
  { key: "kyllingfilet", etikett: "kyllingfilet", familie: "kjott", no: ["kyllingfilet", "kyllingfile", "kyllingbryst"], se: ["kycklingfile", "kycklingfileer", "kycklingbryst", "kycklingbrost"] },
  { key: "kylling", etikett: "kylling", familie: "kjott", no: ["kylling", "kjottdeigkylling"], se: ["kyckling"] },
  // Butikkene skriver «kalkunfilet», «kalkunbryststek» og «kalkonbröst» som ett
  // ord. Uten de sammensatte formene ble hele kalkonsortimentet uten type.
  { key: "kalkun", etikett: "kalkun", familie: "kjott", no: ["kalkun", "kalkunfilet", "kalkunfile", "kalkunbryst", "kalkunbrystfilet", "kalkunbryststek", "kalkunlar"], se: ["kalkon", "kalkonfile", "kalkonbryst", "kalkonbrost", "kalkonlar"] },
  { key: "rentkjott", etikett: "rent kjøtt", familie: "kjott", no: ["storfe", "biff", "murbrad", "ytrefilet", "indrefilet", "okse", "biffstrimler", "biffsnadder"], se: ["notkott", "biff", "entrecote", "ytterfile", "innanfile", "flaskytterfile", "flaskinnanfile"] },
  // Pålegg og ferdigretter som butikkene fører i begge land, men som manglet
  // egen type. De står etter kjøttslagene, slik at «Kalkunkjøttboller» leses som
  // kalkun og ikke som kjøttboller.
  { key: "leverpostei", etikett: "leverpostei", familie: "kjott", no: ["leverpostei"], se: ["leverpastej"] },
  { key: "kjottboller", etikett: "kjøttboller", familie: "kjott", no: ["kjottboller", "kjottkaker", "medisterkaker"], se: ["kottbullar"] },
  { key: "hamburger", etikett: "hamburger", familie: "kjott", no: ["hamburger", "hamburgere", "burgere"], se: ["hamburgare", "burgare"] },
  { key: "sjokolademelk", etikett: "sjokolademelk", familie: "meieri", no: ["sjokolademelk"], se: ["chokladmjolk"] },
  { key: "kesam", etikett: "kesam/kvarg", familie: "meieri", no: ["kesam"], se: ["kvarg", "yoghurtkvarg", "youghurtkvarg"] },
  { key: "yoghurt", etikett: "yoghurt", familie: "meieri", no: ["yoghurt", "yogurt"], se: ["yoghurt", "yogurt", "matyoghurt"] },
  { key: "melk", etikett: "melk", familie: "meieri", no: ["melk", "mjolk", "lettmelk", "helmelk", "skummetmelk"], se: ["mjolk", "lattmjolk", "mellanmjolk", "standardmjolk", "minimjolk"] },
  { key: "syrnetmelk", etikett: "syrnet melk", familie: "meieri", no: ["biola", "kulturmelk", "surmelk", "kefir"], se: ["filmjolk", "fil", "kefir"] },
  { key: "romme", etikett: "rømme", familie: "meieri", no: ["romme"], se: ["graddfil"] },
  { key: "cremefraiche", etikett: "crème fraîche", familie: "meieri", no: ["creme fraiche"], se: ["creme fraiche"] },
  { key: "flote", etikett: "fløte", familie: "meieri", no: ["flote", "kremflote", "matflote"], se: ["gradde", "vispgradde", "matgradde"] },
  { key: "kryddsmor", etikett: "kryddersmør", familie: "meieri", no: ["kryddsmor", "hvitlokssmor", "urtesmor"], se: ["kryddsmor", "vitlokssmor"] },
  { key: "jordnottsmor", etikett: "peanøttsmør", familie: "meieri", no: ["jordnottsmor", "peanottsmor", "mandelsmor"], se: ["jordnottsmor"] },
  { key: "smor", etikett: "smør", familie: "meieri", no: ["smor"], se: ["smor"] },
  { key: "margarin", etikett: "margarin", familie: "meieri", no: ["margarin", "matfett", "soft flora"], se: ["margarin", "bordsmargarin", "smorgasmargarin"] },
  { key: "egg", etikett: "egg", familie: "meieri", no: ["egg"], se: ["agg"] },
  { key: "pastasaus", etikett: "pastasaus", familie: "basis", no: ["pastasaus", "tomatsaus"], se: ["pastasas", "tomatsas"] },
  { key: "pasta", etikett: "pasta", familie: "basis", no: ["spaghetti", "makaroni", "penne", "fusilli", "farfalle", "tagliatelle", "pasta"], se: ["spaghetti", "makaroner", "penne", "fusilli", "farfalle", "pasta"] },
  { key: "havregryn", etikett: "havregryn", familie: "basis", no: ["havregryn"], se: ["havregryn"] },
  { key: "musli", etikett: "müsli", familie: "basis", no: ["musli", "grynblanding"], se: ["musli", "flingor", "cornflakes"] },
  { key: "ris", etikett: "ris", familie: "basis", no: ["ris", "jasminris", "basmatiris", "risgryn"], se: ["ris", "jasminris", "basmatiris"] },
  { key: "mjol", etikett: "mel", familie: "basis", no: ["mel", "hvetemel", "sammaltmel", "rugmel"], se: ["mjol", "vetemjol", "ragsikt"] },
  { key: "sukker", etikett: "sukker", familie: "basis", no: ["sukker", "farin"], se: ["socker", "strosocker"] },
  { key: "salt", etikett: "salt", familie: "basis", no: ["salt"], se: ["salt"] },
  { key: "olje", etikett: "olje", familie: "basis", no: ["olje", "olivenolje", "rapsolje"], se: ["olja", "olivolja", "rapsolja"] },
  { key: "kaffe", etikett: "kaffe", familie: "basis", no: ["kaffe", "kaffekapsel", "kaffekapsler"], se: ["kaffe", "kaffekapsel", "kaffekapslar"] },
  { key: "syltetoy", etikett: "syltetøy", familie: "basis", no: ["syltetoy", "marmelade", "bringebaersyltetoy", "appelsinmarmelade"], se: ["sylt", "marmelad", "hjortronsylt"] },
  // Bleier og barneprodukter er en egen avdeling i begge land, og merkenavnene
  // (Libero, Pampers) er de samme – de listes derfor som typeord.
  { key: "bleier", etikett: "bleier", familie: "barn", no: ["bleie", "bleier", "libero", "pampers"], se: ["bloja", "blojor", "blojer", "libero", "pampers"] },
  // Merkevarer innen brus må stå her: «Pepsi Max» og «Solo» inneholder ingen av
  // de generiske ordene, og uten dem ble hele brussortimentet uten produkttype.
  { key: "brus", etikett: "brus", familie: "basis", no: ["brus", "cola", "colazero", "mineralvann", "pepsi", "pepsimax", "solo", "fanta", "sprite", "urgel", "tab"], se: ["lask", "cola", "colazero", "mineralvatten", "pepsi", "pepsimax", "fanta", "sprite", "trocadero"] },
  { key: "juice", etikett: "juice", familie: "basis", no: ["juice", "appelsinjuice", "eplejuice", "most"], se: ["jos", "apelsinjos", "applejos"] },
  { key: "sjosokolade", etikett: "sjokolade", familie: "basis", no: ["sjokolade", "melkesjokolade"], se: ["choklad", "mjolkchoklad"] },
  { key: "kjeks", etikett: "kjeks", familie: "basis", no: ["kjeks", "havrekjeks", "smakjeks"], se: ["kex", "kaka", "smakakor"] },
  { key: "knekkebrod", etikett: "knekkebrød", familie: "basis", no: ["knekkebrod"], se: ["knackebrod"] },
  { key: "brod", etikett: "brød", familie: "basis", no: ["brod", "brodskive", "baguette", "grovbrod", "kornbrod", "levain", "bagels"], se: ["brod", "baguette", "formbrod"] },
  { key: "fisk", etikett: "fisk", familie: "kjott", no: ["laks", "torsk", "sei", "makrell", "sild", "fiskepinne", "fisk"], se: ["lax", "torsk", "sej", "makrill", "sill", "fiskpinne"] },
];

// Etterslep er varianten innenfor samme type. Hver variant har én kanonisk
// nøkkel med norsk og svensk skrivemåte, slik at «makaroni» og «makaroner»
// treffer hverandre – mens ulike pastaformer, sauser og salamityper fortsatt
// skilles. Sammensatte navn («Fiocco&salami», «Rødvinsalami», «Pizzasalami»)
// gir hver sin variant, ikke samme vare.
export const ETTERSLEP = {
  pasta: {
    spaghetti: ["spaghetti", "spagetti"],
    makaroni: ["makaroni", "makaroner", "makaron"],
    penne: ["penne", "pennette"],
    fusilli: ["fusilli"],
    farfalle: ["farfalle"],
    tagliatelle: ["tagliatelle", "tagliateller"],
    linguine: ["linguine"],
    rigatoni: ["rigatoni"],
  },
  pastasaus: {
    classico: ["classico"],
    bolognese: ["bolognese"],
    arrabbiata: ["arrabbiata"],
    napoletana: ["napoletana", "napoletan"],
    basilika: ["basilika", "basilica"],
    siciliana: ["siciliana"],
    verdure: ["verdure"],
    basilicata: ["basilicata"],
    formaggio: ["formaggio"],
    kryddig: ["kryddig"],
    original: ["original"],
  },
  havregryn: {
    fiber: ["fiber"],
    fylliga: ["fylliga"],
    extrafylliga: ["extrafylliga"],
    sol: ["sol"],
  },
  // Brus skilles på variant, ikke bare på merke: sukkerfri cola er ikke vanlig
  // cola, og Pepsi Max er verken Coca-Cola Zero eller vanlig Pepsi. Uten dette
  // ble «Coca-Cola» koblet til «Coca-Cola Zero» som om det var samme vare.
  brus: {
    sukkerfri: ["zero", "colazero", "sukkerfri", "sockerfri", "light", "free"],
    koffeinfri: ["koffeinfri", "koffeinfritt", "koffeinfri", "caffeinefree"],
    max: ["max"],
    // Pepsi Max Lime og Lemon er egne smaksvarianter og er ikke Original. Når
    // bare én side oppgir sitrussmak, blir paret «usikker» i stedet for godkjent.
    sitron: ["lime", "lemon", "sitron", "citron"],
  },
  // Löfbergs fører flere 450 g-pakninger som bare skiller seg på brenthet og
  // navn. Uten varianten ble «Kharisma» foreslått mot en kampanje for
  // «forskjellige smaker».
  kaffe: {
    kharisma: ["kharisma"],
    mellanrost: ["mellanrost"],
    morkbrent: ["morkbrent"],
    morkrost: ["morkrost"],
    original: ["original"],
  },
  salami: {
    rodvin: ["rodvinsalami", "rodvinsalati", "rodvin"],
    fiocco: ["fiocco"],
    pizza: ["pizzasalami"],
    troffel: ["troffel"],
    spianata: ["spianata"],
  },
};

// Sammensatte ord må stå helt: «Nötfärs» er én token, ikke «nöt» + «färs».
export const KJOTTSLAG = {
  // Bare ord som sier hvilket dyr kjøttet kommer fra. Stykningsdeler som
  // indrefilet, ytrefilet, mørbrad og entrecôte finnes også av svin og lam, og
  // kan derfor ikke brukes som kjøttslag.
  storfe: ["storfe", "not", "notkott", "notfars", "notfilé", "notfile", "notfarsbiff", "biff", "okse"],
  svin: ["svin", "svine", "flask", "flaskfars", "flaskfile", "flaskkott", "gris", "ribbe"],
  kylling: ["kylling", "kyckling", "kyllingfilet", "kyllingfile", "kyllingbryst", "kycklingfile", "kycklingfileer", "kycklingbryst", "hona"],
  kalkun: ["kalkun", "kalkon", "kalkunbacon", "kalkonbacon", "kalkunfile", "kalkonfile"],
  lam: ["lam", "lamm", "lammkott", "lammfile"],
  blandet: ["blandfars", "blandet"],
  vilt: ["vilt", "elg", "alg", "hjort", "radyr"],
  fisk: ["fisk", "laks", "lax", "torsk", "sej", "makrell", "sill", "sild"],
};

// Fiskeslagene skilles selv om produkttypen er den samme. Laks og torsk er ikke
// samme vare, og en generisk «fisk» bekrefter ingen av dem.
export const FISKART = {
  laks: ["laks", "lax"],
  // Skarpsill (sprat) er en egen art, ikke torsk. Feilaliaset er fjernet:
  // «Fisk skarpsill» gir ingen fiskart og kan ikke bekrefte en torsk.
  torsk: ["torsk"],
  sei: ["sei", "sej"],
  makrell: ["makrell", "makrill"],
  sild: ["sild", "sill"],
};

// Bare sammensatte ord: «hel» og «lett» alene er for generelle og ville truffet
// «Spekepølse hel» eller et lettprodukt uten melk.
export const MELKEKLASSE = {
  lett: ["lettmelk", "lattmjolk", "minimjolk"],
  hel: ["helmelk", "standardmjolk", "sodmjolk"],
  mellom: ["mellommelk", "mellanmjolk"],
  skummet: ["skummetmelk", "skummjolk"],
};

// «Matyoghurt» er usøtet matlagingsyoghurt og regnes som naturell.
// Norske bokstaver normaliseres til to tegn: bringebær → bringebaer,
// jordbær → jordbaer, pære → paere. Begge skrivemåter listes derfor.
export const SMAK = {
  naturell: ["naturell", "naturella", "naturlig", "naturel", "plain", "matyoghurt"],
  bringebar: ["bringebaer", "bringebar", "hallon"],
  // Bjørnebær er en egen smak, ikke bringebær. Uten denne listen ble
  // «Bjørnebær&vanilje» lest som bare vanilje.
  bjornebaer: ["bjornebaer", "bjornebar", "bjornbaer", "bjornbar"],
  jordbar: ["jordbaer", "jordbar", "jordgubbe", "jordgubbar"],
  blabar: ["blabaer", "blabar"],
  mango: ["mango"],
  banan: ["banan"],
  vanilje: ["vanilje", "vanilj", "vanilla"],
  sjokolade: ["sjokolade", "choklad"],
  sitron: ["sitron", "citron"],
  eple: ["eple", "apple"],
  pare: ["paere", "pare", "paron"],
  appelsin: ["appelsin", "apelsin"],
  ananas: ["ananas"],
  kokos: ["kokos"],
  honning: ["honning", "honung"],
  pepper: ["pepper", "peppar"],
  hvitlok: ["hvitlok", "vitlok"],
  chili: ["chili"],
  sopp: ["sopp", "svamp"],
  hickory: ["hickory", "barbecue", "bbq", "grillkrydda"],
};

export const PROSESS = {
  revet: ["revet", "riven", "rivet"],
  // «Skivat» er skrivemåten butikkene faktisk bruker i svenske navn.
  skivet: ["skivet", "skivat", "skivad", "skivade", "skivor", "tunnskivad", "tunnskivade", "tunnskuret"],
  strimlet: ["strimlet", "strimlad", "strimlade", "minutstrimlor", "minutstrimlad"],
  // «Ternet» er norsk for terninger og må leses som samme form som «tärning».
  terninger: ["terninger", "ternet", "tarningar", "tarning"],
  biter: ["bit", "bitar", "bitar", "styckad", "styckade"],
  hel: ["hel", "helt", "fast"],
  hakket: ["hakket", "hackad", "hackat"],
  malt: ["malt", "mald", "malet"],
  rokt: ["rokt"],
  saltet: ["saltet", "saltad", "saltat"],
  kokt: ["kokt"],
};

export const TILSTAND = {
  fryst: ["fryst", "frysta", "frusen", "djupfryst", "djupfrysta"],
  fersk: ["fersk", "farsk", "farska"],
};

// «Laktosefri» og «melkefri» er to forskjellige krav og holdes adskilt: en
// laktosefri vare kan fortsatt inneholde melk. Bare når begge sidene sier det
// samme kan de være samme vare.
export const KOSTHOLD = {
  okologisk: ["oko", "okol", "okologisk", "okologiska", "okologiskt", "ekologisk", "ekologiska", "ekologiskt", "eko"],
  laktosefri: ["laktosefri", "laktosfri", "laktosfritt", "laktosfria"],
  melkefri: ["melkefri", "melkefritt", "mjolkfri", "mjolkfritt", "mjolkfria"],
  glutenfri: ["glutenfri", "glutenfritt", "glutenfria"],
};

// Plantebaserte varer kan ikke fylles ut med produkttypens kjøttslag: vegetar-
// eller vegans bacon er ikke svinebacon, og de skal aldri kobles til det.
export const PLANTEBASERT = [
  "vegetarisk", "vegetariskt", "vegetarian", "vegansk", "veganskt",
  "vegan", "vego", "plantebasert", "plantebaserad", "vaxtbaserad", "quorn",
];

// Egenskaper som må være oppgitt på begge sider for at paret kan kalles
// «tilsvarende». Er én side ukjent, blir forslaget «usikker» med en
// dokumentasjonsmangel i stedet for å gjette.
export const KREVDE = {
  kjottdeig: ["kjottslag"],
  kyllingfilet: ["kjottslag"],
  kylling: ["kjottslag"],
  kalkun: ["kjottslag"],
  rentkjott: ["kjottslag"],
  melk: ["melkeklasse"],
  mozzarella: ["prosess"],
  feta: ["prosess"],
  brie: ["prosess"],
  camembert: ["prosess"],
  kesam: ["smak"],
  yoghurt: ["smak"],
  // Salami finnes i mange varianter (rødvin, fiocco, pizzasalami, trøffel).
  // Uten en oppgitt variant kan to «Salami» ikke kalles samme vare.
  salami: ["etterslep"],
};

// Produktområde. Hvem varen er for, og om den er et sammensatt måltid, leses fra
// navn, variant og kategori – aldri fra merke alene, og før ingrediensene
// vurderes. Et barnemåltid med laks er ikke en laksefilet, og kattegodbiter er
// ikke menneskemat, uansett hvor mange ingrediensord de deler.

// Eksplisitte ord for dyrefôr. Kategorien «djur > katt > kattgodis» teller like
// mye som navnet. En vare uten slike ord regnes som menneskemat.
export const DYREFOR = [
  "katt", "kattgodis", "kattegodis", "kattmat", "kattfoder", "kattfor", "kattgott",
  "hund", "hundgodis", "hundmat", "hundfoder", "hundfor", "hundkex",
  "djur", "djurmat", "djurfoder", "dyr", "dyremat", "dyrefor",
];

// Et sammensatt måltid dokumenteres ved en base og en proteinkilde i samme navn
// («Rotfrukter m/laks»), eller ved et eksplisitt rettord. En råvare har bare den
// ene («Laks filét»), og en smakstilsetning gjør ingen av delene: to vilkårlige
// ingrediensord er ikke nok, ellers ville «Pastasås svamp & ost» blitt et måltid.
export const BASIS = [
  "rotfrukter", "rotfrukt", "gronsaker", "gronsak", "potet", "potatis",
  "ris", "pasta", "makaroni", "makaroner", "spaghetti", "nudler", "couscous", "bulgur",
];

export const PROTEIN = [
  "fisk", "laks", "lax", "torsk", "sei", "sej", "makrell", "makrill", "sild", "sill",
  "kjott", "kott", "storfe", "not", "svin", "flask", "kylling", "kyckling", "kalkun", "kalkon",
  "skinke", "skinka", "bacon", "ost", "egg", "agg",
];

// Eksplisitte rettord i navn eller variant. Endelsen fanger sammensatte ord som
// «Köttfärssoppa» og «Köttfärsgryta»; korte endelser som «*rett» er utelatt
// fordi de traff «brett» i variantteksten. «Gryteretter» og «Portionsrätt»
// listes derfor som hele ord.
export const RETTORD = [
  "*maltid", "*gryta", "*gryte", "*soppa", "*suppe",
  "gryterett", "gryteretter", "fardigratt", "fardigratter",
  "portionsratt", "portionsratter", "middagsrett", "middagsratt",
];

// Kategorier som bare inneholder ferdige retter.
export const RETTKATEGORI = ["fardigmat", "fardigratt", "fardigrat", "portionsratt", "portionsratter"];

export const STOPPORD = [
  "kjop", "se", "hos", "meny", "pdo", "ca", "og", "med", "i", "av", "for", "den", "the", "ny", "stor", "store", "liten", "lille", "gourmet", "klass", "klassisk", "klassiska", "extra", "ekstra", "orginal", "original", "mat", "och",
];

// Nøklene er normaliserte, slik at «Jacobs utvalgte» og «FIRST PRICE» treffer.
export const MERKE_ALIAS = {
  "first price": "firstprice",
  "jacobs utvalgte": "jacobs",
  "garant eko": "garant",
  "arla®": "arla",
  // Samme merke skrives ulikt i de to landene, og «Coca-Cola» deles ofte i to ord.
  "coca-cola": "cocacola",
  "coca cola": "cocacola",
  "coca-cola zero": "cocacola",
  "coca cola zero": "cocacola",
  "pepsi max": "pepsimax",
  "original taste/zero sugar": "cocacola",
};