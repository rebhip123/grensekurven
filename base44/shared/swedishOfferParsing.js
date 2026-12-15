import { stockholmDate } from "./pricePolicy.js";

export const SWEDISH_OFFER_SOURCES = [
  {
    id: "nordby-supermarket",
    name: "Nordby Supermarket",
    chain: "nordby-supermarket",
    location: "Nordby",
    url: "https://www.nordbysupermarket.se/ukens-tilbud",
  },
  {
    id: "maximat-nordby",
    name: "MaxiMat Nordby",
    chain: "maximat",
    location: "Nordby",
    url: "https://www.maximatnordby.se/ukens-tilbud",
  },
  {
    id: "maximat-svinesund",
    name: "MaxiMat Svinesund",
    chain: "maximat",
    location: "Svinesund",
    url: "https://www.maximatsvinesund.se/ukens-tilbud",
  },
];

const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
const MONTHS = [
  "januar",
  "februar",
  "mars",
  "april",
  "mai",
  "juni",
  "juli",
  "august",
  "september",
  "oktober",
  "november",
  "desember",
];

export function campaignEnd(text, now = new Date()) {
  const match = clean(text).match(
    /tilbudene gjelder t\.o\.m\.\s+(?:\p{L}+\s+)?(\d{1,2})\.?\s+(\p{L}+)(?:\s+(20\d{2}))?/iu,
  );
  if (!match) return null;
  const month = MONTHS.indexOf(match[2].toLowerCase());
  if (month < 0) return null;
  const current = new Date(stockholmDate(now) + "T12:00:00Z");
  const year = current.getUTCFullYear();
  const years = match[3] ? [Number(match[3])] : [year - 1, year, year + 1];
  const candidates = years
    .map((y) => new Date(Date.UTC(y, month, Number(match[1]), 12)))
    .filter(
      (d) => d.getUTCMonth() === month && d.getUTCDate() === Number(match[1]),
    )
    .sort((a, b) => Math.abs(a - current) - Math.abs(b - current));
  const date = candidates[0];
  // Refuse ambiguous old/new campaign pages; never replace an unknown date by today.
  if (!date || Math.abs(date - current) > 45 * 86400000) return null;
  return date.toISOString().slice(0, 10);
}

export function parsePackage(description, weighted = false) {
  if (weighted)
    return {
      quantity: 1,
      unit: "kg",
      package_label: "Pris per kg · veievare",
      sold_by_weight: true,
    };
  const range = description.match(
    /\d+(?:[.,]\d+)?\s*[-–]\s*\d+(?:[.,]\d+)?\s*(?:kg|g|ml|cl|liter|l)\b/i,
  );
  if (range)
    return {
      quantity: null,
      unit: null,
      package_label: range[0],
      is_variant_group: true,
    };
  const match = description.match(
    /(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|liter|l)\b/i,
  );
  if (!match) return { quantity: null, unit: null, package_label: description };
  const unit = match[3].toLowerCase().replace("liter", "l");
  return {
    quantity: Number(match[1] || 1) * Number(match[2].replace(",", ".")),
    unit,
    package_label: match[0],
  };
}

