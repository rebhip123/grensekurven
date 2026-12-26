import {
  campaignStatus,
  perPackagePrice,
  bundlePrice,
  obsAgeDays,
  isActivePrice,
  freshnessStatus,
  comparisonFreshness,
  combinedFreshness,
  isUsablePrice,
  controlTime,
  FRESH_MAX_DAYS,
  GUIDED_MAX_DAYS,
  RATE_VALID_MAX_DAYS,
  RATE_GUIDED_MAX_DAYS,
  RATE_GUIDED_LABEL,
  RATE_SOURCE_LABEL,
  CAUSE_LABELS,
  osloDate,
  stockholmDate,
  rateCalendarDate,
  calendarAgeDays,
  rateStatus,
  rateGuard,
  convertSekToNok,
  weakBasis,
  rateNote,
  causeKey,
  fuelPriceFreshness,
  isUserReportedFuel,
  FUEL_USER_REPORT_SOURCE,
  FUEL_USER_REPORT_MAX_HOURS,
} from "../../base44/shared/pricePolicy.js";
export {
  perPackagePrice,
  bundlePrice,
  campaignStatus,
  obsAgeDays,
  isActivePrice,
  isUsablePrice,
  freshnessStatus,
  comparisonFreshness,
  combinedFreshness,
  controlTime,
  FRESH_MAX_DAYS,
  GUIDED_MAX_DAYS,
  RATE_VALID_MAX_DAYS,
  RATE_GUIDED_MAX_DAYS,
  RATE_GUIDED_LABEL,
  RATE_SOURCE_LABEL,
  CAUSE_LABELS,
  osloDate,
  stockholmDate,
  rateCalendarDate,
  calendarAgeDays,
  rateStatus,
  rateGuard,
  convertSekToNok,
  weakBasis,
  rateNote,
  causeKey,
  fuelPriceFreshness,
  isUserReportedFuel,
  FUEL_USER_REPORT_SOURCE,
  FUEL_USER_REPORT_MAX_HOURS,
};

export const UNIT_FACTOR = {
  kg: 1,
  g: 0.001,
  l: 1,
  liter: 1,
  cl: 0.01,
  ml: 0.001,
  stk: 1,
  st: 1,
};
export const PRICE_TYPE_LABELS = {
  regular: "Vanlig pris",
  offer: "Kampanjepris",
  member: "App-/medlemspris",
  multiprice: "Flerkjøp",
  deposit: "Pant",
};
export const KILDE_LABELS = {
  kassalapp: "Kassalapp",
  primat: "Prisdata från primat.nu",
  meny: "MENY nettbutikk",
  oda: "Oda nettbutikk",
  store_offers: "Butikkens tilbudsside",
  mathem: "Mathem nettbutikk",
  manual: "Manuell registrering",
};
export const FIXED_SOURCES = {
  NO: { chain: "meny", name: "MENY" },
  SE: { chain: "willys", name: "Willys" },
};

