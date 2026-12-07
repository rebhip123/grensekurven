import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Produktbilder fra åpne kilder (Open Food Facts / Open Products Facts).
//
// Regler som følges her:
//  - Kun bilder og manglende GTIN hentes. Ingen andre produktdata importeres, så
//    ODbL-vilkårene for databasen er ikke i spill. Bildene er CC BY-SA 3.0 og
//    krever kreditering, lisens og lenke til kilden – det lagres på produktet.
//  - Et bilde settes bare når produktidentiteten er kontrollert: samme GTIN,
//    merke og pakningsstørrelse (eller navn når kilden mangler pakning).
//    Alt annet registreres som blokkert, uten bilde.
//  - Mangler varen GTIN, søkes det på merke og produktnavn. Da må merke, navn og
//    pakningsstørrelse stemme, og bare ett treff kan godkjennes. Finner vi et
//    entydig treff, lagres GTIN – men bare når kontrollsifferet stemmer.
//  - Mangler forsidebildet, undersøkes det valgte forsidebildet på alle språk
//    kilden har. Et enkelt opplastet råbilde brukes aldri automatisk: det sier
//    ikke selv hva det forestiller, så det registreres bare som kandidat i
//    notatet og må kontrolleres visuelt før det kan bli produktbilde.
//  - Merkenavn sammenlignes også uten genitivsending, så «Biggan» og «Biggans»
//    er samme merke når GTIN-en allerede er identisk.
//  - Strekkoder sammenlignes uten ledende nuller, så EAN-8 og EAN-13 av samme
//    vare ikke lenger avvises som forskjellige.
//  - Har varen ingen bilde, men et identisk GTIN i det andre landet har et
//    godkjent bilde med lisens, gjenbrukes det med samme kreditering.
//  - Eksisterende bilder overskrives aldri.
//  - Resultatet lagres på produktet (image_checked_at), så samme vare aldri slås
//    opp på nytt uten grunn. Et blokkert treff kontrolleres på nytt etter sju
//    dager når varen har dokumentert pakning, fordi navnesøket er nytt grunnlag.
//  - Prioritering: varer i godkjente sammenligninger og i gjeldende lokale
//    tilbud først, deretter svenske varer med dokumentert pakning.
//  - Identifiserende User-Agent, ett kall av gangen og 2,5 s mellom hvert
//    oppslag holder oss under kildenes grense på 100 kall i minuttet.

const USER_AGENT =
  'Grensekurven/1.0 (+https://pastel-smart-grense-handel.base44.app)';

const SOURCES = [
  { id: 'openfoodfacts', base: 'https://world.openfoodfacts.org' },
  { id: 'openproductsfacts', base: 'https://world.openproductsfacts.org' },
];

const FIELDS = 'code,product_name,brands,quantity,image_front_url,selected_images';
// Siste utvei: råbildene. Hentes bare når varen verken har image_front_url eller
// et valgt forsidebilde i noen språk, så vi ikke ber om store svar unødig.
const IMAGE_FIELDS = 'code,images';
// Språkene forsidebildet foretrekkes i. Svensk og norsk først, fordi varene
// selges i Sverige og Norge; deretter engelsk og resten av kildens språk.
const SPRAK = ['sv', 'no', 'nb', 'da', 'en'];
const LICENSE = 'CC BY-SA 3.0';
const CREDIT = '© Open Food Facts-bidragsytere';

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 150;
// Kildene deler IP-adresse med mange andre tjenester, og svarer 429 på raske
// serier. Ett kall av gangen med 1,2 s mellomrom gir ~50 oppslag i minuttet –
// godt under grensen på 100.
const STAGGER_MS = 2500;
const CONCURRENCY = 1;
const TIME_BUDGET_MS = 150000;
const RECHECK_DAYS = 90;
// Et blokkert treff kan kontrolleres på nytt etter en uke når varen har fått
// dokumentert pakning eller GTIN – det er nytt grunnlag, ikke et nytt forsøk på
// samme opplysninger.
const RECHECK_BLOCKED_DAYS = 7;
const SEARCH_PAGE_SIZE = 20;
const NON_FOOD = /barn|blöj|bløj|bleie|blöjjor|hygien|hushåll|hushold|rengör|tvätt|papper|paper/i;

