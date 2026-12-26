// Date-only campaigns include the entire advertised day in Sweden.
export function stockholmDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
  }).format(new Date(now));
}

export function campaignStatus(obs, now = new Date()) {
  if (!obs || obs.is_current === false) return "inactive";
  for (const [field, direction] of [
    ["valid_from", "start"],
    ["valid_until", "end"],
  ]) {
    const value = obs[field];
    if (!value) continue;
    if (!Number.isFinite(Date.parse(value))) return "invalid";
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const current = dateOnly ? stockholmDate(now) : new Date(now).getTime();
    const boundary = dateOnly ? value : new Date(value).getTime();
    if (direction === "start" && current < boundary) return "upcoming";
    if (direction === "end" && current > boundary) return "expired";
  }
  if (obs.source === "store_offers" && !obs.valid_until) return "invalid";
  return "active";
}

export function perPackagePrice(obs) {
  if (!obs || !Number.isFinite(Number(obs.price)) || Number(obs.price) <= 0)
    return null;
  const quantity = Math.max(1, Number(obs.min_packages) || 1);
  // Primat multiprice is already PER ITEM, also in existing rows without basis.
  const isBundle =
    obs.price_basis === "bundle" ||
    (!obs.price_basis &&
      obs.price_type === "multiprice" &&
      obs.source !== "primat");
  return Number(obs.price) / (isBundle ? quantity : 1);
}

export function bundlePrice(obs) {
  const price = perPackagePrice(obs);
  return price == null
    ? null
    : price * Math.max(1, Number(obs.min_packages) || 1);
}

// ---------------------------------------------------------------------------
// Én felles modell for prisferskhet, brukt av backend-funksjoner og frontend.
//
// confirmed_at (dokumentert kontrolltidspunkt) er det ENESTE grunnlaget for
// ferskhet. changed_at (når prisen sist endret seg) og fetched_at (når data
// ble hentet) brukes aldri som erstatning for dokumentert kontrolltidspunkt.
//
// Nivåer:
//   fresh   0–7 dager   nylig kontrollert
//   guided  8–30 dager  veiledende
//   missing over 30 dager, manglende/ugyldig/framtidig dato, utgått tilbud
//
// Eksempeldata (is_demo) er aldri bekreftede priser, uansett dato.
// ---------------------------------------------------------------------------

export const FRESH_MAX_DAYS = 7; // 0–7 dager: nylig kontrollert
export const GUIDED_MAX_DAYS = 30; // 8–30 dager: veiledende

const DAY_MS = 86400000;
// Liten toleranse for klokkedrift mellom kilder; alt lenger fram i tid er
// en feilaktig dato og regnes aldri som kontrollert.
const FUTURE_TOLERANCE_MS = 5 * 60000;

// Parser et dokumentert kontrolltidspunkt. Returner null ved manglende,
// ugyldig eller framtidig dato – framtidig kontroll er aldri fersk.
export function controlTime(value, now = Date.now()) {
  if (!value) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  if (t > now + FUTURE_TOLERANCE_MS) return null;
  return t;
}

// Antall hele dager siden dokumentert kontroll, eller null.
export function obsAgeDays(obs, now = Date.now()) {
  const t = controlTime(obs?.confirmed_at, now);
  return t == null ? null : Math.max(0, Math.floor((now - t) / DAY_MS));
}

// Kan observasjonen i det hele tatt telle som en aktuell pris?
// Utgåtte, fremtidige og inaktive tilbud avvises alltid fra aktive beregninger.
export function isActivePrice(obs, now = Date.now()) {
  return !!obs && Number(obs.price) > 0 && campaignStatus(obs, now) === "active";
}

