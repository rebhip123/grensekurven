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
    ord: ["fryst", "frossen", "frosen", "dypfryst", "frysta", "frusen", "djupfryst"],
  },
  { key: "fersk", ord: ["fersk", "ferskt", "ferska", "farsk"] },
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