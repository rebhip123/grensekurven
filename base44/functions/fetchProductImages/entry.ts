import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Produktbilder fra åpne kilder (Open Food Facts / Open Products Facts).
//
// Regler som følges her:
//  - Kun bilder hentes. Ingen andre produktdata importeres, så ODbL-vilkårene
//    for databasen er ikke i spill. Bildene er CC BY-SA 3.0 og krever
//    kreditering, lisens og lenke til kilden – det lagres på produktet.
//  - Et bilde settes bare når produktidentiteten er kontrollert: samme GTIN,
//    merke og pakningsstørrelse (eller navn når kilden mangler pakning).
//    Alt annet registreres som blokkert, uten bilde.
//  - Eksisterende bilder overskrives aldri.
//  - Resultatet lagres på produktet (image_checked_at), så samme vare aldri
//    slås opp på nytt. Funksjonen er derfor trygg å kjøre i flere omganger.
//  - Identifiserende User-Agent, to samtidige kall og 600 ms mellom hvert
//    oppstartskall holder oss under kildenes grense på 100 kall i minuttet.

const USER_AGENT =
  'Grensekurven/1.0 (+https://pastel-smart-grense-handel.base44.app)';

const SOURCES = [
  { id: 'openfoodfacts', base: 'https://world.openfoodfacts.org' },
  { id: 'openproductsfacts', base: 'https://world.openproductsfacts.org' },
];

const FIELDS = 'code,product_name,brands,quantity,image_front_url';
const LICENSE = 'CC BY-SA 3.0';
const CREDIT = '© Open Food Facts-bidragsytere';

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 150;
// Kildene deler IP-adresse med mange andre tjenester, og svarer 429 på raske
// serier. Ett kall av gangen med 1,2 s mellomrom gir ~50 oppslag i minuttet –
// godt under grensen på 100.
const STAGGER_MS = 1200;
const CONCURRENCY = 1;
const TIME_BUDGET_MS = 150000;
const RECHECK_DAYS = 90;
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

function normalize(value) {
  return String(value ?? '')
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

function brandMatches(product, off) {
  const ours = normalize(product?.brand);
  const theirs = normalize(off?.brands);
  if (!ours || !theirs) return false;
  if (theirs.includes(ours)) return true;
  const ourTokens = tokens(product?.brand);
  const theirTokens = tokens(off?.brands);
  return ourTokens.some((t) => theirTokens.includes(t));
}

// Produktidentiteten må være dokumentert før et bilde brukes.
function verify(product, off) {
  const code = digits(product?.barcode);
  if (!code || digits(off?.code) !== code)
    return { ok: false, reason: `GTIN stemmer ikke (${off?.code || 'mangler'})` };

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
  if (!brandOk) return { ok: false, reason: 'merke stemmer ikke med varen' };

  return {
    ok: true,
    reason: `GTIN ${code} bekreftet, merke kontrollert${
      quantityOk ? ' og pakning kontrollert' : ', pakning ikke oppgitt i kilden'
    }`,
  };
}

async function lookup(source, code, attempt = 0) {
  const url = `${source.base}/api/v2/product/${code}.json?fields=${FIELDS}`;
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  // Én kontrollert pause før vi gir opp, så en kortvarig serie ikke stopper
  // hele kjøringen.
  if (response.status === 429) {
    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 10000));
      return lookup(source, code, 1);
    }
    throw new Error('rate_limited');
  }
  if (!response.ok) return null;
  const json = await response.json();
  if (json?.status !== 1 || !json?.product) return null;
  return json.product;
}

function imageUrl(value) {
  const url = String(value ?? '').trim();
  if (!url.startsWith('https://')) return null;
  if (!/^https:\/\/images\./.test(url)) return null;
  return url;
}

function recentlyChecked(product) {
  const at = Date.parse(product?.image_checked_at || '');
  if (!Number.isFinite(at)) return false;
  return Date.now() - at < RECHECK_DAYS * 86400000;
}

// GTIN-prefiks 20–29 er butikkinterne koder (veievarer og egne artikler) og
// finnes aldri i åpne produktkilder. De slås ikke opp i det hele tatt.
function isInternalCode(code) {
  return /^2\d/.test(code);
}

function eligible(product) {
  if (product?.country !== 'SE') return false;
  if (String(product?.image_url || '').trim()) return false;
  if (product?.is_variant_group === true) return false;
  if (product?.package_uncertain === true) return false;
  const code = digits(product?.barcode);
  if (!/^\d{8,14}$/.test(code)) return false;
  if (isInternalCode(code)) return false;
  return !recentlyChecked(product);
}

async function pendingSwedish(base44) {
  const page = await base44.asServiceRole.entities.Products.filter(
    { country: 'SE' },
    { limit: 500, sort: 'created_date' },
  );
  return (page?.items || []).filter(eligible);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (user && user.role !== 'admin')
      return Response.json({ error: 'Kun administrator' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const limit = Math.min(Math.max(Number(body?.limit) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    const ids = Array.isArray(body?.product_ids) ? body.product_ids : [];
    const started = Date.now();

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
      candidates = await pendingSwedish(base44);
    }

    const work = candidates.filter(eligible).slice(0, limit);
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
    const result = { processed: 0, added: 0, blocked: 0, errors: 0, rate_limited: false };
    const samples = [];
    let index = 0;

    async function handle(product) {
      const code = digits(product.barcode);
      let note = 'Ingen treff i åpne kilder';

      // Open Products Facts dekker bleier og husholdning. Vanlige matvarer
      // slås bare opp i Open Food Facts, så vi ikke bruker to kall på hver vare.
      const nonFood = NON_FOOD.test(
        `${product?.category || ''} ${product?.name || ''}`,
      );
      const sources = nonFood ? SOURCES : [SOURCES[0]];

      for (const source of sources) {
        const off = await lookup(source, code).catch((error) => {
          if (String(error?.message) === 'rate_limited') result.rate_limited = true;
          return null;
        });
        if (result.rate_limited) return false;
        if (!off) continue;

        const verdict = verify(product, off);
        if (!verdict.ok) {
          note = `${source.id}: ${verdict.reason}`;
          continue;
        }
        const image = imageUrl(off.image_front_url);
        if (!image) {
          note = `${source.id}: ${verdict.reason}, men kilden har ikke forsidebilde`;
          continue;
        }

        await base44.asServiceRole.entities.Products.update(product.id, {
          image_url: image,
          image_source: source.id,
          image_source_url: `${source.base}/product/${code}`,
          image_license: LICENSE,
          image_credit: CREDIT,
          image_checked_at: now,
          image_note: verdict.reason,
        });
        result.added += 1;
        if (samples.length < 10)
          samples.push({ name: product.name, source: source.id, note: verdict.reason });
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

    const remaining = (await pendingSwedish(base44)).length;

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