// Skrivekø for raske endringer på samme rad (f.eks. +/- på antall pakker).
//
// To ting må være sanne uansett hvor fort brukeren trykker:
//   1. Siste trykk vinner – både på skjermen og i databasen.
//   2. Skrivingene for samme rad sendes én om gangen, i rekkefølge, slik at et
//      svar som kommer tilbake i «feil» rekkefølge aldri kan overskrive et
//      nyere antall.
//
// Mens en skriving pågår samles nye endringer opp, og bare den nyeste sendes
// når den forrige er ferdig (mellomliggende verdier er aldri interessante).
export function createWriteQueue({ save, onStatus } = {}) {
  const wanted = new Map(); // id -> patch som venter
  const running = new Set(); // id -> skriving pågår

  async function flush(id) {
    if (running.has(id)) return;
    running.add(id);
    try {
      while (wanted.has(id)) {
        const patch = wanted.get(id);
        wanted.delete(id);
        onStatus?.(id, "saving", { patch });
        try {
          const record = await save(id, patch);
          onStatus?.(id, "saved", {
            patch,
            record,
            more: wanted.has(id),
          });
        } catch (error) {
          // Ingenting nyere venter: da er raden ikke lenger i endring, og
          // kalleren kan hente sannheten fra databasen på nytt.
          wanted.delete(id);
          onStatus?.(id, "error", { patch, error });
          break;
        }
      }
    } finally {
      running.delete(id);
      onStatus?.(id, "idle");
    }
  }

  return {
    // Legger endringen bakerst for denne raden. Siste verdi for hvert felt
    // vinner, uansett hvor mange trykk som kom imens en skriving pågikk.
    queue(id, patch) {
      wanted.set(id, { ...(wanted.get(id) || {}), ...patch });
      void flush(id);
    },
    // Venter det en nyere endring som ikke er skrevet ennå?
    pending(id) {
      return wanted.has(id);
    },
    // Pågår en skriving for raden nå?
    saving(id) {
      return running.has(id);
    },
  };
}