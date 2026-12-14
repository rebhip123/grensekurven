// Kategorilenkene på forsiden. `id` er kontrakten mot søkets `?kategori=`, og
// navnene er de samme som i den felles kategoridefinisjonen på serveren.
// tests/categoryLinks.test.mjs holder de to listene like, slik at en ny kategori
// på serveren ikke kan bli en død lenke – eller omvendt.
export const CATEGORY_LINKS = [
  { id: "baby", name: "Baby og barn" },
  { id: "meat", name: "Kjøtt og bacon" },
  { id: "dairy", name: "Ost og meieri" },
  { id: "drinks", name: "Brus og drikke" },
  { id: "coffee", name: "Kaffe og te" },
  { id: "sweets", name: "Godteri og snacks" },
  { id: "pantry", name: "Mat og tilbehør" },
  { id: "produce", name: "Frukt og grønt" },
];

// Prioriterte navigasjonssnarveier, ikke en påstand om salgstall eller rabatter.
// Alle eksisterende kategorier beholdes, med uendrede ID-er og søkelenker.
export const BORDER_FAVORITES = [
  "meat", "drinks", "dairy", "sweets", "pantry", "coffee", "baby", "produce",
].map(id => CATEGORY_LINKS.find(category => category.id === id));
