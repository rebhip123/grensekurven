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