export function freshnessStatus(obs, now = Date.now()) {
  if (!obs)
    return {
      key: "missing",
      label: "Mangler",
      tone: "slate",
      description: "Ingen dokumentert pris",
    };
  if (!isActivePrice(obs, now)) {
    const expired = campaignStatus(obs, now) === "expired";
    return {
      key: "missing",
      label: expired ? "Utgått tilbud" : "Ikke gjeldende",
      tone: "slate",
      description: "Prisen brukes ikke i beregninger",
    };
  }
  // Eksempeldata er aldri bekreftede priser, uansett dato.
  if (obs.is_demo)
    return {
      key: "demo",
      label: "Eksempeldata",
      tone: "amber",
      description: "Ikke ekte butikkpris",
    };
  const age = obsAgeDays(obs, now);
  if (age == null)
    return {
      key: "missing",
      label: "Ikke bekreftet",
      tone: "slate",
      description: "Dokumentert kontrolltidspunkt mangler",
    };
  if (age <= FRESH_MAX_DAYS)
    return {
      key: "fresh",
      label: "Oppdatert",
      tone: "green",
      description:
        age === 0 ? "Kontrollert i dag" : `Kontrollert for ${age} dager siden`,
    };
  if (age <= GUIDED_MAX_DAYS)
    return {
      key: "guided",
      label: "Veiledende pris",
      tone: "amber",
      description: `Kontrollert for ${age} dager siden`,
    };
  return {
    key: "missing",
    label: "Utdatert",
    tone: "slate",
    description: `Sist kontrollert for ${age} dager siden`,
  };
}

// Kan prisen brukes som en aktuell, dokumentert pris? Dette er den ene
// regelen forsiden, varesøket og backend-katalogen deler: startdato,
// sluttdato, kontrolltidspunkt og eksempeldata vurderes likt.
export function isUsablePrice(obs, now = Date.now()) {
  return (
    !!obs &&
    !obs.is_demo &&
    isActivePrice(obs, now) &&
    freshnessStatus(obs, now).key !== "missing"
  );
}

// Ferskhet for en pris som kan bestå av flere ledd (f.eks. et flerkjøp pluss
// en stykkpris for resten). Det svakeste leddet avgjør: en fersk «3 for 30»
// kombinert med en gammel stykkpris gir aldri en bekreftet fersk total.
export function combinedFreshness(observations, now = Date.now()) {
  const list = (Array.isArray(observations) ? observations : [observations]).filter(
    Boolean,
  );
  if (!list.length) return freshnessStatus(null, now);
  for (const obs of list) {
    if (!isActivePrice(obs, now)) return freshnessStatus(obs, now);
  }
  if (list.some((obs) => obs.is_demo))
    return {
      key: "demo",
      label: "Eksempeldata",
      tone: "amber",
      description: "Eksempeldata er aldri bekreftede priser",
    };
  const ages = list.map((obs) => obsAgeDays(obs, now));
  if (ages.some((age) => age == null))
    return {
      key: "missing",
      label: "Ikke bekreftet",
      tone: "slate",
      description: "Dokumentert kontrolltidspunkt mangler for minst én av prisene",
    };
  const age = Math.max(...ages);
  if (age <= FRESH_MAX_DAYS)
    return {
      key: "fresh",
      label: "Oppdatert",
      tone: "green",
      description:
        age === 0 ? "Kontrollert i dag" : `Eldste kontroll: for ${age} dager siden`,
    };
  if (age <= GUIDED_MAX_DAYS)
    return {
      key: "guided",
      label: "Veiledende pris",
      tone: "amber",
      description: `Eldste kontroll: for ${age} dager siden`,
    };
  return {
    key: "missing",
    label: "Utdatert",
    tone: "slate",
    description: `Eldste kontroll: for ${age} dager siden`,
  };
}

