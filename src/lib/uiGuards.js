// Små, delte vakthold for UI-tilstander som ellers bare kunne sjekkes i en
// nettleser: dobbeltinnsending og svar som kommer etter at filtrene er byttet.

// Én innsending om gangen. Returnerer true bare for den første kalleren, slik
// at et dobbeltklikk ikke legger samme vare i handlelisten to ganger.
export function claimOnce(holder) {
  if (!holder || holder.current) return false;
  holder.current = true;
  return true;
}

export function releaseOnce(holder) {
  if (holder) holder.current = false;
}

// Gjelder et svar fortsatt for filtrene som er valgt nå? Et «Vis flere»-svar
// som fullføres etter et filterbytte skal ikke blandes inn i den nye listen.
export function pageStillApplies(key, activeKey) {
  return key === activeKey;
}