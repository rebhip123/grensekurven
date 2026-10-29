// Én varslingsvei for den daglige prissynkroniseringen.
//
// Arbeidsflyten kaller notifySyncError etter synken. Denne modulen avgjør om det
// skal varsles, hvem som mottar varselet og hva som rapporteres tilbake – uten
// å røre synkresultatet. Synkstatus og varselstatus holdes alltid atskilt, slik
// at en feilet e-post aldri skjuler at synken faktisk kjørte.
//
// Mottakeren slås alltid opp på serveren. En adresse fra kallet brukes aldri,
// slik at endepunktet ikke kan brukes til å sende appens e-post til en
// vilkårlig adresse.

export const ALERT_TEMPLATE = "SyncAlert";
export const ALERT_CATEGORY = "transactional";
export const NO_DETAILS = "Ingen feildetaljer";

function errorText(error) {
  if (!error) return "Ukjent feil";
  const message = error.message || String(error);
  return message.slice(0, 500);
}

// Synkresultatet er arbeidsflytens svar fra syncAllPrices. «ok» er det eneste
// som ikke gir varsel. Alt annet – også et manglende eller ukjent statusfelt,
// som er det et kastet synk etterlater seg – regnes som feil og varsles.
export function normalizeSyncResult(input) {
  const raw = input && typeof input === "object" ? input : {};
  const given = typeof raw.status === "string" ? raw.status.trim() : "";
  const status = given === "ok" ? "ok" : given ? given : "error";
  const errors = Array.isArray(raw.errors)
    ? raw.errors.filter(Boolean).map(String)
    : [];
  const text =
    (typeof raw.errors_text === "string" && raw.errors_text.trim()) ||
    errors.join(" | ") ||
    (typeof raw.error === "string" && raw.error.trim()) ||
    "";
  return {
    status,
    errors,
    errors_text: text ? text.slice(0, 2000) : null,
  };
}

export function alertNeeded(sync) {
  return !!sync && sync.status !== "ok";
}

// Roller: ingen bruker gir 401, en innlogget bruker uten admin gir 403.
// Arbeidsflyten kaller funksjonen som appens administrator, så samme kontroll
// gjelder både den planlagte kjøringen og et direkte kall.
export function accessDecision(user) {
  if (!user) return { httpStatus: 401, body: { error: "Unauthorized" } };
  if (user.role !== "admin")
    return { httpStatus: 403, body: { error: "Forbidden" } };
  return null;
}

export async function handleSyncAlert({
  user = null,
  sync: syncInput = null,
  findAdminEmail,
  sendEmail,
  templateName = ALERT_TEMPLATE,
} = {}) {
  const denied = accessDecision(user);
  if (denied) return denied;

  const sync = normalizeSyncResult(syncInput);
  const base = {
    sync_status: sync.status,
    sync_errors_text: sync.errors_text,
    notified: false,
    notify_reason: null,
    notify_to: null,
    notify_error: null,
  };

  if (!alertNeeded(sync))
    return { httpStatus: 200, body: { ...base, notify_reason: "sync_ok" } };

  let to = null;
  try {
    to = await findAdminEmail();
  } catch (error) {
    return {
      httpStatus: 200,
      body: {
        ...base,
        notify_reason: "recipient_lookup_failed",
        notify_error: errorText(error),
      },
    };
  }
  // En tom adresse er ikke en feil i synken – den rapporteres for seg.
  if (!to || typeof to !== "string" || !to.includes("@"))
    return {
      httpStatus: 200,
      body: {
        ...base,
        notify_reason: "missing_recipient",
        notify_error: "Fant ingen administrator med e-postadresse",
      },
    };

  try {
    await sendEmail({
      to,
      template_name: templateName,
      category: ALERT_CATEGORY,
      variables: {
        status: sync.status,
        errors_text: sync.errors_text || NO_DETAILS,
      },
    });
    return {
      httpStatus: 200,
      body: { ...base, notified: true, notify_reason: "sent", notify_to: to },
    };
  } catch (error) {
    // E-posten feilet, men synkresultatet består uendret.
    return {
      httpStatus: 200,
      body: {
        ...base,
        notify_reason: "email_failed",
        notify_to: to,
        notify_error: errorText(error),
      },
    };
  }
}