// Ferskheten i en NO/SE-sammenligning styres av den eldste gyldige
// kontrolltiden. Mangler én dato, er sammenligningen ikke bekreftet.
// Hver side kan være en enkelt observasjon eller alle leddene som inngår.
export function comparisonFreshness(noObs, seObs, now = Date.now()) {
  const toList = (value) =>
    (Array.isArray(value) ? value : [value]).filter(Boolean);
  const parts = [
    { label: "Norge", list: toList(noObs) },
    { label: "Sverige", list: toList(seObs) },
  ].map(({ label, list }) => {
    const ats = list.map((obs) => controlTime(obs?.confirmed_at, now));
    if (!list.length || ats.some((at) => at == null))
      return { label, age: null, at: null };
    const oldestAt = Math.min(...ats);
    return {
      label,
      age: Math.floor((now - oldestAt) / DAY_MS),
      at: oldestAt,
    };
  });
  if (parts.some((p) => p.at == null))
    return {
      key: "missing",
      label: "Ikke bekreftet",
      tone: "slate",
      description: "Kontrolltidspunkt mangler for minst én av prisene",
      oldest_at: null,
      oldest_age_days: null,
    };
  // Samme alder i hele dager: den tidligste kontrolltiden regnes som eldst.
  const oldest = parts.reduce((a, b) => (b.at < a.at ? b : a));
  const key =
    oldest.age <= FRESH_MAX_DAYS
      ? "fresh"
      : oldest.age <= GUIDED_MAX_DAYS
        ? "guided"
        : "missing";
  return {
    key,
    label:
      key === "fresh"
        ? "Oppdatert"
        : key === "guided"
          ? "Veiledende pris"
          : "Utdatert",
    tone: key === "fresh" ? "green" : key === "guided" ? "amber" : "slate",
    description: `Eldste kontroll: ${oldest.label}, for ${oldest.age} ${oldest.age === 1 ? "dag" : "dager"} siden`,
    oldest_at: new Date(oldest.at).toISOString(),
    oldest_age_days: oldest.age,
  };
}

// ---------------------------------------------------------------------------
// Én felles valutavakt for hele appen – frontend, katalogbackend og toppliste.
//
// Kursen er Norges Banks SEK-kurs: NOK per 100 SEK. Den er bare gyldig sammen
// med bankens rate_date. Alder regnes i kalenderdager i Europe/Oslo, slik at
// døgnskifte og sommertid ikke endrer svaret.
//
//   valid   0–7 dager    kan inngå i bekreftet sammenligning
//   guided  8–30 dager   omregnet beløp merkes «Veiledende valutakurs – ikke bekreftet»
//   missing over 30 dager, manglende/ugyldig/framtidig kursdato eller kursverdi
//                        som ikke er et positivt, endelig tall: ingen omregning
//                        og ingen beregnet NO/SE-forskjell. Originale priser kan
//                        fortsatt vises.
//
// En tallverdi uten kursdato gir aldri omregning. Det svakeste grunnlaget av
// varepriser og valutakurs styrer sammenligningens status (weakBasis).
// ---------------------------------------------------------------------------

export const RATE_VALID_MAX_DAYS = 7;
export const RATE_GUIDED_MAX_DAYS = 30;
export const RATE_GUIDED_LABEL = "Veiledende valutakurs – ikke bekreftet";
export const RATE_SOURCE_LABEL = "Norges Bank";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

// Dagens kalenderdato i Europe/Oslo.
export function osloDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Oslo",
  }).format(new Date(now));
}

// Kalenderdatoen (YYYY-MM-DD) en kursdato gjelder, eller null når den ikke kan
// leses. En dato uten klokkeslett gjelder hele dagen; et tidsstempel regnes i
// Europe/Oslo.
export function rateCalendarDate(value) {
  if (value == null || value === "") return null;
  const text = String(value).trim();
  const parts = DATE_ONLY.exec(text);
  if (parts) {
    const [year, month, day] = parts.slice(1).map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    // Avviser datoer som 2026-02-31.
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    )
      return null;
    return text;
  }
  const at = Date.parse(text);
  if (!Number.isFinite(at)) return null;
  return osloDate(new Date(at));
}

