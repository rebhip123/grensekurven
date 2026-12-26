// Ren JS-hjelper for sikre HTTPS-hentinger med manuell omdirigeringskontroll.
// Kontrollerer protokoll, nøyaktig origin, løkker og maks antall hopp FØR neste
// HTTP-forespørsel sendes.

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function assertSafeHttpsOrigin(rawUrl, expectedOrigin, label) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Ugyldig URL for ${label}.`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`Ikke-HTTPS-adresse ble blokkert for ${label}.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`Adresse med innloggingsinformasjon ble blokkert for ${label}.`);
  }
  if (expectedOrigin && parsed.origin !== expectedOrigin) {
    throw new Error(`Uventet domene ble blokkert for ${label}.`);
  }
  return parsed;
}

export async function fetchWithOriginCheckedRedirects(
  startUrl,
  { fetcher = fetch, allowedOrigin = null, maxRedirects = 5, timeoutMs = 20000 } = {}
) {
  if (!Number.isInteger(maxRedirects) || maxRedirects < 0 || maxRedirects > 10) {
    throw new Error("Ugyldig omdirigeringsgrense.");
  }

  const initial = assertSafeHttpsOrigin(startUrl, allowedOrigin, "forespørsel");
  const expectedOrigin = allowedOrigin || initial.origin;
  assertSafeHttpsOrigin(expectedOrigin, expectedOrigin, "tillatt domene");

  const seenUrls = new Set();
  let currentUrl = initial.toString();

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    assertSafeHttpsOrigin(currentUrl, expectedOrigin, "forespørsel");
    if (seenUrls.has(currentUrl)) {
      throw new Error("Omdirigeringsløkke ble oppdaget og blokkert.");
    }
    seenUrls.add(currentUrl);

    const response = await fetcher(currentUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers?.get?.("location");
      await response.body?.cancel?.().catch(() => {});
      if (!location || !String(location).trim()) {
        throw new Error(`Omdirigering (HTTP ${response.status}) mangler Location-header.`);
      }
      let next;
      try {
        next = new URL(location.trim(), currentUrl);
      } catch {
        throw new Error("Omdirigering har ugyldig Location-adresse.");
      }
      // Kontroller neste mål FØR ny forespørsel sendes.
      assertSafeHttpsOrigin(next.toString(), expectedOrigin, "omdirigering");
      const nextUrl = next.toString();
      if (seenUrls.has(nextUrl)) {
        throw new Error("Omdirigeringsløkke ble oppdaget og blokkert.");
      }
      if (hop === maxRedirects) {
        throw new Error(`For mange omdirigeringer (maks ${maxRedirects}).`);
      }
      currentUrl = nextUrl;
      continue;
    }

    if (!response.ok) {
      await response.body?.cancel?.().catch(() => {});
      throw new Error(`HTTP-feil (${response.status}) ved henting av kilde.`);
    }

    if (response.url) {
      assertSafeHttpsOrigin(response.url, expectedOrigin, "sluttadresse");
    }

    return response;
  }

  throw new Error(`For mange omdirigeringer (maks ${maxRedirects}).`);
}

export async function readResponseBytesWithLimit(response, maxBytes = 2000000) {
  const reader = response.body?.getReader?.();
  if (!reader) {
    throw new Error("Tom respons fra kilde.");
  }
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        throw new Error("Kilde er for stor.");
      }
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}
