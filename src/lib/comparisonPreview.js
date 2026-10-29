import {
  comparePair,
  freshnessStatus,
  isActivePrice,
  isUsablePrice,
  perPackagePrice,
  seToNok,
  sideUnitPrice,
} from "./pricing.js";
import { RELATION_LABELS, pairAssessment } from "./pairAssessments.js";

// Fem utvalgte par som forhåndsvises i pristestvisningen. Parene er fortsatt
// pending og vises aldri i offentlig sammenligning eller bekreftede summer.
export const PREVIEW_PAIRS = [
  { match_id: "6ae3420838179ffc3980ba73", title: "Kjøttdeig 14 %" },
  { match_id: "6ae3420838179ffc3980ba77", title: "Bacon, skivet" },
  { match_id: "6ae3420838179ffc3980ba7b", title: "Brie" },
  {
    match_id: "6ae3416e0b261eff03ba6f7a",
    title: "Pastasaus Classico",
    no_variant: "Pastasaus",
  },
  {
    match_id: "6ae3416e0b261eff03ba6f79",
    title: "Pastasaus Bolognese",
    no_variant: "Bolognese",
  },
];

export function formatAmount(value, currency = "NOK") {
  if (value == null || !Number.isFinite(Number(value))) return "–";
  const number = Number(value).toLocaleString("nb-NO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "NOK" ? `${number} kr` : `${number} ${currency}`;
}

export function untilLabel(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return "";
  return `til ${new Date(value).toLocaleDateString("nb-NO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })}`;
}

export function controlLabel(iso) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return "ikke oppgitt";
  return new Date(iso).toLocaleString("nb-NO", {
    timeZone: "Europe/Oslo",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const PRICE_LABELS = {
  regular: "Vanlig pris",
  offer: "Tilbudspris",
  member: "Medlemspris",
  multiprice: "Flerkjøp",
};

export function priceLabel(obs) {
  const base = PRICE_LABELS[obs?.price_type] || "Pris";
  return obs?.price_type === "multiprice" && Number(obs?.min_packages) > 1
    ? `${base}, ${Number(obs.min_packages)} stk`
    : base;
}

// Vilkårene som hører til prisen. Medlemskap og minstekjøp vurderes i tillegg
// til price_type, slik at en «vanlig» pris med minstekjøp også fanges opp.
export function conditionNotes(obs) {
  const notes = [];
  if (obs?.membership_required || obs?.price_type === "member")
    notes.push("Medlemskap kreves");
  if (Number(obs?.min_packages) > 1)
    notes.push(`Minst ${Number(obs.min_packages)} pakker`);
  if (Number(obs?.max_packages) > 1)
    notes.push(`Maks ${Number(obs.max_packages)} kjøp`);
  return notes;
}

export function isConditionalPrice(obs) {
  return (
    Boolean(obs?.membership_required) ||
    obs?.price_type === "member" ||
    Number(obs?.min_packages) > 1
  );
}

const cheapest = (list) =>
  [...list].sort((a, b) => perPackagePrice(a) - perPackagePrice(b))[0] || null;

// Aktive priser uten eksempeldata. Den felles ferskhetsregelen avgjør hvilke
// priser som kan brukes: pris uten dokumentert kontrolltidspunkt, eller eldre
// enn 30 dager, er ikke brukbar. Finnes ingen brukbar pris, vises den aktive
// prisen likevel – merket som ikke bekreftet, og uten beregnet besparelse.
export function sidePrices(obsList, productId) {
  const candidates = (obsList || []).filter(
    (o) =>
      o.product_id === productId &&
      !o.is_demo &&
      isActivePrice(o) &&
      perPackagePrice(o) != null,
  );
  const usable = candidates.filter((o) => isUsablePrice(o));
  const pool = usable.length ? usable : candidates;
  const regular = pool.filter((o) => o.price_type === "regular");
  const offers = pool.filter((o) => o.price_type === "offer");
  // Vanlig pris er standard, deretter tilbud. Finnes bare medlems- eller
  // flerkjøpspris, vises den – med vilkårene sine.
  const primary = cheapest(
    regular.length ? regular : offers.length ? offers : pool,
  );
  const alternatives = pool
    .filter((o) => o !== primary)
    .sort((a, b) => perPackagePrice(a) - perPackagePrice(b))
    .slice(0, 3);
  return { primary, alternatives, hasRegular: regular.length > 0 };
}

function buildPrice(obs, product, rate) {
  const packagePrice = perPackagePrice(obs);
  const nok =
    obs.currency === "SEK" ? seToNok(packagePrice, rate?.rate) : packagePrice;
  // Enhetspris per kg/l/stk i NOK – samme regel som resten av appen.
  const unitPrice = sideUnitPrice(
    nok,
    obs,
    { qty: product.quantity, unit: product.unit },
    Boolean(product.package_uncertain),
  );
  return {
    obs,
    label: priceLabel(obs),
    packagePrice,
    currency: obs.currency,
    nok,
    unitValue: unitPrice?.value ?? null,
    unit: unitPrice?.unit ?? null,
    conditions: conditionNotes(obs),
    conditional: isConditionalPrice(obs),
    freshness: freshnessStatus(obs),
    confirmed: obs.confirmed_at || null,
    validUntil: obs.valid_until || null,
    store: obs.store_name,
    sourceLabel: obs.source,
    channel: obs.channel || null,
    locationVerified: obs.location_verified === true,
  };
}

function buildSide(product, prices, rate) {
  return {
    product,
    primary: prices.primary ? buildPrice(prices.primary, product, rate) : null,
    alternatives: prices.alternatives.map((obs) =>
      buildPrice(obs, product, rate),
    ),
    hasRegular: prices.hasRegular,
  };
}

export function deriveRelation(noP, seP) {
  const sameGtin = Boolean(
    noP.barcode && seP.barcode && String(noP.barcode) === String(seP.barcode),
  );
  const sameBrand =
    (noP.brand || "").toLowerCase() === (seP.brand || "").toLowerCase();
  const samePackage = Boolean(
    noP.package_label &&
      seP.package_label &&
      noP.package_label.replace(/\s/g, "") ===
        seP.package_label.replace(/\s/g, ""),
  );
  return {
    kind: sameGtin && sameBrand && samePackage ? "identical" : "similar",
    sameGtin,
    sameBrand,
    samePackage,
  };
}

// Den strukturerte vurderingen for de fem parene brukes når den finnes.
// GTIN, merke og pakning brukes bare som kontroll og som fallback.
export function resolveRelation(assessment, noP, seP) {
  const derived = deriveRelation(noP, seP);
  const stored =
    assessment && (assessment.kind === "identical" || assessment.kind === "similar")
      ? assessment.kind
      : null;
  const kind = stored || derived.kind;
  return {
    kind,
    label: RELATION_LABELS[kind],
    source: stored ? "assessment" : "derived",
    mismatch: Boolean(stored) && stored !== derived.kind,
    derived,
  };
}

// Merke står på hver side i visningen, så den linjen gjentas ikke i korte
// vurderingstekster.
export function withoutBrandDifference(lines) {
  return (lines || []).filter((line) => !line.startsWith("Ulikt merke:"));
}

export function differences(noP, seP) {
  const out = [];
  if ((noP.brand || "").toLowerCase() !== (seP.brand || "").toLowerCase())
    out.push(`Ulikt merke: ${noP.brand || "ukjent"} mot ${seP.brand || "ukjent"}`);
  const noFat = (noP.name || "").match(/(\d+)\s*%/);
  const seFat = (seP.name || "").match(/(\d+)\s*%/);
  if (noFat && seFat && noFat[1] !== seFat[1])
    out.push(`Fettinnhold ${noFat[1]} % mot ${seFat[1]} %`);
  if ((noP.package_label || "") !== (seP.package_label || ""))
    out.push(
      `Pakning ${noP.package_label || "ukjent"} mot ${seP.package_label || "ukjent"}`,
    );
  return out;
}

export const PRICE_STATUS_LABELS = {
  confirmed: "Bekreftet besparelse",
  guided: "Veiledende – ikke bekreftet",
  conditional: "Vilkår – ikke bekreftet",
  blocked: "Ingen beregnet besparelse",
  missing: "Prisgrunnlag mangler",
};

const blocked = (reason, info) => ({
  status: "blocked",
  saving: null,
  blocking: [reason],
  info,
});

// Prisvakten. Gjenbruker de felles reglene for ferskhet og sammenlignbar
// mengde (comparePair), og faller aldri tilbake til å sammenligne ulike
// pakkepriser: uten dokumentert mengde i samme måleenhet vises ingen kr-beløp
// og ingen prosent.
export function priceGuard(noSide, seSide) {
  const no = noSide.primary;
  const se = seSide.primary;
  const info = [];
  if (no && !noSide.hasRegular)
    info.push(`Ordinær norsk pris mangler – viser ${no.label.toLowerCase()}`);
  if (se && !seSide.hasRegular)
    info.push(`Ordinær svensk pris mangler – viser ${se.label.toLowerCase()}`);

  if (!no || !se) {
    const missing = [!no && "norsk", !se && "svensk"].filter(Boolean);
    return {
      status: "missing",
      saving: null,
      blocking: [`${missing.join(" og ")} pris mangler`],
      info,
    };
  }
  if (noSide.product.package_uncertain || seSide.product.package_uncertain)
    return blocked("pakningsstørrelsen er ikke entydig dokumentert", info);
  if (no.unitValue == null || se.unitValue == null)
    return blocked("dokumentert mengde mangler", info);
  if (no.unit !== se.unit)
    return blocked(
      `måleenhetene er ikke sammenlignbare (${no.unit} mot ${se.unit})`,
      info,
    );
  if (no.nok == null || se.nok == null)
    return blocked("valutakurs mangler", info);

  const result = comparePair(
    { obs: no.obs, nok: no.nok, parts: [{ obs: no.obs, packages: 1 }] },
    { obs: se.obs, nok: se.nok, parts: [{ obs: se.obs, packages: 1 }] },
    {
      noSize: { qty: noSide.product.quantity, unit: noSide.product.unit },
      seSize: { qty: seSide.product.quantity, unit: seSide.product.unit },
      noUncertain: Boolean(noSide.product.package_uncertain),
      seUncertain: Boolean(seSide.product.package_uncertain),
    },
  );

  if (result.status === "missing" || result.status === "incompatible") {
    const unconfirmed = [
      [noSide, "norsk"],
      [seSide, "svensk"],
    ]
      .filter(([side]) => side.primary.freshness.key === "missing")
      .map(
        ([side, country]) =>
          `${country} pris er ${side.primary.freshness.label.toLowerCase()}`,
      );
    return blocked(
      unconfirmed.length
        ? unconfirmed.join(" og ")
        : "prisene kan ikke sammenlignes",
      info,
    );
  }

  const saving = {
    kr: result.savingKr,
    pct: result.savingPct,
    unit: result.unit,
    noUnitNok: result.noUnitNok,
    seUnitNok: result.seUnitNok,
    sameUnitPrice: result.sameUnitPrice,
    basisLabel: result.basisLabel,
    cheaper:
      result.savingKr > 0 ? "Sverige" : result.savingKr < 0 ? "Norge" : null,
  };

  // Veiledende priser (8–30 dager) vises med tall, men er aldri bekreftet.
  if (result.status === "guided")
    return {
      status: "guided",
      saving,
      blocking: [`veiledende pris – ${result.freshness.description}`],
      info,
    };

  // Medlemskap og minstekjøp gjør prisen betinget, uansett price_type.
  const conditionalSides = [
    [noSide, "norsk"],
    [seSide, "svensk"],
  ].filter(([side]) => side.primary.conditional);
  if (conditionalSides.length)
    return {
      status: "conditional",
      saving,
      blocking: conditionalSides.flatMap(([side, country]) =>
        side.primary.conditions.map(
          (note) => `${note.toLowerCase()} (${country} side)`,
        ),
      ),
      info,
    };

  return { status: "confirmed", saving, blocking: [], info };
}

export function buildCard(cfg, match, productById, obsList, rate) {
  const noP = productById[match.no_product_id];
  const seP = productById[match.se_product_id];
  if (!noP || !seP) return null;

  const noSide = buildSide(noP, sidePrices(obsList, noP.id), rate);
  const seSide = buildSide(seP, sidePrices(obsList, seP.id), rate);
  const assessment = pairAssessment(match.id || cfg.match_id);
  const relation = resolveRelation(assessment, noP, seP);
  const price = priceGuard(noSide, seSide);
  const suitable = assessment ? assessment.suitable !== false : true;

  return {
    match_id: cfg.match_id,
    title: cfg.title,
    variant: cfg.no_variant || null,
    match,
    noSide,
    seSide,
    pair: {
      ...relation,
      suitable,
      note: assessment?.note || "Vurder forskjellene under.",
      differences: differences(noP, seP),
    },
    price: { ...price, label: PRICE_STATUS_LABELS[price.status] },
    ready: suitable && price.status === "confirmed",
  };
}