// Antall kalenderdager fra kursdatoen til i dag. Negativ = framtidig dato.
export function calendarAgeDays(dateValue, now = new Date()) {
  const from = rateCalendarDate(dateValue);
  if (!from) return null;
  const today = osloDate(now);
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS,
  );
}

function missingRate(reason, description) {
  return {
    key: "missing",
    value: null,
    date: null,
    age_days: null,
    reason,
    label: "Valutakurs mangler",
    tone: "slate",
    description,
  };
}

// Vurderer en lagret kursrad ({ rate, rate_date }). Returnerer alltid et objekt,
// også når raden mangler eller er ubrukelig.
export function rateStatus(row, now = new Date()) {
  if (!row || typeof row !== "object")
    return missingRate("no_rate", "Ingen valutakurs er registrert");
  const value = row.rate;
  // Kursverdien må være et positivt, endelig tall – ikke tekst, null, NaN
  // eller Infinity.
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0)
    return missingRate("invalid_value", "Kursverdien er ikke et positivt tall");
  if (row.rate_date == null || row.rate_date === "")
    return missingRate("no_date", "Kursen mangler kursdato");
  const date = rateCalendarDate(row.rate_date);
  if (!date) return missingRate("invalid_date", "Kursdatoen kan ikke leses");
  const age = calendarAgeDays(date, now);
  if (age == null) return missingRate("invalid_date", "Kursdatoen kan ikke leses");
  if (age < 0)
    return missingRate("future_date", `Kursdatoen ${date} ligger fram i tid`);
  if (age <= RATE_VALID_MAX_DAYS)
    return {
      key: "valid",
      value,
      date,
      age_days: age,
      reason: null,
      label: "Gyldig valutakurs",
      tone: "green",
      description:
        age === 0
          ? "Kurs fra Norges Bank i dag"
          : `Kurs fra Norges Bank for ${age} ${age === 1 ? "dag" : "dager"} siden`,
    };
  if (age <= RATE_GUIDED_MAX_DAYS)
    return {
      key: "guided",
      value,
      date,
      age_days: age,
      reason: null,
      label: RATE_GUIDED_LABEL,
      tone: "amber",
      description: `Kurs fra Norges Bank for ${age} dager siden (8–30 dager)`,
    };
  return {
    ...missingRate(
      "too_old",
      `Kursen er ${age} dager gammel (eldre enn 30 dager)`,
    ),
    date,
    age_days: age,
  };
}

// Godtar både en kursrad ({ rate, rate_date }) og en tidligere vakt.
// En tidligere vakt brukes ALDRI ukontrollert: den må ha dokumentert kursdato,
// og den vurderes på nytt mot dagens dato. En vakt som var gyldig i går kan
// derfor bli veiledende i dag og ubrukelig neste uke. En vakt uten kursdato
// gir ingen omregning – et tall alene er ikke en valutakurs.
export function rateGuard(source, now = new Date()) {
  if (
    source &&
    typeof source === "object" &&
    "key" in source &&
    "age_days" in source
  ) {
    const value = source.value;
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0)
      return missingRate("invalid_value", "Kursverdien er ikke et positivt tall");
    if (source.date == null || source.date === "")
      return missingRate("no_date", "Kursen mangler kursdato");
    return rateStatus({ rate: value, rate_date: source.date }, now);
  }
  return rateStatus(source, now);
}

// SEK → NOK med samme vakt. Uten gyldig eller veiledende kurs blir det ingen
// omregning, uansett hvor mange tall som finnes.
export function convertSekToNok(sek, guard, now = new Date()) {
  if (sek == null) return null;
  const amount = Number(sek);
  if (!Number.isFinite(amount)) return null;
  const rate = rateGuard(guard, now);
  if (rate.key !== "valid" && rate.key !== "guided") return null;
  const value = Number(rate.value);
  if (!Number.isFinite(value) || value <= 0) return null;
  return (amount * value) / 100;
}

export const CAUSE_LABELS = {
  price: "prisen",
  rate: "valutakursen",
  both: "prisen og valutakursen",
};

