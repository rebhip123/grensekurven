import {
  RATE_GUIDED_LABEL,
  RATE_SOURCE_LABEL,
  comparePair,
  freshnessStatus,
  perPackagePrice,
  priceInfo,
  rateNote,
  rateStatus,
  rateGuard,
  reservePrice,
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

const AMOUNT_UNITS = { kg: "kg", g: "kg", l: "l", ml: "l", stk: "stk" };

// Beløpets enhet følger prisobservasjonens dokumenterte prisgrunnlag:
// price_basis «unit» betyr at beløpet er per kg/l, og en slik pris merkes aldri
// «per pakke» – heller ikke når vareflagget sold_by_weight mangler. Flerkjøp
// (price_basis «bundle») vises per pakke fordi perPackagePrice deler på
// min_packages, og vilkåret «Minst N pakker» står fortsatt på siden.
// Eldre rader uten dokumentert grunnlag bruker vareflagget, som før.
export function amountUnitSuffix(obs, product) {
  const basis = obs?.price_basis;
  if (basis === "unit") {
    const unit =
      AMOUNT_UNITS[String(obs?.unit_price_unit || "").toLowerCase()] ||
      AMOUNT_UNITS[String(product?.unit || "").toLowerCase()];
    return unit ? ` /${unit}` : " per enhet";
  }
  if (basis === "package" || basis === "bundle") return " per pakke";
  return product?.sold_by_weight ? " /kg" : " per pakke";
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

// Én felles prisvelger for hele appen: forsiden bruker nøyaktig samme grunnlag
// som søket, produktsiden og handlelisten (priceInfo → pickPrice). `country` kan
// utelates når listen allerede gjelder én vare.
export function sidePrices(obsList, productId, country, rate = null) {
  const own = (obsList || []).filter(
    (o) =>
      o.product_id === productId && !o.is_demo && perPackagePrice(o) != null,
  );
  const info = priceInfo(own, country, { rate });
  // Når ingen pris kan brukes som grunnlag, vises den aktive prisen likevel –
  // merket, og uten beregnet besparelse.
  const fallback = info.obs ? null : reservePrice(own, country);
  const primary = info.preview || fallback;
  const alternatives = [info.offerAlt, info.member, info.multi, info.guidedAlt]
    .filter((o) => o && o.id !== primary?.id)
    .filter((o, index, list) => list.findIndex((x) => x.id === o.id) === index)
    .slice(0, 3);
  return {
    info,
    base: info.obs,
    primary,
    alternatives,
    hasRegular: info.hasRegular,
    // Medlemspris eller uoppfylt minstekjøp: prisen vises med vilkårene sine,
    // men er aldri et sammenligningsgrunnlag.
    conditional: Boolean(
      !info.obs &&
        primary &&
        (primary.membership_required ||
          primary.price_type === "member" ||
          Number(primary.min_packages) > 1),
    ),
  };
}

function buildPrice(obs, product, rate) {
  const packagePrice = perPackagePrice(obs);
  // En pris i annen valuta enn sidens egen kan vises, men regnes aldri om:
  // den er ikke et beregningsgrunnlag.
  const expected = product.country === "SE" ? "SEK" : "NOK";
  const foreignCurrency = Boolean(obs.currency) && obs.currency !== expected;
  const nok = foreignCurrency
    ? null
    : obs.currency === "SEK"
      ? seToNok(packagePrice, rate)
      : packagePrice;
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
    // Valutaen hører til et annet land enn siden – vist, aldri beregnet.
    foreignCurrency,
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
    info: prices.info,
    base: prices.base ? buildPrice(prices.base, product, rate) : null,
    primary: prices.primary ? buildPrice(prices.primary, product, rate) : null,
    alternatives: prices.alternatives.map((obs) =>
      buildPrice(obs, product, rate),
    ),
    hasRegular: prices.hasRegular,
    conditional: prices.conditional,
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

// Hvorfor en reservepris ikke kan brukes som grunnlag. Samme forklaring på alle
// flater, og alltid uten et beløp.
function unusableNote(side, country) {
  const price = side.primary;
  if (!price) return `${country} pris mangler`;
  if (price.foreignCurrency)
    return `${country} pris står i ${price.currency} (forventet ${
      country === "svensk" ? "SEK" : "NOK"
    })`;
  if (price.freshness?.key === "missing")
    return `${country} pris er ${price.freshness.label.toLowerCase()}`;
  return `${country} pris kan ikke brukes som grunnlag (${price.label.toLowerCase()})`;
}

// Prisvakten. Gjenbruker de felles reglene for ferskhet og sammenlignbar
// mengde (comparePair), og faller aldri tilbake til å sammenligne ulike
// pakkepriser: uten dokumentert mengde i samme måleenhet vises ingen kr-beløp
// og ingen prosent.
// Bare prisvelgerens grunnlag (`base`) kan regnes med. `primary` er prisen som
// vises, og kan være en reservepris – den gir aldri en besparelse.
export function priceGuard(noSide, seSide, rate = null) {
  // Valutavakten: kursen følger med fra prisene, og en kurs som ikke kan
  // brukes gir ingen beregnet forskjell – bare de originale prisene.
  const no = noSide.base;
  const se = seSide.base;
  const info = [];
  if (no && !noSide.hasRegular)
    info.push(`Ordinær norsk pris mangler – viser ${no.label.toLowerCase()}`);
  if (se && !seSide.hasRegular)
    info.push(`Ordinær svensk pris mangler – viser ${se.label.toLowerCase()}`);

  if (!noSide.primary || !seSide.primary) {
    const missing = [
      !noSide.primary && "norsk",
      !seSide.primary && "svensk",
    ].filter(Boolean);
    return {
      status: "missing",
      saving: null,
      blocking: [`${missing.join(" og ")} pris mangler`],
      info,
    };
  }
  // Uten et standardgrunnlag (ordinær pris, gyldig tilbud eller oppfylt
  // flerkjøp) på begge sider finnes ingen sammenlignbar pris. Medlemskap og
  // uoppfylt minstekjøp gir vilkårsmerking – aldri et beløp.
  const withoutBase = [
    [noSide, "norsk"],
    [seSide, "svensk"],
  ].filter(([side]) => !side.base);
  if (withoutBase.length) {
    const conditionalSides = withoutBase.filter(([side]) => side.conditional);
    if (conditionalSides.length)
      return {
        status: "conditional",
        saving: null,
        blocking: conditionalSides.flatMap(([side, country]) =>
          side.primary.conditions.map(
            (note) => `${note.toLowerCase()} (${country} side)`,
          ),
        ),
        info,
      };
    // Ingen side kan ha et grunnlag prisvelgeren har avvist: reserveprisen
    // vises med forklaringen sin, men gir aldri en beregnet forskjell.
    return blocked(
      withoutBase
        .map(([side, country]) => unusableNote(side, country))
        .join(" · "),
      info,
    );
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

  // Kursen som faktisk ble brukt til omregningen følger med inn i
  // sammenligningen, slik at det svakeste grunnlaget styrer statusen.
  const guard = rateGuard(rate ?? noSide.info?.rate ?? seSide.info?.rate ?? null);
  const result = comparePair(
    { obs: no.obs, nok: no.nok, parts: [{ obs: no.obs, packages: 1 }] },
    { obs: se.obs, nok: se.nok, parts: [{ obs: se.obs, packages: 1 }] },
    {
      rate: guard,
      noSize: { qty: noSide.product.quantity, unit: noSide.product.unit },
      seSize: { qty: seSide.product.quantity, unit: seSide.product.unit },
      noUncertain: Boolean(noSide.product.package_uncertain),
      seUncertain: Boolean(seSide.product.package_uncertain),
    },
  );

  if (result.status === "missing" || result.status === "incompatible") {
    const causes = result.cause || [];
    const reasons = [];
    if (causes.includes("price")) {
      const unconfirmed = [
        [noSide, "norsk"],
        [seSide, "svensk"],
      ]
        .filter(([side]) => side.primary.freshness.key === "missing")
        .map(
          ([side, country]) =>
            `${country} pris er ${side.primary.freshness.label.toLowerCase()}`,
        );
      reasons.push(
        unconfirmed.length ? unconfirmed.join(" og ") : "prisene er ikke bekreftet",
      );
    }
    if (causes.includes("rate"))
      reasons.push(
        `valutakursen kan ikke brukes – ${result.rate.description.toLowerCase()}`,
      );
    return blocked(
      reasons.length ? reasons.join(" · ") : "prisene kan ikke sammenlignes",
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

  // Veiledende priser eller veiledende kurs (8–30 dager) vises med tall, men
  // er aldri bekreftet. Merkingen sier om det er prisen, kursen eller begge.
  if (result.status === "guided") {
    const causes = result.cause || [];
    const blocking = [];
    if (causes.includes("price"))
      blocking.push(`veiledende pris – ${result.freshness.description}`);
    if (causes.includes("rate"))
      blocking.push(
        `${RATE_GUIDED_LABEL} (${RATE_SOURCE_LABEL} ${result.rate.date})`,
      );
    return {
      status: "guided",
      saving,
      blocking,
      info,
      rate: result.rate,
    };
  }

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

  const noSide = buildSide(
    noP,
    sidePrices(obsList, noP.id, noP.country || "NO", rate),
    rate,
  );
  const seSide = buildSide(
    seP,
    sidePrices(obsList, seP.id, seP.country || "SE", rate),
    rate,
  );
  const assessment = pairAssessment(match.id || cfg.match_id);
  const relation = resolveRelation(assessment, noP, seP);
  const price = priceGuard(noSide, seSide, rate);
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
    rate: rateStatus(rate),
    rateNote: rateNote(rate),
    ready: suitable && price.status === "confirmed",
  };
}