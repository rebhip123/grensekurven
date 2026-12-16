import { reviewedKgGroup } from "./reviewedKgGroup.js";

// Reviewed pilot only. Exact product snapshots prevent a pizza, mixed mince,
// or a changed variant from silently entering the group. No ProductMatches writes.
// Fat values are declarations in names/variant descriptions, not measured fat.
const rows = [
 ["6b1d66c9bccf02c5865d3ee3","NO","Karbonadedeig av storfe 5%","Vår Laveste Pris",400,"",5],
 ["6b1d66c997b2b301930d1ba0","NO","Karbonadedeig 100% storfe uten salt og vann","Gilde",400,"",5],
 ["6b1301cfd2bdc624f21895d5","NO","Kjøttdeig av storfe","Grilstad",600,"",14],
 ["6b1301ce8b46e575aa43e49c","NO","Kjøttdeig av 100% storfe 14% fett","Gilde",400,"",14],
 ["6ae3416c92f7b4d0f7cffa53","NO","Kjøttdeig Storfe","Gilde",400,"7037203645670",14],
 ["6ae3416c92f7b4d0f7cffa52","NO","Kjøttdeig 14% Fett","First price",400,"7035620041709",14],
 ["6b027754a7fa3e51522231f8","SE","Nötfärs 12% Sverige","Garant",800,"7340083498893",12],
 ["6af93cb41ba29b59790f283e","SE","Nötfärs 12% Sverige","Garant",300,"7340045504143",12],
 ["6af15452919441aaefff2bb8","SE","Nötfärs 5% Sverige","Garant",500,"7340045509933",5],
 ["6af002e4938fc5b93f2134df","SE","Nötfärs 12% Sverige","Garant",500,"7340045504167",12],
 ["6af002e4938fc5b93f2134de","SE","Nötfärs 12% Sverige","Garant",1000,"2355022200005",12],
 ["6af002e4938fc5b93f2134dd","SE","Nötfärs Irland 20%","",800,"7311043027088",20],
 ["6af002e4938fc5b93f2134dc","SE","Nötfärs 20% Irland","",1000,"2355022600003",20],
 ["6af002e4938fc5b93f2134d8","SE","Nötfärs 12%","Scan",1000,"7300205389003",12],
 ["6add04183bc06e0c9aca4f06","SE","Nötfärs 17%","Coop",700,"7300156573735",17],
 ["6add04183bc06e0c9aca4f03","SE","Nötfärs 12%","Scan",500,"7300206530008",12],
 ["6add04183bc06e0c9aca4f02","SE","Nötfärs 12%","Coop",500,"7300156577245",12],
 ["6add04183bc06e0c9aca4f01","SE","Nötfärs 12%","Coop",2000,"2317228900004",12],
 ["6add04183bc06e0c9aca4efb","SE","Nötfärs","Coop",500,"7300156594037",null],
 ["6add04183bc06e0c9aca4efa","SE","Nötfärs","Coop",800,"7300156573728",null],
];
export const MINCE_IDS = rows.map(r => r[0]);
// Two exact existing observations reviewed against Mathem and the 15 Dec export.
// These notes describe variable weight, not a purchase condition. No broad
// exception for free-text conditions or changed price/source snapshots.
// The same observation can be re-confirmed without invalidating its informational note.
const WEIGHT_NOTES = new Map([
  {
    "store_id": "6b12c90ced0dfd03307d522e",
    "source": "mathem",
    "channel": "online",
    "price_type": "regular",
    "price_basis": "unit",
    "unit_price_unit": "kg",
    "confirmed_at": "2026-12-12T15:22:49.373Z",
    "currency": "SEK",
    "id": "6b1d66cba6045fb2bce9c8d1",
    "product_id": "6af002e4938fc5b93f2134de",
    "source_url": "https://www.mathem.se/se/products/33300-garant-notfars-svensk-12/",
    "price": 158,
    "conditions": "Mathem oppgir «ca 1 kg» med varierende vekt, og prisen justeres etter faktisk vekt på leveringsdagen. Registrert som pris per kg, ikke som fast pakkepris."
  },
  {
    "store_id": "6b12c90ced0dfd03307d522e",
    "source": "mathem",
    "channel": "online",
    "price_type": "regular",
    "price_basis": "unit",
    "unit_price_unit": "kg",
    "confirmed_at": "2026-12-12T15:22:49.373Z",
    "currency": "SEK",
    "id": "6b1d66ca2f211474cd1874a1",
    "product_id": "6af002e4938fc5b93f2134d8",
    "source_url": "https://www.mathem.se/se/products/2239-scan-notfars-12/",
    "price": 160,
    "conditions": "Mathem oppgir «ca 1000 g» med varierende vekt, og prisen justeres etter faktisk vekt på leveringsdagen. Registrert som pris per kg, ikke som fast pakkepris."
  }
].map(o=>[o.product_id,o]));
// Two existing Norwegian lean beef mince products; exact source and description checked.
const LEAN_INFO = new Map([
  [
    "6b1d66c9bccf02c5865d3ee3",
    {
      "variant_description": "Karbonadedeig av storfe, 400 g, levert av Grilstad AS. Ingredienser: storfekjøtt (94 %), vann, salt. Næringsdeklarasjonen oppgir 4,7 g fett per 100 g og 1 g salt per 100 g, mens produktnavnet angir 5 %. Produsert i Norge.",
      "source": "oda",
      "source_product_id": "63589",
      "source_url": "https://oda.com/no/products/63589-var-laveste-pris-karbonadedeig-av-storfe-5/",
      "pack_count": 1,
      "detail": "94 % storfekjøtt, tilsatt vann og salt"
    }
  ],
  [
    "6b1d66c997b2b301930d1ba0",
    {
      "variant_description": "Gilde Karbonadedeig av 100 % storfekjøtt, 400 g. Eneste ingrediens er storfekjøtt, uten tilsatt salt og vann. Næringsdeklarasjonen oppgir 5 g fett per 100 g. Produsert i Norge.",
      "source": "oda",
      "source_product_id": "70184",
      "source_url": "https://oda.com/no/products/70184-gilde-karbonadedeig-100-storfe-uten-salt-og-vann-5/",
      "pack_count": 1,
      "detail": "100 % storfekjøtt, uten tilsatt salt og vann"
    }
  ]
]);
const byId = new Map(rows.map(r=>[r[0],r]));
const norm = v => String(v ?? "").trim().toLowerCase();
export function reviewedMince(p) {
 const r=byId.get(p?.id);
 if (!r || p.is_demo || p.is_sample || p.package_uncertain || p.is_variant_group || p.sold_by_weight ||
   p.country!==r[1] || norm(p.name)!==norm(r[2]) || norm(p.brand)!==norm(r[3]) ||
   norm(p.unit)!=="g" || Number(p.quantity)!==r[4] || norm(p.barcode)!==r[5]) return null;
 // Only reviewed product descriptions, MENY title variants or empty descriptions are accepted.
 const desc=String(p.variant_description||"");
 const lean=LEAN_INFO.get(p.id);
 if(lean && Object.entries(lean).some(([key,value])=>key!=="detail" && p[key]!==value)) return null;
 if (!lean && desc && !(p.id==="6ae3416c92f7b4d0f7cffa53" && /^Kjøp Kjøttdeig Storfe\. Økol\. 14% u\/salt&amp;vann 400g Gilde hos MENY - [\d,]+ kr \| MENY$/.test(desc)) &&
    !(p.id==="6ae3416c92f7b4d0f7cffa52" && /^Kjøp Kjøttdeig 14% Fett\. 400g First Price hos MENY - [\d,]+ kr \| MENY$/.test(desc))) return null;
 // Oda 67937, reviewed 2026-12-11: 94% beef, water and salt, 14 g fat/100 g.
 const grilstad=p.id==="6b1301cfd2bdc624f21895d5";
 return {fat:r[6],organic:p.id==="6ae3416c92f7b4d0f7cffa53",...(lean?{detail:lean.detail}:grilstad?{detail:"94 % storfekjøtt, tilsatt vann og salt"}:{}),...(WEIGHT_NOTES.has(p.id)?{reviewedInfoNote:WEIGHT_NOTES.get(p.id),allowReconfirmedInfoNote:true,detail:"Ca. 1 kg · variabel vekt, kilopris"}:{})};
}
export function minceGroup(products, observations, rate, now = new Date()) {
 return reviewedKgGroup(products, observations, rate, reviewedMince, now);
}