export function causeKey(causes) {
  const list = (causes || []).filter(Boolean);
  const price = list.includes("price");
  const rate = list.includes("rate");
  if (price && rate) return "both";
  return price ? "price" : "rate";
}

// Det svakeste grunnlaget styrer: prisene og kursen må begge holde for en
// bekreftet sammenligning. causes sier om det er prisen, kursen eller begge.
// `now` følger med, slik at en vakt som er vurdert på et gitt tidspunkt ikke
// revurderes mot den ekte klokken. Uten dette ville en pris og en kurs som er
// ferske på samme tidspunkt få ulik status avhengig av når koden kjørte.
export function weakBasis(priceKey, guard, now = new Date()) {
  const rate = rateGuard(guard, now);
  const causes = [];
  if (priceKey === "missing") causes.push("price");
  if (rate.key === "missing") causes.push("rate");
  if (causes.length) return { key: "blocked", causes };
  if (priceKey === "demo") return { key: "demo", causes: ["price"] };
  if (priceKey === "guided") causes.push("price");
  if (rate.key === "guided") causes.push("rate");
  return causes.length
    ? { key: "guided", causes }
    : { key: "confirmed", causes: [] };
}

// «Kurs 93,59 (28.10.2026), Norges Bank» – eller null når kursen ikke kan brukes.
export function rateNote(guard) {
  const rate = rateGuard(guard);
  if (rate.key === "missing") return null;
  const amount = Number(rate.value).toLocaleString("nb-NO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `Kurs ${amount} (${rate.date}), ${RATE_SOURCE_LABEL}`;
}

// ---------------------------------------------------------------------------
// Drivstoffpriser. Samme ferskhetsmodell som varene, med én dokumentert
// innstramming: en godkjent brukerrapport er et øyeblikksbilde fra én stasjon,
// ikke en butikkpris, og er bare bekreftet i 48 timer. Valutakursen påvirker
// aldri prisens gyldighet – kursen vurderes separat av valutavakten.
// ---------------------------------------------------------------------------
export const FUEL_USER_REPORT_SOURCE =
  "Brukerrapportert – godkjent for visning";
export const FUEL_USER_REPORT_MAX_HOURS = 48;

const HOUR_MS = 3600000;

export function isUserReportedFuel(row) {
  const source = String(row?.source || "");
  return source === FUEL_USER_REPORT_SOURCE || source === "user_report";
}

// Ferskheten en drivstoffpris vises med – og som kalkulatoren bruker, slik at
// merking og beregning alltid er enige.
export function fuelPriceFreshness(row, now = Date.now()) {
  const status = freshnessStatus(
    row
      ? {
          price: row.price,
          currency: row.currency,
          confirmed_at: row.price_date,
          is_current: true,
        }
      : null,
    now,
  );
  if (!row || status.key === "missing") return status;
  const isReported = isUserReportedFuel(row);
  const isLocal = row.is_average === false;
  // Alle lokale pumpepriser – også manuelt registrerte – følger 48-timersgrensen.
  // Kun landsgjennomsnitt (is_average: true) beholder 7/30-dagersmodellen.
  if (!isReported && !isLocal) return status;
  const at = controlTime(row.price_date, now);
  if (at == null) return status;
  const hours = (now - at) / HOUR_MS;
  const prefix = isReported ? "Brukerrapport" : "Lokal pris";
  if (hours > FUEL_USER_REPORT_MAX_HOURS)
    return {
      key: "missing",
      label: "Utdatert",
      tone: "slate",
      description: `${prefix} eldre enn ${FUEL_USER_REPORT_MAX_HOURS} timer`,
    };
  return {
    key: "fresh",
    label: "Oppdatert",
    tone: "green",
    description:
      hours < 1
        ? `${prefix} siste timen`
        : `${prefix} for ${Math.floor(hours)} timer siden`,
  };
}