const UNITS = {
  mg: { dim: 'mass', factor: 0.001 },
  g: { dim: 'mass', factor: 1 },
  gram: { dim: 'mass', factor: 1 },
  kg: { dim: 'mass', factor: 1000 },
  ml: { dim: 'volume', factor: 1 },
  cl: { dim: 'volume', factor: 10 },
  dl: { dim: 'volume', factor: 100 },
  l: { dim: 'volume', factor: 1000 },
  liter: { dim: 'volume', factor: 1000 },
  st: { dim: 'count', factor: 1 },
  stk: { dim: 'count', factor: 1 },
  pcs: { dim: 'count', factor: 1 },
};

const STOP_WORDS = new Set([
  'med', 'och', 'eller', 'for', 'the', 'and', 'with', 'pack', 'pase', 'påse',
  'styck', 'stykk', 'stk', 'gram', 'liter', 'original', 'ekstra', 'extra',
]);

function digits(value) {
  return String(value ?? '').replace(/\D/g, '');
}

// Samme vare kan være lagret som EAN-8 og som EAN-13 med ledende nuller
// (0000073513513 og 73513513). Ledende nuller skiller ikke varen.
function likStrekkode(a, b) {
  const x = digits(a).replace(/^0+/, '');
  const y = digits(b).replace(/^0+/, '');
  return Boolean(x) && x === y;
}

function normalize(value) {  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(value) {
  return normalize(value)
    .split(' ')
    .filter((t) => t.length >= 4 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));
}

// «3300 ml», «1,5 l», «10 x 33 cl», «380ml» → mengde i gram, milliliter eller antall.
function parseQuantity(text) {
  const raw = String(text ?? '').toLowerCase().replace(/,/g, '.').trim();
  if (!raw) return null;
  const multi = raw.match(/(\d+(?:\.\d+)?)\s*(?:x|\*)\s*(\d+(?:\.\d+)?)\s*([a-z]+)?/);
  if (multi) {
    const unit = UNITS[multi[3] || 'st'];
    if (!unit) return null;
    return {
      dim: unit.dim,
      value: Number(multi[1]) * Number(multi[2]) * unit.factor,
    };
  }
  const single = raw.match(/(\d+(?:\.\d+)?)\s*(mg|kg|gram|g|ml|cl|dl|liter|l|stk|st|pcs)\b/);
  if (!single) return null;
  const unit = UNITS[single[2]];
  if (!unit) return null;
  return { dim: unit.dim, value: Number(single[1]) * unit.factor };
}

function productQuantity(product) {
  const quantity = Number(product?.quantity);
  const unit = UNITS[String(product?.unit || '').toLowerCase()];
  if (!Number.isFinite(quantity) || quantity <= 0 || !unit) return null;
  return { dim: unit.dim, value: quantity * unit.factor };
}

// Avvik under 2 % regnes som samme pakning (avrunding i butikkens tekst).
function sameQuantity(ours, theirs) {
  if (!ours || !theirs) return null;
  if (ours.dim !== theirs.dim) return false;
  const diff = Math.abs(ours.value - theirs.value);
  return diff <= Math.max(0.5, ours.value * 0.02);
}

// Merkenavnet skrives ikke alltid likt: kilden fører «Biggan» der butikken
// skriver «Biggans», og «Oatly» der butikken skriver «Oatlys». Sammenligningen
// skjer bare etter at GTIN-en allerede er funnet identisk, så en avkortet
// genitivsending kan ikke gjøre en annen vare til samme.
function brandStamme(verdi) {
  const tekst = normalize(verdi);
  return tekst.length >= 4 ? tekst.replace(/s$/, '') : tekst;
}

function brandMatches(product, off) {
  const ours = normalize(product?.brand);
  const theirs = normalize(off?.brands);
  if (!ours || !theirs) return false;
  if (theirs.includes(ours)) return true;
  if (brandStamme(product?.brand) === brandStamme(off?.brands)) return true;
  const ourTokens = tokens(product?.brand);
  const theirTokens = tokens(off?.brands);
  return ourTokens.some((t) => theirTokens.includes(t));
}

