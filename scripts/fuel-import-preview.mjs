// Run manually: node scripts/fuel-import-preview.mjs
// Optional: --existing <export.json> --sweden <verified-source.json> --sweden-csv <d1.csv> --fetch-eu
// This script never connects to Base44, writes to a DB or publishes prices.
import { readFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import { fetchSsb, swedishRows, parseSwedishD1Csv, planImport } from "../base44/shared/fuelImport.js";
import {
  EU_ALLOWED_ORIGIN,
  EU_BULLETIN_PAGE_URL,
  assertEuPriceDateFresh,
  discoverEuWeeklyUrl,
  parseEuWorkbookDateFromXml,
  verifyEuWorkbookDate,
} from "../base44/shared/fuelEuDiscovery.js";
import {
  fetchWithOriginCheckedRedirects,
  readResponseBytesWithLimit,
} from "../base44/shared/safeFetch.js";

const MAX_BYTES = 2000000;
const MAX_UNZIPPED_BYTES = 10000000;

const args = process.argv.slice(2);
const options = {};
for (let i = 0; i < args.length; i += 1) {
  const name = args[i];
  if (name === "--fetch-eu") {
    options.fetchEu = true;
    continue;
  }
  const value = args[i + 1];
  if (!["--existing", "--sweden", "--sweden-csv"].includes(name) || !value || value.startsWith("--")) {
    throw new Error(
      "Bruk: node scripts/fuel-import-preview.mjs [--existing export.json] [--fetch-eu | --sweden verified-source.json | --sweden-csv d1.csv]"
    );
  }
  options[name] = value;
  i += 1;
}

const swedishModes = [options.fetchEu, options["--sweden"], options["--sweden-csv"]].filter(Boolean);
if (swedishModes.length > 1) {
  throw new Error("Velg bare én svensk kilde.");
}

// Minimal, streng ZIP-leser for XLSX-dato-kontroll (ingen ekstra avhengigheter).
function readXlsxXmlEntries(bytes) {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocdOffset = -1;
  const searchStart = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= searchStart; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("Ugyldig ZIP/XLSX-fil.");
  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const wanted = new Set();
  const seenNames = new Set();
  const out = {};
  let totalUncompressed = 0;
  let pos = cdOffset;

  for (let i = 0; i < entryCount; i += 1) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error("Skadet ZIP-katalog i EU-prisfil.");
    }
    const method = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const uncompressedSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    if (seenNames.has(name)) throw new Error("Duplikat fil i EU-arbeidsbok.");
    seenNames.add(name);
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_UNZIPPED_BYTES) {
      throw new Error("EU-arbeidsbok overskrider tillatt utpakket størrelse.");
    }
    if (/^xl\/(workbook\.xml|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(name)) {
      wanted.add({ name, method, compressedSize, localHeaderOffset });
    }
  }

  for (const item of wanted) {
    if (item.localHeaderOffset + 30 > buf.length || buf.readUInt32LE(item.localHeaderOffset) !== 0x04034b50) {
      throw new Error("Skadet lokal ZIP-header i EU-prisfil.");
    }
    const lhNameLen = buf.readUInt16LE(item.localHeaderOffset + 26);
    const lhExtraLen = buf.readUInt16LE(item.localHeaderOffset + 28);
    const dataStart = item.localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const dataEnd = dataStart + item.compressedSize;
    if (dataEnd > buf.length) throw new Error("Avkortet innhold i EU-prisfil.");
    const raw = buf.subarray(dataStart, dataEnd);
    let content;
    if (item.method === 0) content = raw;
    else if (item.method === 8) content = inflateRawSync(raw, { maxOutputLength: MAX_UNZIPPED_BYTES });
    else throw new Error("Ikke-støttet komprimering i EU-prisfil.");
    out[item.name] = content.toString("utf8");
  }

  const sheets = Object.keys(out).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  if (sheets.length !== 1 || sheets[0] !== "xl/worksheets/sheet1.xml" || !out["xl/workbook.xml"]) {
    throw new Error("Uventet regnearkstruktur i EU-prisfil.");
  }
  return out;
}

