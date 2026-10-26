// Husker katalogsiden slik den så ut da brukeren åpnet en vare, slik at
// «Tilbake» gir samme filtre, alle innlastede varer og samme rulleposisjon.
let saved = null;

export function rememberCatalogReturn(key, pages, scrollY) {
  saved = { key, pages, scrollY };
}

export function takeCatalogReturn(key) {
  if (!saved || saved.key !== key) return null;
  const result = saved;
  saved = null;
  return result;
}