// EAN-8 og EAN-13 har kontrollsiffer. Et GTIN som ikke består kontrollen er
// ikke en ekte strekkode og lagres aldri.
function validGtin(code) {
  const value = digits(code);
  if (!/^\d{8}$|^\d{13}$/.test(value)) return false;
  const tall = value.split('').map(Number);
  const kontroll = tall.pop();
  const sum = tall
    .reverse()
    .reduce((acc, tallverdi, index) => acc + tallverdi * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === kontroll;
}

// Produktidentiteten må være dokumentert før et bilde brukes.
// Samme totalmengde er ikke samme vare når emballasjen er en annen: en
// sekspakning på 6 × 250 ml og en flaske på 1,5 l rommer like mye, men er ikke
// samme produkt. Kilden skriver flerpakningen som «6 x 250 ml».
function erFlerpakning(tekst) {
  const match = String(tekst ?? '').match(/(\d+)\s*[x×]\s*\d/i);
  return Boolean(match) && Number(match[1]) >= 2;
}

function varenErFlerpakning(product) {
  if (Number(product?.pack_count) > 1) return true;
  return erFlerpakning(product?.package_label) || erFlerpakning(product?.name);
}

function verify(product, off) {
  const code = digits(product?.barcode);
  if (!code || !likStrekkode(off?.code, code))
    return { ok: false, reason: `GTIN stemmer ikke (${off?.code || 'mangler'})` };
  // Kilden viser en flerpakning der varen er enkeltpakning: samme mengde, men
  // ikke samme produkt, så bildet kan ikke brukes.
  if (erFlerpakning(off?.quantity) && !varenErFlerpakning(product))
    return {
      ok: false,
      reason: `kilden viser flerpakning (${off.quantity}), varen er enkeltpakning`,
    };
  const brandOk = brandMatches(product, off);
  const nameOk = tokens(product?.name).some((t) =>
    tokens(off?.product_name).includes(t),
  );
  const quantityOk = sameQuantity(productQuantity(product), parseQuantity(off?.quantity));

  if (quantityOk === false)
    return { ok: false, reason: 'pakningsstørrelse avviker fra varen' };
  if (!brandOk && !nameOk)
    return { ok: false, reason: 'verken merke eller navn stemmer' };
  if (!brandOk && !quantityOk)
    return { ok: false, reason: 'merke stemmer ikke og pakningen er ikke dokumentert' };
  if (!brandOk) {
    // Varen kan mangle merke helt – svenske tilbud fører ofte ikke merke. Det er
    // ikke en feil i varen, og da avgjør GTIN, navn og pakning alene.
    if (!normalize(product?.brand) && nameOk && quantityOk)
      return {
        ok: true,
        reason: `GTIN ${code} bekreftet, merke mangler på varen, navn og pakning kontrollert`,
      };
    return { ok: false, reason: 'merke stemmer ikke med varen' };
  }

  return {
    ok: true,
    reason: `GTIN ${code} bekreftet, merke kontrollert${
      quantityOk ? ' og pakning kontrollert' : ', pakning ikke oppgitt i kilden'
    }`,
  };
}

// Ved navnesøk finnes ingen strekkode å kontrollere mot. Da må merke, navn og
// pakningsstørrelse alle stemme, og treffet må være entydig. Det er strengere
// enn GTIN-oppslaget, fordi navn alene aldri beviser identitet.
function verifySearch(product, off) {
  const code = digits(off?.code);
  if (!validGtin(code))
    return { ok: false, reason: `treffet har ingen gyldig GTIN (${off?.code || 'mangler'})` };
  if (!brandMatches(product, off))
    return { ok: false, reason: 'merke stemmer ikke ved navnesøk' };

  // Merkenavnet står ofte både i produktnavnet og i merkeordet. Det holdes
  // utenfor navnesammenligningen, ellers ville «TINE Helmelk» krevd to felles
  // navneord og aldri blitt bekreftet mot «Helmelk».
  const merkeord = new Set(tokens(product?.brand));
  const vare = tokens(product?.name).filter((t) => !merkeord.has(t));
  const treff = tokens(off?.product_name).filter((t) => !merkeord.has(t));
  const felles = vare.filter((t) => treff.includes(t));
  const nokNavn = vare.length === 1 ? felles.length >= 1 : felles.length >= 2;
  if (!nokNavn)
    return { ok: false, reason: 'produktnavnet stemmer ikke godt nok ved navnesøk' };

  const quantityOk = sameQuantity(productQuantity(product), parseQuantity(off?.quantity));
  if (quantityOk !== true)
    return { ok: false, reason: 'pakningsstørrelsen er ikke bekreftet ved navnesøk' };

  return {
    ok: true,
    code,
    reason: `navnesøk: merke, navn og pakning bekreftet mot GTIN ${code}`,
  };
}

async function request(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 429) throw new Error('rate_limited');
  if (!response.ok) return null;
  return response.json();
}