export function parseBundlePrice(text, explicitCents = null) {
  // Les bare entydige flerkjøp: hele kroner, eksplisitt desimaltegn,
  // hevede øretall eller separat ørefelt. Ikke gjett desimalplassering.
  const match = text.match(/^(\d{1,2})\s*(?:för|for)\s+(\d{1,5})(?:[,.](\d{2})|([⁰¹²³⁴⁵⁶⁷⁸⁹]{2}))?$/i);
  if (!match || Number(match[1]) < 2) return null;
  if (explicitCents !== null && (match[3] || match[4] || !/^\d{2}$/.test(explicitCents))) return null;
  const cents = explicitCents ?? match[3] ?? (match[4] ? [...match[4]].map(c => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join("") : "00");
  const price = Number(match[2]) + Number(cents) / 100;
  return price > 0 ? { count: Number(match[1]), price } : null;
}

// load is injected so the same parser is exercised in Node tests and Deno.
export function parseSwedishOffers(html, source, load, now = new Date()) {
  const $ = load(html);
  const main = $("main");
  const validUntil = campaignEnd(main.text(), now);
  if (!validUntil)
    throw new Error(
      "Tilbudsperioden kunne ikke bekreftes. Ingen priser importert.",
    );
  const offers = [];
  const warnings = [];
  main.find("article").each((index, element) => {
    const card = $(element);
    const name = clean(card.find("h3").first().text());
    if (!name) return;
    // Prisfeltet er elementet med klassen text-[4.375rem]. Vanligvis et <span>
    // med hele kroner og øre i nabo-diven, men noen kort oppgir flerkjøpet i
    // selve prisfeltet som «2 for 50»: antall for totalpris i hele kroner.
    const priceEl = card
      .find("span, p")
      .filter((_, el) =>
        ($(el).attr("class") || "").includes("text-[4.375rem]"),
      )
      .first();
    const priceText = clean(priceEl.text());
    const superscript = priceEl.find("sup");
    const basePriceEl = priceEl.clone();
    basePriceEl.find("sup").remove();
    const basePriceText = clean(basePriceEl.text());
    const supText = clean(superscript.text());
    const bundle = superscript.length
      ? parseBundlePrice(
          basePriceText,
          superscript.length === 1 &&
            priceText === clean(basePriceText + supText) ? supText : "",
        )
      : parseBundlePrice(priceText);
    const cents = clean(priceEl.next("div").find("span").first().text());
    if (!bundle && (superscript.length || !/^\d{1,5}$/.test(priceText) || !/^\d{2}$/.test(cents))) {
      warnings.push(`Kort ${index + 1}: ukjent prisformat`);
      return;
    }
    // Prisen er totalpris for hele flerkjøpet, aldri per enhet.
    const bundleCount = bundle ? bundle.count : null;
    const sourcePrice = bundle
      ? bundle.price
      : Number(priceText) + Number(cents) / 100;
    if (!(sourcePrice > 0)) return;
    const description = clean(card.find("h3").first().next("p").text());
    const fullText = clean(
      card
        .find("*")
        .addBack()
        .contents()
        .filter((_, node) => node.type === "text")
        .map((_, node) => $(node).text())
        .get()
        .join(" "),
    );
    const weightUnit = fullText.match(/\bPR\s+(KG|HG)\b/i)?.[1]?.toLowerCase();
    const weighted = !!weightUnit;
    const price = sourcePrice * (weightUnit === "hg" ? 10 : 1);
    const min = description.match(
      /(?:^|[,\s])(\d+)\s*(?:brett|stk|st)?\s+for\b/i,
    );
    // Recognize pack limits as well as piece/tray limits. The Norwegian
    // "pk" badge is used on coffee offers. Conflicting or unknown explicit
    // limits must not be silently treated as unrestricted.
    // "Max" in the Pepsi Max product name is not a quantity limit.
    // Reject every unparsed explicit limit, even if another limit was parsed.
    const limitText = fullText.replace(/\bpepsi\s+max\b/gi, "Pepsi");
    const markers = [...limitText.matchAll(/\b(?:maks|max)\.?\s+\d+/gi)];
    const limits = [...limitText.matchAll(/\b(?:maks|max)\.?\s+(\d+)\s*(?:stk|st|brett|pk|pakker?|paket|förpackningar?)\b/gi)];
    const counts = [...new Set(limits.map(m => Number(m[1])))];
    if (markers.length !== limits.length ||
        counts.length > 1 || counts.some(n => !Number.isSafeInteger(n) || n < 1)) {
      warnings.push(`Kort ${index + 1}: ukjent eller motstridende kjøpsgrense`);
      return;
    }
    const maxPackages = counts[0] ?? null;
    const membership = /appdeal|app-brukere|medlems|medlem|stammis/i.test(
      fullText,
    );
    const pack = parsePackage(description, weighted);
    const brandPart = description.split(",")[0];
    const brand =
      brandPart && !/\d|fryst|fersk/i.test(brandPart) ? brandPart : null;
    // Flerkjøp kan stå i prisfeltet («2 for 50») eller i beskrivelsen
    // («3 brett for»). Begge er samme prisgrunnlag: oppgitt pris gjelder hele
    // kjøpet, og enhetsprisen regnes ut av min_packages.
    const isBundle = Boolean(bundleCount || min);
    const minPackages = bundleCount || (min ? Number(min[1]) : 1);
    if (maxPackages !== null && maxPackages < minPackages) {
      warnings.push(`Kort ${index + 1}: kjøpsgrensen er mindre enn flerkjøpet`);
      return;
    }
    offers.push({
      name,
      brand,
      ...pack,
      variant_description: description,
      is_variant_group:
        !!pack.is_variant_group ||
        /\//.test(name) ||
        /\b(?:ulike|olika|varianter|(?:flere|flera)\s+(?:smaker|varianter))\b/i.test(description),
      source_id: `${source.id}:${name.toLowerCase()}:${description.toLowerCase()}`,
      price,
      price_basis: isBundle ? "bundle" : weighted ? "unit" : "package",
      price_type: isBundle ? "multiprice" : membership ? "member" : "offer",
      min_packages: minPackages,
      max_packages: maxPackages,
      membership_required: membership,
      deposit_extra: /\+\s*PANT/i.test(fullText),
      conditions:
        weightUnit === "hg"
          ? `Omregnet til kg fra butikkens ${sourcePrice.toFixed(2)} SEK/hg`
          : null,
      valid_until: validUntil,
      source_url: source.url,
      // Keep source facts and links. Images are not copied without an image licence.
    });
  });
  if (!offers.length)
    throw new Error(
      "Ingen gjenkjennelige tilbud. Kilden kan ha endret format.",
    );
  return { offers, warnings, valid_until: validUntil };
}