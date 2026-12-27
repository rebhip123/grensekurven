// Ren JS-hjelper for å oppdage nyeste avgiftsinkludert ukesfil fra
// EU Weekly Oil Bulletin (kun forhåndsvisning, strengt domene-låst).

export const EU_BULLETIN_PAGE_URL =
  "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en";
export const EU_ALLOWED_ORIGIN = "https://energy.ec.europa.eu";
export const ECB_ALLOWED_ORIGIN = "https://www.ecb.europa.eu";
export const EU_MAX_AGE_DAYS = 21;

const DAY_MS = 86400000;

function extractDateFromUrl(rawUrl) {
  let decoded = rawUrl;
  try {
    decoded = decodeURIComponent(rawUrl.replace(/\+/g, " "));
  } catch {
    decoded = rawUrl;
  }
  const match = decoded.match(/(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

// Finner nyeste "Weekly prices with Taxes"-lenke (.xlsx) fra HTML-en på den
// offisielle EU-siden. Avviser lenker utenfor https://energy.ec.europa.eu.
export function discoverEuWeeklyUrl(html, pageUrl = EU_BULLETIN_PAGE_URL) {
  if (typeof html !== "string" || !html) {
    throw new Error("Tom HTML fra EU Weekly Oil Bulletin.");
  }
  const base = new URL(pageUrl);
  if (base.origin !== EU_ALLOWED_ORIGIN || base.protocol !== "https:") {
    throw new Error("Ugyldig EU-kildeside.");
  }

  const hrefRegex = /href=["']([^"']+)["']/gi;
  const candidates = [];
  const seen = new Set();
  let match;

  while ((match = hrefRegex.exec(html)) !== null) {
    const rawHref = match[1].replace(/&amp;/g, "&").trim();
    if (!rawHref || /^(javascript|data|mailto):/i.test(rawHref)) continue;

    let resolved;
    try {
      resolved = new URL(rawHref, base);
    } catch {
      continue;
    }
    if (resolved.protocol !== "https:" || resolved.origin !== EU_ALLOWED_ORIGIN) {
      continue;
    }
    if (!resolved.pathname.startsWith("/document/download/")) continue;

    let decodedSearch = "";
    try {
      decodedSearch = decodeURIComponent((resolved.pathname + resolved.search).replace(/\+/g, " "));
    } catch {
      decodedSearch = resolved.pathname + resolved.search;
    }

    const lower = decodedSearch.toLowerCase();
    if (
      !lower.includes("weekly prices with taxes") ||
      lower.includes("without taxes") ||
      !lower.endsWith(".xlsx")
    ) {
      continue;
    }

    const href = resolved.toString();
    if (seen.has(href)) continue;
    seen.add(href);
    candidates.push({
      url: href,
      filenameDate: extractDateFromUrl(decodedSearch),
    });
  }

  if (candidates.length === 0) {
    throw new Error("Fant ingen «Weekly prices with Taxes» .xlsx-lenke på EU-siden.");
  }

  candidates.sort((a, b) => (b.filenameDate || "").localeCompare(a.filenameDate || ""));
  return candidates[0];
}

// Sjekker om en EU-prisdato (YYYY-MM-DD) er en ekte kalenderdato og innenfor maks 21 dager.
export function assertEuPriceDateFresh(dateStr, now = Date.now(), sourceLabel = "EU Weekly Oil Bulletin") {
  const text = String(dateStr || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new Error(`Ugyldig dato i ${sourceLabel}: ${dateStr}`);
  }
  const ms = Date.parse(`${text}T00:00:00.000Z`);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== text) {
    throw new Error(`Uleselig dato i ${sourceLabel}: ${dateStr}`);
  }
  if (ms > now) {
    throw new Error(`Fremtidig dato i ${sourceLabel}: ${dateStr}`);
  }
  const ageDays = Math.floor((now - ms) / DAY_MS);
  if (ageDays > EU_MAX_AGE_DAYS) {
    throw new Error(
      `${sourceLabel} er utdatert (nyeste publiserte fil på energy.ec.europa.eu er datert ${dateStr}, ${ageDays} dager gammel – grensen er ${EU_MAX_AGE_DAYS} dager).`
    );
  }
  return ageDays;
}

// Sjekker at datoen i selve Excel-arket (A2) stemmer med eventuell dato i filnavnet.
export function assertEuDatesMatch(workbookDate, filenameDate) {
  if (!filenameDate) return;
  if (workbookDate !== filenameDate) {
    throw new Error(
      `Dato i EU-prisfilen (${workbookDate}) stemmer ikke med filnavnets dato (${filenameDate}).`
    );
  }
}

// Samlet kontroll av dato hentet fra selve EU-prisfilen (A2).
export function verifyEuWorkbookDate(
  workbookDate,
  { filenameDate = null, now = Date.now(), sourceLabel = "EU Weekly Oil Bulletin" } = {}
) {
  assertEuDatesMatch(workbookDate, filenameDate);
  const ageDays = assertEuPriceDateFresh(workbookDate, now, sourceLabel);
  return { date: workbookDate, ageDays };
}

function decodeXmlEntities(text) {
  return String(text || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function assertSafeXml(xmlText) {
  if (typeof xmlText !== "string" || !xmlText) {
    throw new Error("Tom XML i EU-prisfil.");
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(xmlText)) {
    throw new Error("Uventet XML-deklarasjon i EU-prisfil.");
  }
}

// Leser dato (A2) og sjekker grunnleggende struktur fra utpakkede XLSX-XML-filer
// uten eksterne avhengigheter (brukes i Node-forhåndsvisning og tester).
export function parseEuWorkbookDateFromXml(workbookXml, sheet1Xml, sharedStringsXml = "") {
  assertSafeXml(workbookXml);
  assertSafeXml(sheet1Xml);

  const date1904Match = workbookXml.match(/<workbookPr\b[^>]*\bdate1904=["']([^"']*)["']/i);
  if (date1904Match && !["0", "false"].includes(date1904Match[1])) {
    throw new Error("Feil datosystem i EU-prisfil.");
  }

  const sharedStrings = [];
  if (sharedStringsXml) {
    assertSafeXml(sharedStringsXml);
    const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
    let siMatch;
    while ((siMatch = siRegex.exec(sharedStringsXml)) !== null) {
      let text = "";
      const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
      let tMatch;
      while ((tMatch = tRegex.exec(siMatch[1])) !== null) {
        text += decodeXmlEntities(tMatch[1]);
      }
      sharedStrings.push(text);
    }
  }

  const cells = new Map();
  const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi;
  let cellMatch;
  while ((cellMatch = cellRegex.exec(sheet1Xml)) !== null) {
    const attrs = cellMatch[1];
    const body = cellMatch[2] || "";
    const refMatch = attrs.match(/\br=["']([A-Z]+\d+)["']/);
    if (!refMatch) continue;
    const key = refMatch[1];
    if (!["A1", "B1", "C1", "A2", "B2", "C2"].includes(key)) continue;
    if (cells.has(key)) throw new Error("Duplikat celle i EU-prisfil.");

    const typeMatch = attrs.match(/\bt=["']([^"']*)["']/);
    const type = typeMatch ? typeMatch[1] : "";
    let val = "";
    if (type === "inlineStr") {
      const tMatch = body.match(/<t\b[^>]*>([\s\S]*?)<\/t>/i);
      val = tMatch ? decodeXmlEntities(tMatch[1]) : "";
    } else {
      const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i);
      val = vMatch ? decodeXmlEntities(vMatch[1]) : "";
      if (type === "s") val = sharedStrings[Number(val)] ?? "";
    }
    cells.set(key, val);
  }

  if (
    cells.get("A1")?.trim() !== "in EUR" ||
    !cells.get("B1")?.trim().startsWith("Euro-super 95") ||
    !cells.get("C1")?.includes("Automotive gas oil") ||
    cells.get("B2") !== "1000 l" ||
    cells.get("C2") !== "1000 l"
  ) {
    throw new Error("Feil prisgrunnlag i EU-prisfil.");
  }

  const serial = Number(cells.get("A2"));
  if (!Number.isInteger(serial) || serial < 40000 || serial > 60000) {
    throw new Error("Feil dato i EU-prisfil.");
  }
  return new Date(Date.UTC(1899, 11, 30) + serial * DAY_MS).toISOString().slice(0, 10);
}