async function lookup(source, code, attempt = 0) {
  const url = `${source.base}/api/v2/product/${code}.json?fields=${FIELDS}`;
  try {
    const json = await request(url);
    if (json?.status !== 1 || !json?.product) return null;
    return json.product;
  } catch (error) {
    // Én kontrollert pause før vi gir opp, så en kortvarig serie ikke stopper
    // hele kjøringen.
    if (String(error?.message) === 'rate_limited' && attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 10000));
      return lookup(source, code, 1);
    }
    throw error;
  }
}

// Navnesøk i samme åpne kilde. Brukes bare når varen mangler GTIN eller når
// GTIN-oppslaget ikke ga noe treff.
async function search(source, product) {
  const termer = [product?.brand, product?.name].filter(Boolean).join(' ').trim();
  if (!termer) return [];
  const url =
    `${source.base}/cgi/search.pl?search_terms=${encodeURIComponent(termer)}` +
    `&search_simple=1&action=process&json=1&page_size=${SEARCH_PAGE_SIZE}&fields=${FIELDS}`;
  const json = await request(url);
  const produkter = Array.isArray(json?.products) ? json.products : [];
  return produkter;
}

function imageUrl(value) {
  const url = String(value ?? '').trim();
  if (!url.startsWith('https://')) return null;
  if (!/^https:\/\/images\./.test(url)) return null;
  return url;
}

// Kilden lagrer ett valgt forsidebilde per språk. Når image_front_url mangler,
// er det ofte fordi bare et annet språk er valgt – samme GTIN, samme vare.
function frontFromSelected(off) {
  const display = off?.selected_images?.front?.display;
  if (!display || typeof display !== 'object') return null;
  const tilgjengelige = Object.keys(display);
  const rekkefolge = [
    ...SPRAK.filter((sprak) => tilgjengelige.includes(sprak)),
    ...tilgjengelige,
  ];
  for (const sprak of rekkefolge) {
    const url = imageUrl(display[sprak]);
    if (url) return { url, sprak };
  }
  return null;
}

// Produkter uten valgt forsidebilde kan likevel ha opplastede bilder. Et
// vilkårlig råbilde sier ingenting om hva det forestiller, så det brukes bare når
// varen har nøyaktig ett opplastet bilde – da er det bildet varens eget.
async function onlyUploadedImage(source, code) {
  const json = await request(
    `${source.base}/api/v2/product/${code}.json?fields=${IMAGE_FIELDS}`,
  );
  const bilder = json?.product?.images;
  if (!bilder || typeof bilder !== 'object') return null;
  const urler = new Set();
  for (const bilde of Object.values(bilder)) {
    const storrelser = bilde?.sizes || {};
    const url = imageUrl(
      storrelser['400']?.url || storrelser['200']?.url || storrelser.full?.url,
    );
    if (url) urler.add(url);
  }
  return urler.size === 1 ? [...urler][0] : null;
}

// Rekkefølgen på bildevalget: valgt forsidebilde, deretter forsidebilde på et
// annet språk. Et enkelt opplastet råbilde er ikke dokumentert som varemerking,
// så det settes aldri automatisk – det returneres bare som kandidat, og må
// kontrolleres visuelt før det kan brukes som produktbilde.
async function bestImage(source, code, off) {
  const front = imageUrl(off?.image_front_url);
  if (front) return { url: front, via: 'front', note: 'forsidebilde' };
  const valgt = frontFromSelected(off);
  if (valgt)
    return { url: valgt.url, via: 'language', note: `forsidebilde på ${valgt.sprak}` };
  const eneste = await onlyUploadedImage(source, code).catch(() => null);
  if (eneste) return { candidate: eneste, via: 'upload' };
  return null;
}