export function formatKr(value, decimals = 2) {
  if (value == null || !Number.isFinite(Number(value))) return "–";
  return (
    Number(value).toLocaleString("nb-NO", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + " kr"
  );
}
// SEK → NOK går alltid gjennom valutavakten. Et løst tall uten kursdato gir
// ingen omregning, og en kurs eldre enn 30 dager gir ingen NOK-verdi.
export function seToNok(sek, rate) {
  return convertSekToNok(sek, rateGuard(rate));
}
export function unitFamily(unit) {
  const u = (unit || "").toLowerCase();
  if (["kg", "g"].includes(u)) return "kg";
  if (["l", "liter", "cl", "ml"].includes(u)) return "l";
  if (["stk", "st"].includes(u)) return "stk";
  return null;
}
export function toBaseUnit(qty, unit) {
  const family = unitFamily(unit);
  if (
    !family ||
    qty == null ||
    !Number.isFinite(Number(qty)) ||
    Number(qty) <= 0
  )
    return null;
  return { qty: Number(qty) * UNIT_FACTOR[unit.toLowerCase()], unit: family };
}
export const priceStatus = freshnessStatus;
export function isStale(obs) {
  return freshnessStatus(obs).key !== "fresh";
}
export function unitPriceText(obs) {
  if (obs?.unit_price == null || !Number.isFinite(Number(obs.unit_price)))
    return null;
  return `${Number(obs.unit_price).toLocaleString("nb-NO", { maximumFractionDigits: 2 })} ${obs.currency || "kr"}/${obs.unit_price_unit || "stk"}`;
}
export function fmtDate(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return "–";
  return new Date(value).toLocaleDateString("nb-NO", {
    timeZone: "Europe/Stockholm",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export function packageText(product) {
  return (
    product?.package_label ||
    (product?.quantity != null && product?.unit
      ? `${product.quantity} ${product.unit}`
      : null)
  );
}
// Menneskevennlig mengde i basisenhet (kg/l/stk), f.eks. 0,5 kg -> «500 g».
export function formatAmount(amount) {
  const qty = Number(amount?.qty);
  if (!Number.isFinite(qty)) return "–";
  const unit = amount?.unit;
  const number = (value) =>
    value.toLocaleString("nb-NO", { maximumFractionDigits: 3 });
  if (unit === "kg")
    return qty < 1 ? `${Math.round(qty * 1000)} g` : `${number(qty)} kg`;
  if (unit === "l")
    return qty < 1 ? `${Math.round(qty * 1000)} ml` : `${number(qty)} l`;
  return `${number(qty)} stk`;
}
export function offerConditions(obs) {
  if (!obs) return [];
  return [
    obs.membership_required || obs.price_type === "member"
      ? "Krever butikkens app/medlemskap"
      : null,
    Number(obs.min_packages) > 1
      ? `Kjøp ${obs.min_packages} pakker for ${formatKr(bundlePrice(obs))} ${obs.currency || ""}`
      : null,
    obs.max_packages ? `Maks ${obs.max_packages} pakker per husholdning` : null,
    obs.deposit_extra ? "Pant kommer i tillegg" : null,
    obs.conditions || null,
  ].filter(Boolean);
}
// Strict check for conditions that restrict an offer to a single bundle/deal or contradict repeat usage.
const SINGLE_OFFER_LIMIT_RE =
  /\b(?:max|maks|h[oö]gst|kun|endast|bara|enbart)\s*(?:1|ett|[eé]n)\b|\b(?:1|ett|[eé]n)\s+(?:erbjudande|tilbud|k[oö]p|kj[oø]p|g[aå]ng|gang|sett|set|deal|offer)\b|\bper\s+(?:kund|hush[aå]ll|husholdning|medlem|person)\b/i;

const EXPLICIT_MULTI_BUNDLE_RE =
  /\b(?:flere\s+(?:tilbud|sett)|flera\s+(?:erbjudanden|k[oö]p|set)|gjelder\s+per\s+\d+|g[aä]ller\s+per\s+\d+|ingen\s+(?:begrensning|begr[aä]nsning)\s+p[aå]\s+antall?\s+(?:tilbud|erbjudanden))\b/i;

export function allowsMultipleBundles(obs) {
  if (!obs) return false;
  const conditions = String(obs.conditions || "").trim();
  const hasSingleLimit = SINGLE_OFFER_LIMIT_RE.test(conditions);
  const explicitText = EXPLICIT_MULTI_BUNDLE_RE.test(conditions);
  // Contradictory or single-offer conditions always win conservatively (1 bundle max).
  if (hasSingleLimit) return false;
  const explicitAllowed = obs.allow_multiple_bundles === true || explicitText;
  if (!explicitAllowed) return false;
  if (obs.max_packages != null) {
    const group = Math.max(1, Number(obs.min_packages) || 1);
    const maxPk = Number(obs.max_packages);
    if (!Number.isInteger(maxPk) || maxPk < group * 2) return false;
  }
  return true;
}

// Complete groups only; leftovers require a valid regular single price in the SAME verified store.
// Hvert prisledd returneres slik at ferskheten kan vurderes for hele totalen.
export function packageCostParts(obs, packages = 1, singlePrice = null) {
  const quantity = Number(packages),
    unit = perPackagePrice(obs);
  if (!obs || unit == null || !Number.isFinite(quantity) || quantity <= 0)
    return null;
  if (!Number.isInteger(quantity) && obs.price_basis !== "unit") return null;
  if (obs.membership_required || obs.price_type === "member") return null;
  if (obs.max_packages && quantity > obs.max_packages) return null;
  const group = Math.max(1, Number(obs.min_packages) || 1);
  if (!Number.isInteger(group)) return null;
  if (group === 1)
    return { total: unit * quantity, parts: [{ obs, packages: quantity }] };
  if (quantity < group) return null;
  // Require explicit documentation that multiple bundles are allowed and no single-offer/contradictory condition.
  const canRepeat = allowsMultipleBundles(obs);
  const maxSets = canRepeat ? Math.floor(quantity / group) : 1;
  const whole = maxSets * group;
  const remainder = quantity - whole;
  if (remainder) {
    const sameStore = singlePrice && singlePrice.store_id === obs.store_id;
    const validType = !singlePrice?.price_type || singlePrice.price_type === "regular";
    const verifiedMatch =
      obs.channel === "store" && obs.location_verified === true
        ? singlePrice?.channel === "store" && singlePrice?.location_verified === true
        : true;
    const withinMax = !(singlePrice?.max_packages && remainder > singlePrice.max_packages);
    if (
      !sameStore ||
      !validType ||
      !verifiedMatch ||
      singlePrice.membership_required ||
      singlePrice.price_type === "member" ||
      !withinMax
    ) {
      return null;
    }
  }
  const parts = [{ obs, packages: whole }];
  if (remainder) parts.push({ obs: singlePrice, packages: remainder });
  return {
    total:
      whole * unit + (remainder ? remainder * perPackagePrice(singlePrice) : 0),
    parts,
  };
}
export function packageCost(obs, packages = 1, singlePrice = null) {
  return packageCostParts(obs, packages, singlePrice)?.total ?? null;
}
export function pickPrice(observations, country, { packages = 1 } = {}) {
  const candidates = (observations || []).filter(
    (o) =>
      (!country || o.store_country === country) &&
      (!country ||
        !o.currency ||
        o.currency === (country === "SE" ? "SEK" : "NOK")) &&
      o.price_type !== "deposit" &&
      perPackagePrice(o) != null &&
      freshnessStatus(o).key !== "missing",
  );
  if (!candidates.length) return null;
  const unconditional = candidates.filter(
    (o) =>
      !o.membership_required &&
      o.price_type !== "member" &&
      !(Number(o.min_packages) > 1),
  );
  const cheapest = (values) =>
    values.slice().sort((a, b) => perPackagePrice(a) - perPackagePrice(b))[0] ||
    null;
  // Resten av et flerkjøp prises med en stykkpris fra SAMME butikk. En fersk
  // stykkpris foretrekkes alltid foran en eldre, slik at et ferskt tilbud ikke
  // blandes med en gammel pris uten at det synes i statusen.
  const singleFor = (observation) => {
    const sameStore = unconditional.filter(
      (o) =>
        o.store_id === observation.store_id &&
        (!o.price_type || o.price_type === "regular") &&
        (observation.channel === "store" && observation.location_verified === true
          ? o.channel === "store" && o.location_verified === true
          : true),
    );
    const freshSingles = sameStore.filter(
      (o) => freshnessStatus(o).key === "fresh",
    );
    return cheapest(freshSingles.length ? freshSingles : sameStore);
  };
  const best = (pool) => {
    const options = [];
    for (const observation of pool) {
      const cost = packageCostParts(
        observation,
        packages,
        singleFor(observation),
      );
      if (!cost) continue;
      options.push({
        observation,
        total: cost.total,
        parts: cost.parts,
        freshness: combinedFreshness(cost.parts.map((part) => part.obs)),
      });
    }
    if (!options.length)
      return {
        selected: null,
        total: null,
        parts: [],
        freshness: combinedFreshness([]),
      };
    const cheapestOf = (list) =>
      list.slice().sort((a, b) => a.total - b.total)[0];
    // Bekreftede (alle ledd ferske) valg går foran blandede, selv om et
    // blandet valg skulle være billigere.
    const confirmed = options.filter((o) => o.freshness.key === "fresh");
    const winner = cheapestOf(confirmed.length ? confirmed : options);
    return {
      selected: winner.observation,
      total: winner.total,
      parts: winner.parts,
      freshness: winner.freshness,
    };
  };
  const isMember = (o) =>
    Boolean(o.membership_required) || o.price_type === "member";
  const isBundled = (o) => Number(o.min_packages) > 1;
  const isPlainRegular = (o) =>
    (!o.price_type || o.price_type === "regular") &&
    !isMember(o) &&
    !isBundled(o);
  const isPlainOffer = (o) =>
    o.price_type === "offer" && !isMember(o) && !isBundled(o);
  // Rekkefølgen er hele regelen, og den er lik for alle flater.
  const BASIS_TIERS = [
    ["regular", isPlainRegular],
    ["offer", isPlainOffer],
    ["conditional", (o) => !isMember(o)],
  ];
  const bestBase = (pool) => {
    for (const [basis, keep] of BASIS_TIERS) {
      const result = best(pool.filter(keep));
      if (result.selected) return { ...result, basis };
    }
    return null;
  };
  // Ferske priser (0–7 dager) går alltid foran veiledende (8–30 dager). Innenfor
  // hver gruppe velges grunnlaget i én fast rekkefølge: ordinær pris uten
  // medlemskap og minstekjøp, deretter et gyldig tilbud, deretter et flerkjøp
  // der antallet faktisk oppfyller vilkåret. En medlemspris er aldri grunnlag.
  const fresh = candidates.filter((o) => freshnessStatus(o).key === "fresh");
  const guidedPool = candidates.filter(
    (o) => freshnessStatus(o).key !== "fresh",
  );
  const freshPick = bestBase(fresh);
  const primary = freshPick ||
    bestBase(guidedPool) || {
      selected: null,
      total: null,
      parts: [],
      freshness: combinedFreshness([]),
      basis: null,
    };
  const base = primary.selected;
  // Et billigere, ferskt tilbud vises som et tydelig alternativ når den ordinære
  // prisen er grunnlaget. Det inngår aldri i selve beregningen.
  const offerAlt =
    base && primary.basis === "regular"
      ? best(
          (freshPick ? fresh : guidedPool).filter(
            (o) => o !== base && isPlainOffer(o),
          ),
        ).selected
      : null;
  return {
    base,
    basis: primary.basis,
    offerAlt,
    member: cheapest(
      candidates.filter(
        (o) => o.membership_required || o.price_type === "member",
      ),
    ),
    multi: base?.min_packages > 1 ? base : null,
    // Vis ferske, billigere flerkjøp som alternativer til ordinærprisen.
    // Dette endrer ikke valgt grunnlag, total eller handlelistens beregning.
    multiAlt: base && primary.basis === "regular" && freshPick && !base.is_demo
      ? cheapest(fresh.filter((o) =>
          !o.is_demo && !isMember(o) && isBundled(o) &&
          o.price_basis === "bundle" && base.price_basis !== "unit" &&
          o.currency === base.currency &&
          Number.isInteger(Number(o.min_packages)) &&
          (!o.max_packages || Number(o.max_packages) >= Number(o.min_packages)) &&
          perPackagePrice(o) < perPackagePrice(base) - 0.004
        ))
      : null,
    preview: cheapest(candidates),
    guidedAlt: freshPick ? bestBase(guidedPool)?.selected || null : null,
    hasRegular: candidates.some(isPlainRegular),
    total: primary.total,
    parts: primary.parts,
    freshness: primary.freshness,
    otherStore: false,
  };
}
export function priceInfo(
  observations,
  country,
  { packages = 1, rate = null } = {},
) {
  const picks = pickPrice(observations, country, { packages });
  const chosen = picks?.base || null;
  // Alle leddene som faktisk inngår i beløpet (flerkjøp + eventuell rest)
  // følger med videre, slik at ferskheten gjelder hele totalen.
  const parts = picks?.parts?.length
    ? picks.parts
    : chosen
      ? [{ obs: chosen, packages }]
      : [];
  const freshness = picks?.freshness || combinedFreshness(parts.map((p) => p.obs));
  const average = chosen ? picks.total / packages : null;
  // Valutavakten følger med prisen videre, slik at sammenligningen bruker
  // nøyaktig samme kursvurdering som omregningen gjorde.
  const guard = rateGuard(rate);
  return {
    obs: chosen,
    preview: chosen || picks?.preview || null,
    nok: country === "SE" ? convertSekToNok(average, guard) : average,
    rate: guard,
    parts,
    member: picks?.member || null,
    multi: picks?.multi || null,
    multiAlt: picks?.multiAlt || null,
    basis: picks?.basis || null,
    offerAlt: picks?.offerAlt || null,
    hasRegular: !!picks?.hasRegular,
    guidedAlt: picks?.guidedAlt || null,
    demo: parts.some((part) => !!part.obs?.is_demo),
    stale: !!chosen && freshness.key !== "fresh",
    fresh: freshness.key === "fresh",
    freshness,
    otherStore: false,
  };
}
// Reservepris: en aktiv pris som prisvelgeren ikke kunne bruke som grunnlag
// (feil valuta, utgått dato, medlemskap eller uoppfylt minstekjøp). Den vises
// med sin egen valuta og merking, men gir aldri en beregning.
export function reservePrice(observations, country) {
  const own = (observations || []).filter(
    (o) => !o.is_demo && perPackagePrice(o) != null && isActivePrice(o),
  );
  const cheapest = (list) =>
    list.slice().sort((a, b) => perPackagePrice(a) - perPackagePrice(b))[0] ||
    null;
  const expected = country === "SE" ? "SEK" : "NOK";
  // En pris i sidens egen valuta foretrekkes; ellers vises den vi har.
  return (
    cheapest(own.filter((o) => !o.currency || o.currency === expected)) ||
    cheapest(own)
  );
}

// Et billigere, ferskt tilbud vises som et tydelig alternativ når den ordinære
// prisen er grunnlaget. Tilbudet inngår ikke i beregningen, og vilkårene følger
// med. Beløpet står i prisens egen valuta, som ellers i appen.
function plainOfferAlternative(info) {
  const alt = info?.offerAlt;
  const base = info?.obs;
  if (!alt || !base || alt.id === base.id) return null;
  const price = perPackagePrice(alt);
  const regular = perPackagePrice(base);
  if (price == null || regular == null) return null;
  const saving = regular - price;
  if (!(saving > 0.004)) return null;
  const currency = alt.currency || "NOK";
  const amount = (value) =>
    value.toLocaleString("nb-NO", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  // Butikken og vilkårene hører med, ellers kan tilbudet ikke etterprøves.
  const parts = [
    `Tilbud ${amount(price)} ${currency}${alt.store_name ? ` hos ${alt.store_name}` : ""}`,
    `${amount(saving)} ${currency} under ordinærpris`,
    "ikke i beregningen",
  ];
  const conditions = offerConditions(alt);
  if (conditions.length) parts.push(conditions.join(" · "));
  return parts.join(" · ");
}

// Flerkjøpsprisen er en separat mulighet, aldri en ubetinget besparelse.
export function offerAlternative(info) {
  const plain = plainOfferAlternative(info);
  const alt = info?.multiAlt;
  if (!alt) return plain;
  const total = bundlePrice(alt);
  const each = perPackagePrice(alt);
  const count = Number(alt.min_packages);
  if (total == null || each == null || !Number.isInteger(count) || count < 2)
    return plain;
  const currency = alt.currency || "NOK";
  const amount = (value) => value.toLocaleString("nb-NO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const multi = [
    `Flerkjøp: ${count} pakker for ${amount(total)} ${currency}${alt.store_name ? ` hos ${alt.store_name}` : ""}`,
    `${amount(each)} ${currency}/pakke`,
    alt.max_packages ? `Maks ${alt.max_packages} pakker` : null,
    alt.valid_until ? `Til og med ${fmtDate(alt.valid_until)}` : null,
    alt.conditions || null,
    alt.deposit_extra ? "Pant kommer i tillegg" : null,
    "ikke i beregningen",
  ].filter(Boolean).join(" · ");
  return [plain, multi].filter(Boolean).join(" · ");
}

// Enhetspris (per kg, l eller stk) i NOK. `nok` er pakkeprisen i NOK – den
// svenske er allerede omregnet. En pris som allerede gjelder per kg/l deles
// ikke på pakningsstørrelsen en gang til, og et dokumentert totalinnhold
// (f.eks. 4 × 0,33 l) brukes som mengde.
export function sideUnitPrice(nok, obs, size, uncertain = false) {
  if (uncertain || !obs || perPackagePrice(obs) == null) return null;
  const value = Number(nok);
  if (!Number.isFinite(value) || value <= 0) return null;
  if (obs.price_basis === "unit") {
    const unit = unitFamily(obs.unit_price_unit) || unitFamily(size?.unit);
    return unit ? { value, unit } : null;
  }
  const base = toBaseUnit(size?.qty, size?.unit);
  if (!base) return null;
  return { value: value / base.qty, unit: base.unit };
}

// Norsk og svensk enhetspris side ved side – begge i NOK.
export function pairUnitPrices(
  noInfo,
  seInfo,
  {
    noSize = null,
    seSize = null,
    noUncertain = false,
    seUncertain = false,
  } = {},
) {
  const no = sideUnitPrice(noInfo?.nok, noInfo?.obs, noSize, noUncertain);
  const se = sideUnitPrice(seInfo?.nok, seInfo?.obs, seSize, seUncertain);
  return {
    unit: no && se && no.unit === se.unit ? no.unit : null,
    no: no?.value ?? null,
    se: se?.value ?? null,
  };
}

// «162,25 kr/kg». Svenske beløp er omregnet og merkes med «ca.».
export function formatUnitPrice(value, unit, { approximate = false } = {}) {
  if (value == null || !unit || !Number.isFinite(Number(value))) return null;
  return `${approximate ? "ca. " : ""}${formatKr(value, 2)}/${unit}`;
}

// Én visningsregel for hele appen: forskjellen i enhetspris, ikke per pakke.
// Prosenten bruker alltid norsk enhetspris som grunnlag, og beløpet er regnet ut
// før avrunding. Er Norge billigst, er det Sverige som er dyrere – ikke Norge
// som er «billigere», som ville gitt feil prosentgrunnlag.
export function unitDiffText(cmp) {
  if (!cmp || !cmp.unit || cmp.savingKr == null) return null;
  if (cmp.sameUnitPrice) return "Samme enhetspris";
  const pct = Math.abs(cmp.savingPct);
  if (cmp.savingKr > 0)
    return `Ca. ${formatKr(Math.abs(cmp.savingKr))} lavere per ${cmp.unit} i Sverige${pct > 0 ? ` · ${pct} %` : ""}`;
  return `Ca. ${formatKr(Math.abs(cmp.savingKr))} lavere per ${cmp.unit} i Norge${pct > 0 ? ` · Sverige ${pct} % dyrere` : ""}`;
}

// Merkingen som hører til grunnlaget. Veiledende priser og eksempeldata er
// aldri en bekreftet besparelse, heller ikke når Norge er billigst eller
// enhetsprisene er like.
export const DIFF_MARKS = {
  guided: "Veiledende – ikke bekreftet",
  guided_rate: RATE_GUIDED_LABEL,
  guided_both: "Veiledende pris og valutakurs – ikke bekreftet",
  demo: "Eksempeldata – ikke ekte priser",
};

// Én linje for flatene som viser forskjellen samlet (søk, handleliste,
// produktside): tallet følger alltid sammenligningens status, og merkingen
// sier om det er prisen, kursen eller begge som gjør den veiledende.
export function unitDiffLine(cmp) {
  const text = unitDiffText(cmp);
  if (!text) return null;
  let mark = DIFF_MARKS[cmp?.status];
  if (cmp?.status === "guided") {
    const causes = cmp.cause || [];
    if (causes.includes("rate"))
      mark = causes.includes("price")
        ? DIFF_MARKS.guided_both
        : DIFF_MARKS.guided_rate;
  }
  return mark ? `${mark} · ${text}` : text;
}

// Sammenligningen skjer alltid per enhet (kg/l/stk), også når pakningene er
// like store. Beløpet regnes ut før avrunding, og prosenten har norsk
// enhetspris som grunnlag.
export function comparePair(
  noInfo,
  seInfo,
  {
    rate = null,
    noSize = null,
    seSize = null,
    noUncertain = false,
    seUncertain = false,
  } = {},
) {
  // Én valutavakt for hele sammenligningen. Kursen følger med fra prisvalget
  // når den ikke er oppgitt; et løst tall uten kursdato gir ingen omregning.
  const guard = rateGuard(rate ?? seInfo?.rate ?? noInfo?.rate ?? null);
  // Alle ledd som inngår i hver side vurderes; eldste gyldige kontrolltid
  // styrer hele sammenligningen.
  const cmpFresh = comparisonFreshness(
    noInfo?.parts?.length ? noInfo.parts.map((p) => p.obs) : noInfo?.obs,
    seInfo?.parts?.length ? seInfo.parts.map((p) => p.obs) : seInfo?.obs,
  );
  // Det svakeste grunnlaget – prisene eller kursen – styrer statusen.
  const basis = weakBasis(cmpFresh.key, guard);
  // Usikker eller manglende mengde gir aldri en bekreftet forskjell.
  if (noUncertain || seUncertain)
    return { status: "missing", cause: ["price"], rate: guard, freshness: cmpFresh };
  const noUnit = sideUnitPrice(noInfo?.nok, noInfo?.obs, noSize, noUncertain);
  const seUnit = sideUnitPrice(seInfo?.nok, seInfo?.obs, seSize, seUncertain);
  // Uten omregnede NOK-verdier finnes ingen forskjell: en gammel eller ugyldig
  // kurs gir ingen beregning, bare de originale prisene.
  if (!noUnit || !seUnit)
    return {
      status: "missing",
      cause: basis.key === "blocked" ? basis.causes : ["price"],
      rate: guard,
      freshness: cmpFresh,
    };
  // Kg og liter sammenlignes aldri.
  if (noUnit.unit !== seUnit.unit)
    return {
      status: "incompatible",
      unit: noUnit.unit,
      otherUnit: seUnit.unit,
      rate: guard,
    };
  if (basis.key === "blocked")
    return {
      status: "missing",
      cause: basis.causes,
      rate: guard,
      freshness: cmpFresh,
    };
  // Positiv forskjell = Sverige billigst.
  const diff = noUnit.value - seUnit.value;
  const unchanged = Math.abs(diff) < 0.005;
  const result = {
    unit: noUnit.unit,
    noUnitNok: noUnit.value,
    seUnitNok: seUnit.value,
    savingKr: unchanged ? 0 : diff,
    savingPct: unchanged
      ? 0
      : Math.round((diff / noUnit.value) * 100),
    sameUnitPrice: unchanged,
    cheaper: unchanged ? null : diff > 0 ? "Sverige" : "Norge",
    approx: true,
    basisLabel: `per ${noUnit.unit}`,
  };
  // Demo pairs get real numbers too, but are always labeled as an example
  // and are never treated as confirmed prices, regardless of dates.
  if (noInfo.demo || seInfo.demo)
    return {
      status: "demo",
      ...result,
      cause: ["price"],
      rate: guard,
      freshness: {
        key: "demo",
        label: "Eksempeldata",
        tone: "amber",
        description: "Eksempeldata er aldri bekreftede priser",
      },
    };
  // Veiledende par (8–30 dager) og veiledende kurs (8–30 dager) vises med tall,
  // men er aldri bekreftede besparelser og inngår ikke i bekreftede summer.
  // `cause` sier om det er prisen, kursen eller begge.
  if (basis.key === "guided")
    return {
      status: "guided",
      ...result,
      cause: basis.causes,
      rate: guard,
      freshness: cmpFresh,
    };
  return { status: "ok", ...result, cause: [], rate: guard, freshness: cmpFresh };
}

export function packagesNeeded(desiredBase, product) {
  const size = toBaseUnit(product?.quantity, product?.unit);
  if (
    !size ||
    !desiredBase ||
    size.unit !== desiredBase.unit ||
    !(desiredBase.qty > 0)
  )
    return null;
  return product.sold_by_weight
    ? desiredBase.qty / size.qty
    : Math.max(1, Math.ceil(desiredBase.qty / size.qty - 1e-9));
}
export function effectivePriceNok(obs, country, rate) {
  return country === "SE"
    ? seToNok(perPackagePrice(obs), rate)
    : perPackagePrice(obs);
}
export function bestPrice(observations, country) {
  return pickPrice(observations, country)?.base || null;
}

// Én linje for alle flater: benyttet kursdato og Norges Bank, og en tydelig
// advarsel når kursen er veiledende eller ikke kan brukes.
export function rateStatusLine(guard) {
  const rate = rateGuard(guard);
  if (rate.key === "missing")
    return `Valutakursen kan ikke brukes. ${rate.description}.`;
  if (rate.key === "guided")
    return `${RATE_GUIDED_LABEL}. ${rateNote(rate)}.`;
  return `${rateNote(rate)}.`;
}

// Drivstoff følger samme valutavakt som varene: samme 7/30-dagers grense for
// både prisene og kursen. Uten brukbar kurs finnes ingen omregnet svensk
// kostnad og ingen beregnet forskjell – bare de opprinnelige literprisene.
export function fuelComparison(noRow, seRow, rate, liters, now = Date.now()) {
  const guard = rateGuard(rate, new Date(now));
  // Samme ferskhetsregel som merkingen av prisen bruker. En godkjent
  // brukerrapport er bare bekreftet i 48 timer, uansett hvor fersk kursen er.
  const noFresh = fuelPriceFreshness(noRow, now);
  const seFresh = fuelPriceFreshness(seRow, now);
  const priceKey = !noRow || !seRow
    ? "missing"
    : noFresh.key === "missing" || seFresh.key === "missing"
      ? "missing"
      : noFresh.key === "guided" || seFresh.key === "guided"
        ? "guided"
        : "fresh";
  const basis = weakBasis(priceKey, guard, new Date(now));
  const amount = Number(liters);
  const litersOk = Number.isFinite(amount) && amount > 0;
  const usable = basis.key !== "blocked" && litersOk;
  const noPrice = noRow ? Number(noRow.price) : null;
  const seNok = seRow
    ? convertSekToNok(Number(seRow.price), guard, new Date(now))
    : null;
  const noCost = usable && Number.isFinite(noPrice) ? noPrice * amount : null;
  const seCost = usable && seNok != null ? seNok * amount : null;
  return {
    rate: guard,
    basis,
    causes: basis.causes,
    priceStatus: { no: noFresh, se: seFresh },
    noCost,
    seCost,
    difference:
      noCost != null && seCost != null ? noCost - seCost : null,
    litersOk,
  };
}

export function fuelDifferenceText(norwegianCost, swedishCost) {
  if (!Number.isFinite(norwegianCost) || !Number.isFinite(swedishCost))
    return "Prisgrunnlag mangler";
  const difference = norwegianCost - swedishCost;
  return difference > 0
    ? `Ca. ${formatKr(difference)} lavere i Sverige`
    : difference < 0
      ? `Sverige er ca. ${formatKr(Math.abs(difference))} dyrere`
      : "Samme beregnede pris";
}