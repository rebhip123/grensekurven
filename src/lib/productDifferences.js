// Forskjellene mellom de to varene i et sammenligningskort.
//
// Kortet skal si hva som faktisk skiller varene – fersk mot fryst, bearbeiding og
// økologisk produksjon – slik at en besparelse ikke leses som om varene var like.
// Bare opplysninger som står i varens egne navn, varianttekst og pakningsetikett
// brukes. En side som ikke nevner forholdet får ingen merkelapp, og da vises
// forskjellen bare når den andre siden dokumenterer den.

const TILSTAND = [
  {
    key: "fryst",
    ord: ["fryst", "frossen", "frosset", "frosne", "frosen", "dypfryst", "frysta", "frusen", "fruset", "djupfryst"],
  },
  { key: "fersk", ord: ["fersk", "ferskt", "ferske", "ferska", "farsk", "farskt", "farska"] },
];

const BEARBEIDING = [
  { key: "strimlet", ord: ["strimlet", "strimlad", "strimlade"] },
  { key: "skivet", ord: ["skivet", "skivat", "skivad", "skivade", "skivor"] },
  { key: "revet", ord: ["revet", "riven", "rivet"] },
  { key: "terninger", ord: ["terninger", "ternet", "tarning", "tarningar"] },
  { key: "hakket", ord: ["hakket", "hackad", "hackat"] },
  { key: "kokt", ord: ["kokt"] },
  { key: "røkt", ord: ["rokt"] },
  { key: "saltet", ord: ["saltet", "saltad", "saltat"] },
];

const OKOLOGISK = [
  "okologisk",
  "okologiska",
  "okologiskt",
  "ekologisk",
  "ekologiska",
  "ekologiskt",
  "okol",
  "oko",
  "eko",
];