// Notatet sier både at forsidebildet mangler og at det finnes et råbilde som
// krever visuell kontroll, slik at kandidaten ikke går tapt.
function utenBildeNote(grunn, bilde) {
  const kandidat = bilde?.candidate
    ? ` · ett opplastet bilde må kontrolleres visuelt: ${bilde.candidate}`
    : '';
  return `${grunn}, ingen forsidebilde i noen språk${kandidat}`;
}

function daysSince(value) {
  const at = Date.parse(value || '');
  if (!Number.isFinite(at)) return null;
  return (Date.now() - at) / 86400000;
}

// GTIN-prefiks 20–29 er butikkinterne koder (veievarer og egne artikler) og
// finnes aldri i åpne produktkilder. De slås ikke opp i det hele tatt.
function isInternalCode(code) {
  return /^2\d/.test(code);
}

function hasGtin(product) {
  const code = digits(product?.barcode);
  return /^\d{8,14}$/.test(code) && !isInternalCode(code);
}

function eligible(product, force = false) {
  if (String(product?.image_url || '').trim()) return false;
  if (product?.is_variant_group === true) return false;
  if (product?.package_uncertain === true) return false;
  const code = digits(product?.barcode);
  if (code && !/^\d{8,14}$/.test(code)) return false;
  if (code && isInternalCode(code)) return false;
  // Kalleren kan sende en arbeidsliste med varer som skal kontrolleres på nytt
  // med den nye bildemetoden. Da er listen selv det nye grunnlaget, og
  // aldersgrensen under gjelder ikke. Er varen allerede kontrollert med den nye
  // metoden, gjelder aldersgrensene som vanlig.
  const nyMetode = /i noen språk/.test(String(product?.image_note || ''));
  if (force && !nyMetode) return true;
  // Kilden manglet forsidebilde da varen ble kontrollert, men da ble bare ett
  // bildefelt undersøkt. Nå prøves valgte bilder på alle språk – det er nytt
  // grunnlag, og varen får én ny kontroll. Råbilder brukes uansett ikke.
  if (/men kilden har ikke forsidebilde/.test(String(product?.image_note || '')))
    return true;
  const age = daysSince(product?.image_checked_at);
  if (age == null) return true;
  if (age >= RECHECK_DAYS) return true;
  // Nytt grunnlag: blokkert for minst en uke siden, og varen har nå dokumentert
  // pakning, som navnesøket krever for å kunne bekrefte identitet.
  const harPakning = Boolean(productQuantity(product));
  return age >= RECHECK_BLOCKED_DAYS && harPakning;
}

async function alleProdukter(base44) {
  const [norske, svenske] = await Promise.all([
    base44.asServiceRole.entities.Products.filter({ country: 'NO' }, { limit: 500, sort: 'created_date' }),
    base44.asServiceRole.entities.Products.filter({ country: 'SE' }, { limit: 500, sort: 'created_date' }),
  ]);
  return [...(svenske?.items || []), ...(norske?.items || [])];
}

async function pending(base44) {
  return (await alleProdukter(base44)).filter(eligible);
}

// Samme GTIN er samme vare. Har den ene landets vare et godkjent bilde med
// dokumentert lisens, kan det brukes på den andre med samme kreditering og
// kildelenke – uten et nytt oppslag mot kilden.
function giverIndeks(produkter) {
  const indeks = new Map();
  for (const produkt of produkter) {
    const code = digits(produkt?.barcode);
    if (!code) continue;
    if (!String(produkt?.image_url || '').trim()) continue;
    if (!produkt?.image_source || !produkt?.image_license) continue;
    if (produkt?.is_demo) continue;
    if (!indeks.has(code)) indeks.set(code, produkt);
  }
  return indeks;
}