async function probeEuBulletin(now) {
  try {
    const res = await fetchWithOriginCheckedRedirects(EU_BULLETIN_PAGE_URL, {
      allowedOrigin: EU_ALLOWED_ORIGIN,
      maxRedirects: 5,
      timeoutMs: 15000,
    });
    const html = new TextDecoder().decode(await readResponseBytesWithLimit(res, MAX_BYTES));
    const discovered = discoverEuWeeklyUrl(html, EU_BULLETIN_PAGE_URL);

    if (discovered.filenameDate) {
      try {
        assertEuPriceDateFresh(discovered.filenameDate, now);
      } catch (error) {
        return {
          status: "stale_eu_publication",
          page_url: EU_BULLETIN_PAGE_URL,
          discovered_url: discovered.url,
          filename_date: discovered.filenameDate,
          workbook_date_verified: false,
          message: error.message,
        };
      }
    }

    // Last ned selve .xlsx-filen (med samme strenge omdirigeringskontroll)
    // og verifiser datoen inne i arbeidsboken (celle A2).
    const bookRes = await fetchWithOriginCheckedRedirects(discovered.url, {
      allowedOrigin: EU_ALLOWED_ORIGIN,
      maxRedirects: 5,
      timeoutMs: 20000,
    });
    const bookBytes = await readResponseBytesWithLimit(bookRes, MAX_BYTES);
    const xmlEntries = readXlsxXmlEntries(bookBytes);
    const workbookDate = parseEuWorkbookDateFromXml(
      xmlEntries["xl/workbook.xml"],
      xmlEntries["xl/worksheets/sheet1.xml"],
      xmlEntries["xl/sharedStrings.xml"] || ""
    );

    try {
      const verified = verifyEuWorkbookDate(workbookDate, {
        filenameDate: discovered.filenameDate,
        now,
      });
      return {
        status: "fresh_workbook_verified",
        page_url: EU_BULLETIN_PAGE_URL,
        discovered_url: discovered.url,
        filename_date: discovered.filenameDate,
        workbook_date: verified.date,
        age_days: verified.ageDays,
        workbook_date_verified: true,
        note: "Datoen inne i EU-filen (A2) er verifisert fersk og i samsvar med filnavnet. Kjør syncFuelPrices i Base44 preview for ECB-omregning.",
      };
    } catch (error) {
      const isMismatch =
        Boolean(discovered.filenameDate) && workbookDate !== discovered.filenameDate;
      return {
        status: isMismatch ? "workbook_date_mismatch" : "stale_eu_publication",
        page_url: EU_BULLETIN_PAGE_URL,
        discovered_url: discovered.url,
        filename_date: discovered.filenameDate,
        workbook_date: workbookDate,
        workbook_date_verified: false,
        message: error.message,
      };
    }
  } catch (error) {
    return { status: "fetch_error", message: String(error?.message || error) };
  }
}

const now = Date.now();
const incoming = await fetchSsb(fetch, now);
let swedishStatus = "not_fetched";
let euDiscovery = null;

if (options["--sweden"]) {
  incoming.push(...swedishRows(JSON.parse(await readFile(options["--sweden"], "utf8")), now));
  swedishStatus = "manual_verified_input";
} else if (options["--sweden-csv"]) {
  incoming.push(...parseSwedishD1Csv(await readFile(options["--sweden-csv"], "utf8"), now));
  swedishStatus = "local_d1_csv";
} else if (options.fetchEu) {
  euDiscovery = await probeEuBulletin(now);
  swedishStatus = euDiscovery.status;
}

const existing = options["--existing"]
  ? JSON.parse(await readFile(options["--existing"], "utf8"))
  : null;
if (existing !== null && !Array.isArray(existing)) {
  throw new Error("Eksport må være en JSON-liste.");
}

console.log(
  JSON.stringify(
    {
      mode: "preview_only",
      checked_against_database_export: existing !== null,
      rows: incoming,
      plan: existing === null ? null : planImport(incoming, existing, now),
      swedish_status: swedishStatus,
      eu_discovery: euDiscovery,
    },
    null,
    2
  )
);