// Samme normalisering som matcheordlisten: æ→ae, ø→o, å→a, ä→a, ö→o.
function normaliser(verdi) {
  return String(verdi ?? "")
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tekst(product) {
  return normaliser(
    `${product?.name || ""} ${product?.variant_description || ""} ${product?.package_label || ""}`,
  );
}

function har(tekst, ordliste) {
  return ordliste.some((o) => new RegExp(`(^| )${o}( |$)`).test(tekst));
}

// Short label only for documented storage state. A missing label is not
// evidence of freshness; thawed/previously frozen products and contradictory
// descriptions require manual review rather than an inferred storage state.
export function storageLabel(product) {
  if (!product || product.is_demo || product.is_sample || product.is_variant_group) return null;
  const value = tekst(product);
  if (/\b(?:tint|tinet|opptint|opptining|upptinad|upptinat|tinad|tinade|defrosted)\b/.test(value)) return null;
  const states = TILSTAND.filter(t => har(value,t.ord));
  if (states.length > 1) return null;
  if (states.length === 1) return states[0].key === "fryst" ? "Frossen" : "Fersk";
  // Reuse the narrowly reviewed identities already in this module.
  if (qualityIdentity(product,2)) return "Fersk";
  if (qualityIdentity(product,3) || qualityIdentity(product,4)) return "Frossen";
  return null;
}

// Returnerer én rad per forskjell som er dokumentert på begge sider (tilstand og
// bearbeiding) eller der økologisk produksjon bare er oppgitt på én side.
export function productDifferences(noProduct, seProduct) {
  const no = tekst(noProduct);
  const se = tekst(seProduct);
  const ut = [];

  const noTilstand = TILSTAND.find((t) => har(no, t.ord))?.key || null;
  const seTilstand = TILSTAND.find((t) => har(se, t.ord))?.key || null;
  if (noTilstand && seTilstand && noTilstand !== seTilstand) {
    ut.push({
      key: "tilstand",
      tekst: `Norsk er ${noTilstand}, svensk er ${seTilstand}`,
    });
  }

  const noBearbeiding = BEARBEIDING.filter((b) => har(no, b.ord)).map((b) => b.key);
  const seBearbeiding = BEARBEIDING.filter((b) => har(se, b.ord)).map((b) => b.key);
  if (
    noBearbeiding.length &&
    seBearbeiding.length &&
    noBearbeiding.join() !== seBearbeiding.join()
  ) {
    ut.push({
      key: "bearbeiding",
      tekst: `Norsk er ${noBearbeiding.join(" og ")}, svensk er ${seBearbeiding.join(" og ")}`,
    });
  }

  const noOkologisk = har(no, OKOLOGISK);
  const seOkologisk = har(se, OKOLOGISK);
  if (noOkologisk !== seOkologisk) {
    ut.push({
      key: "okologisk",
      tekst: noOkologisk
        ? "Norsk er økologisk, svensk er ikke merket økologisk"
        : "Svensk er økologisk, norsk er ikke merket økologisk",
    });
  }

  // Reviewed production pairs, not inferred from generic names. These are
  // materially different products and should not be promoted as like-for-like.
  const reviewed = reviewedMeatDifference(noProduct, seProduct);
  if (reviewed) ut.push({ key: "reviewed-meat-difference", tekst: reviewed });
  const quality = reviewedQualityDifference(noProduct, seProduct);
  if (quality && !ut.some(d => d.key === quality.key)) ut.push(quality);
  return ut;
}

export function reviewedMeatDifference(noProduct, seProduct) {
  const no = noProduct?.id;
  const se = seProduct?.id;
  if (no === "6b129f85b287aeae9caaf91b" &&
      ["6af154576e8a94c2739bbe1a", "6af15455262933aa958af545"].includes(se))
    return "Ulik stykningsdel: norsk familieribbe med kotelettkam, svensk ribbeside uten kam.";
  if (no === "6b129f4ebea9e04792c1a944" && se === "6af15455262933aa958af546")
    return "Begge er kokt juleskinke, men svensk kjøttandel og ingredienser er ikke dokumentert.";
  return null;
}
 // Reviewed against 2026-12-11 export and the owner's live quality correction
 // receipt. Do not infer a flavour or storage state from brand/name alone.
 const QUALITY_ROWS = [
  [
    "6b1301d1946859b37afcd73b",
    "NO",
    "Potetgull Rifla salt",
    "Maarud",
    370,
    "g",
    "7050122106152"
  ],
  [
    "6add04310d48451d913300d2",
    "SE",
    "Grillchips",
    "GARANT",
    250,
    "g",
    "7311043008216"
  ],
  [
    "6b1301d63863486ed422eb8d",
    "NO",
    "Saktevoksende kyllingfilet",
    "Eng Fugl",
    1100,
    "g",
    ""
  ],
  [
    "6add04183bc06e0c9aca4f19",
    "SE",
    "Kycklingfile",
    "Lindströms",
    900,
    "g",
    "7350004661824"
  ],
  [
    "6ae0305b1fc35792e80085c2",
    "SE",
    "Kycklingfilé 100%",
    "Lindströms",
    1800,
    "g",
    "7350004662647"
  ]
];
 function qualityIdentity(p, index) {
   const r = QUALITY_ROWS[index];
   return p?.id === r[0] && p.country === r[1] &&
     p.name === r[2] && p.brand === r[3] && Number(p.quantity) === r[4] &&
     p.unit === r[5] && String(p.barcode ?? "").trim() === r[6] &&
     !String(p.variant_description ?? "").trim() &&
     !p.is_demo && !p.is_sample && !p.package_uncertain && !p.is_variant_group;
 }
 export function reviewedQualityDifference(no, se) {
   if (qualityIdentity(no, 0) && qualityIdentity(se, 1))
     return { key: "smak", tekst: "Ulik smak: salt mot grillkrydder" };
   if (qualityIdentity(no, 2) && (qualityIdentity(se, 3) || qualityIdentity(se, 4)))
     return { key: "tilstand", tekst: "Norsk er fersk, svensk er fryst" };
   return null;
 }