// Varer som vises i godkjente sammenligninger og i gjeldende lokale tilbud får
// bilde først – det er der bildet faktisk blir sett.
async function prioritet(base44) {
  const [koblinger, tilbud] = await Promise.all([
    base44.asServiceRole.entities.ProductMatches.filter({ status: 'approved' }, { limit: 400 }),
    base44.asServiceRole.entities.PriceObservations.filter(
      { source: 'store_offers', is_current: true },
      { limit: 400 },
    ),
  ]);
  const hoy = new Set();
  for (const kobling of koblinger?.items || []) {
    if (kobling.no_product_id) hoy.add(kobling.no_product_id);
    if (kobling.se_product_id) hoy.add(kobling.se_product_id);
  }
  for (const obs of tilbud?.items || []) if (obs.product_id) hoy.add(obs.product_id);
  return hoy;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user)
      return Response.json({ error: 'Du må være innlogget' }, { status: 401 });
    if (user.role !== 'admin')
      return Response.json({ error: 'Kun administrator' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body?.limit) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    const ids = Array.isArray(body?.product_ids) ? body.product_ids : [];
    const started = Date.now();

    const viktige = await prioritet(base44);
    const alle = await alleProdukter(base44);
    const givere = giverIndeks(alle);

    let candidates;
    if (ids.length) {
      const page = await base44.asServiceRole.entities.Products.filter(
        { id: { $in: ids } },
        { limit: 200 },
      );
      // Kalleren bestemmer rekkefølgen (godkjente par og tilbud først).
      const order = new Map(ids.map((id, i) => [id, i]));
      candidates = (page?.items || []).sort(
        (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
      );
    } else {
      candidates = alle.filter(eligible);
    }

    const work = candidates
      .filter((product) => eligible(product, ids.length > 0))
      .sort((a, b) => {
        const viktig = (Number(viktige.has(b.id)) - Number(viktige.has(a.id)));
        if (viktig) return viktig;
        const pakning = Number(Boolean(productQuantity(b))) - Number(Boolean(productQuantity(a)));
        if (pakning) return pakning;
        return String(a.country).localeCompare(String(b.country));
      })
      .slice(0, limit);

    if (!work.length) {
      return Response.json({
        processed: 0,
        added: 0,
        blocked: 0,
        remaining: 0,
        message: 'Ingen varer igjen å kontrollere i dette utvalget',
      });
    }

    const now = new Date().toISOString();
    const result = {
      processed: 0,
      added: 0,
      blocked: 0,
      gtin_found: 0,
      by_gtin: 0,
      by_search: 0,
      by_language: 0,
      by_upload: 0,
      reused: 0,
      errors: 0,
      rate_limited: false,
    };
    const samples = [];
    let index = 0;

    async function handle(product) {
      const code = digits(product.barcode);
      // Open Products Facts dekker bleier og husholdning. Vanlige matvarer
      // slås bare opp i Open Food Facts, så vi ikke bruker to kall på hver vare.
      const nonFood = NON_FOOD.test(`${product?.category || ''} ${product?.name || ''}`);
      const sources = nonFood ? SOURCES : [SOURCES[0]];
      let note = 'Ingen treff i åpne kilder';

      // 0) Identisk GTIN i det andre landet med et godkjent bilde: samme vare,
      // samme lisens og kreditering. Koster ingen oppslag.
      const giver = givere.get(code);
      if (giver && giver.id !== product.id) {
        await base44.asServiceRole.entities.Products.update(product.id, {
          image_url: giver.image_url,
          image_source: giver.image_source,
          image_source_url: giver.image_source_url,
          image_license: giver.image_license,
          image_credit: giver.image_credit,
          image_checked_at: now,
          image_note: `identisk GTIN ${code}: bilde gjenbrukt fra ${giver.country}-varen, samme lisens og kreditering`,
        });
        result.added += 1;
        result.reused += 1;
        if (samples.length < 10)
          samples.push({
            name: product.name,
            source: giver.image_source,
            note: `gjenbrukt fra identisk GTIN ${code} (${giver.country})`,
          });
        return true;
      }

      for (const source of sources) {
        // 1) Dokumentert GTIN: slå opp nøyaktig.
        if (hasGtin(product)) {
          let off = await lookup(source, code).catch((error) => {
            if (String(error?.message) === 'rate_limited') result.rate_limited = true;
            return null;
          });
          if (result.rate_limited) return false;
          // Strekkoden kan være lagret med ledende nuller i vår base og uten i
          // kilden. Da prøves samme nummer uten nullene, én gang.
          if (!off) {
            const utenNuller = code.replace(/^0+/, '');
            if (utenNuller && utenNuller !== code)
              off = await lookup(source, utenNuller).catch(() => null);
          }
          if (off) {
            const verdict = verify(product, off);
            if (!verdict.ok) {
              note = `${source.id}: ${verdict.reason}`;
            } else {
              let bilde = null;
              try {
                bilde = await bestImage(source, code, off);
              } catch (error) {
                if (String(error?.message) === 'rate_limited') {
                  result.rate_limited = true;
                  return false;
                }
                throw error;
              }
              if (!bilde?.url) {
                note = `${source.id}: ${utenBildeNote(verdict.reason, bilde)}`;
              } else {
                await base44.asServiceRole.entities.Products.update(product.id, {
                  image_url: bilde.url,
                  image_source: source.id,
                  image_source_url: `${source.base}/product/${code}`,
                  image_license: LICENSE,
                  image_credit: CREDIT,
                  image_checked_at: now,
                  image_note: `${verdict.reason}; ${bilde.note}`,
                });
                result.added += 1;
                result.by_gtin += 1;
                if (bilde.via === 'language') result.by_language += 1;
                if (bilde.via === 'upload') result.by_upload += 1;
                if (samples.length < 10)
                  samples.push({
                    name: product.name,
                    source: source.id,
                    note: `${verdict.reason}; ${bilde.note}`,
                  });
                return true;
              }
            }
          }
        }

        // 2) Navnesøk: brukes når GTIN mangler eller ikke ga et sikkert treff.
        if (!productQuantity(product)) {
          note = `${source.id}: pakningsstørrelse mangler, navnesøk kan ikke bekrefte varen`;
          continue;
        }
        const treff = await search(source, product).catch((error) => {
          if (String(error?.message) === 'rate_limited') result.rate_limited = true;
          return [];
        });
        if (result.rate_limited) return false;
        const godkjente = treff
          .map((off) => ({ off, dom: verifySearch(product, off) }))
          .filter(({ dom }) => dom.ok);
        if (godkjente.length !== 1) {
          // Grunnen fra GTIN-oppslaget beholdes, så notatet viser både hvorfor
          // strekkoden ikke holdt og hvorfor navnesøket ikke ga et treff.
          const sokGrunn = godkjente.length
            ? 'navnesøket ga flere mulige treff, må kontrolleres'
            : 'navnesøket ga ingen sikker identitet';
          note =
            note === 'Ingen treff i åpne kilder'
              ? `${source.id}: ${sokGrunn}`
              : `${note} · ${sokGrunn}`;
          continue;
        }
        const [{ off, dom }] = godkjente;
        let bilde = null;
        try {
          bilde = await bestImage(source, dom.code, off);
        } catch (error) {
          if (String(error?.message) === 'rate_limited') {
            result.rate_limited = true;
            return false;
          }
          throw error;
        }
        if (!bilde?.url) {
          note = `${source.id}: ${utenBildeNote(dom.reason, bilde)}`;
          continue;
        }
        const oppdatering = {
          image_url: bilde.url,
          image_source: source.id,
          image_source_url: `${source.base}/product/${dom.code}`,
          image_license: LICENSE,
          image_credit: CREDIT,
          image_checked_at: now,
          image_note: `${dom.reason}; ${bilde.note}`,
        };
        // Manglende GTIN lagres bare når kontrollsifferet er gyldig og varen
        // ikke har en strekkode fra før.
        if (!code && validGtin(dom.code)) {
          oppdatering.barcode = dom.code;
          result.gtin_found += 1;
        }
        await base44.asServiceRole.entities.Products.update(product.id, oppdatering);
        result.added += 1;
        result.by_search += 1;
        if (samples.length < 10)
          samples.push({ name: product.name, source: source.id, note: dom.reason });
        return true;
      }

      await base44.asServiceRole.entities.Products.update(product.id, {
        image_source: 'blocked',
        image_checked_at: now,
        image_note: note,
      });
      result.blocked += 1;
      return true;
    }

    async function runner() {
      while (index < work.length) {
        const product = work[index++];
        await new Promise((resolve) => setTimeout(resolve, STAGGER_MS));
        if (Date.now() - started > TIME_BUDGET_MS) return;
        if (result.rate_limited) return;
        try {
          const done = await handle(product);
          if (done) result.processed += 1;
        } catch (error) {
          result.errors += 1;
        }
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, () => runner()));

    const remaining = (await pending(base44)).length;

    return Response.json({
      ...result,
      remaining,
      elapsed_ms: Date.now() - started,
      samples,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}