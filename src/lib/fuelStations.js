// Kuratert grunnlagsliste over verifiserte bensinstasjoner langs svenskegrensen.
// Alle oppføringer er verifisert med adresse og offisiell kildelenke (2026-12-26).
// Brukes kun som valg i rapportskjemaet og til områdeprioritering – inneholder
// aldri fiktive priser.

export const PRIORITY_AREAS = ["Strömstad", "Nordby", "Svinesund", "Halden"];

export const CURATED_FUEL_STATIONS = [
  // Strömstad & Nordby (Sverige)
  {
    country: "SE",
    name: "OKQ8 Strömstad",
    area: "Strömstad",
    address: "Solviksgatan 2, 452 35 Strömstad",
    sourceUrl: "https://www.okq8.se/pa-stationen/bensinstationer/stromstad-solviksgatan/",
    verifiedAt: "2026-12-26",
  },
  {
    country: "SE",
    name: "Circle K Strömstad",
    area: "Strömstad",
    address: "Oslovägen 42, 452 35 Strömstad",
    sourceUrl: "https://www.circlek.se/station/circle-k-stromstad",
    verifiedAt: "2026-12-26",
  },
  {
    country: "SE",
    name: "Circle K Strömstad E6",
    area: "Strömstad",
    address: "Bastekärrsvägen 2, 452 94 Strömstad",
    sourceUrl: "https://www.circlek.se/station/circle-k-stromstad-e6",
    verifiedAt: "2026-12-26",
  },
  {
    country: "SE",
    name: "INGO Strömstad",
    area: "Strömstad",
    address: "Vik Vägskäl, 452 97 Strömstad",
    sourceUrl: "https://www.ingo.se/",
    verifiedAt: "2026-12-26",
  },
  {
    country: "SE",
    name: "OKQ8 Nordby",
    area: "Nordby",
    address: "Nordby Köpcenter 5, 452 70 Strömstad",
    sourceUrl: "https://www.okq8.se/pa-stationen/bensinstationer/nordby-kopcentrum/",
    verifiedAt: "2026-12-26",
  },
  // Svinesund & Halden (Norge)
  {
    country: "NO",
    name: "Esso Svinesundparken",
    area: "Svinesund",
    address: "Svinesundparken 9, 1788 Halden",
    sourceUrl: "https://essosvinesund.no/",
    verifiedAt: "2026-12-26",
  },
  {
    country: "NO",
    name: "Esso Express Svinesundparken",
    area: "Svinesund",
    address: "Svinesundparken 10, 1788 Halden",
    sourceUrl: "https://www.esso.no/",
    verifiedAt: "2026-12-26",
  },
  {
    country: "NO",
    name: "St1 Svinesund E6",
    area: "Svinesund",
    address: "Svinesundparken 2, 1788 Halden",
    sourceUrl: "https://www.st1.no/stasjoner/st1-svinesund",
    verifiedAt: "2026-12-26",
  },
  {
    country: "NO",
    name: "Circle K Truck Svinesund",
    area: "Svinesund",
    address: "Svinesundsveien 337, 1789 Berg i Østfold",
    sourceUrl: "https://www.circlek.no/stasjon/circle-k-truck-halden-cl",
    verifiedAt: "2026-12-26",
  },
  {
    country: "NO",
    name: "Circle K Automat Halden",
    area: "Halden",
    address: "Kirkebakken 8–10, 1767 Halden",
    sourceUrl: "https://www.circlek.no/stasjon/circle-k-automat-halden",
    verifiedAt: "2026-12-26",
  },
  {
    country: "NO",
    name: "Circle K Busterudgata",
    area: "Halden",
    address: "Busterudgata 1, 1776 Halden",
    sourceUrl: "https://www.circlek.no/stasjon/circle-k-busterudgata",
    verifiedAt: "2026-12-26",
  },
  {
    country: "NO",
    name: "St1 Halden",
    area: "Halden",
    address: "Garvergata 4, 1772 Halden",
    sourceUrl: "https://www.st1.no/stasjoner/st1-halden",
    verifiedAt: "2026-12-26",
  },
  {
    country: "NO",
    name: "Uno-X Høvleriet Halden",
    area: "Halden",
    address: "Walkers gate 10, 1771 Halden",
    sourceUrl: "https://www.unox.no/",
    verifiedAt: "2026-12-26",
  },
];

export function normalizeStationName(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function foldForMatch(value) {
  return normalizeStationName(value)
    .replace(/ö/g, "o")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .replace(/ä/g, "a")
    .replace(/æ/g, "a");
}

// Lavere tall = høyere prioritet (Strömstad, Nordby, Svinesund, Halden).
export function fuelAreaPriority(stationOrArea) {
  const text = foldForMatch(stationOrArea);
  if (!text) return 99;
  for (let i = 0; i < PRIORITY_AREAS.length; i += 1) {
    if (text.includes(foldForMatch(PRIORITY_AREAS[i]))) return i;
  }
  return 99;
}

export function inferAreaLabel(stationOrArea, country) {
  const text = foldForMatch(stationOrArea);
  for (const area of PRIORITY_AREAS) {
    if (text.includes(foldForMatch(area))) return area;
  }
  return country === "SE" ? "Sverige" : "Norge";
}

// Slår sammen kuraterte stasjoner og eksisterende lokale stasjoner fra databasen.
// Dedupliserer på land + normalisert stasjonsnavn og sorterer etter prioriterte områder.
export function buildStationOptions(existingRows = [], country = null) {
  const seen = new Set();
  const options = [];

  const add = (item) => {
    if (!item || !["NO", "SE"].includes(item.country)) return;
    if (country && item.country !== country) return;
    const name = String(item.name || "").replace(/\s+/g, " ").trim();
    if (!name) return;
    const key = `${item.country}|${normalizeStationName(name)}`;
    if (seen.has(key)) return;
    seen.add(key);
    options.push({
      country: item.country,
      name,
      area: item.area || inferAreaLabel(name, item.country),
      address: item.address || null,
      sourceUrl: item.sourceUrl || null,
      source: item.source || "curated",
    });
  };

  for (const station of CURATED_FUEL_STATIONS) {
    add({ ...station, source: "curated" });
  }

  for (const row of existingRows || []) {
    if (!row || row.is_average === true) continue;
    const name = String(row.station_or_area || "").trim();
    if (!name) continue;
    add({
      country: row.country,
      name,
      area: inferAreaLabel(name, row.country),
      source: "existing",
    });
  }

  return options.sort((a, b) => {
    if (a.country !== b.country) return a.country === "SE" ? -1 : 1;
    const pa = fuelAreaPriority(`${a.area} ${a.name}`);
    const pb = fuelAreaPriority(`${b.area} ${b.name}`);
    if (pa !== pb) return pa - pb;
    return a.name.localeCompare(b.name, "nb-NO");
  });
}
