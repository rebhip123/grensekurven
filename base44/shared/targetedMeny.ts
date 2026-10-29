// Et målrettet utvalg går gjennom samme import og GTIN-deduplisering.
// Kun ordinære MENY-produktadresser, aldri vilkårlige eksterne adresser.
export function validateMenyUrls(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 60) throw new Error("product_urls må være en liste med høyst 60 MENY-produktsider");
  const urls = value.map((url) => {
    if (typeof url !== "string" || !/^https:\/\/meny\.no\/varer\/[a-z0-9/-]+-\d{8,14}$/.test(url)) throw new Error("Ugyldig MENY-produktadresse");
    return url;
  });
  return [...new Set(urls)];
}