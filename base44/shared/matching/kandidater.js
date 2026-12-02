// Kandidatmotoren: finner inntil tre svenske motparter per norsk vare.
//
// Dette er forslag, ikke godkjente prissammenligninger. Motoren ser bare på
// produkttekst, merke, variant og pakningsstørrelse – aldri pris, prisforskjell
// eller valutakurs. Rekkefølgen styres av hvor godt dokumentert likheten er, ikke
// av hvor stor besparelsen ville blitt. Pris-, mengde- og valutavaktene i
// pricePolicy.js og pricing.js er urørt.
//
// Eksisterende koblinger (approved, pending eller rejected) foreslås aldri på
// nytt; de rapporteres med sin status i `alleredeKoblet`.

import { lesProdukt } from "./egenskaper.js";
import { beskrivStorrelse } from "./tekst.js";

const RANG = { identisk: 0, tilsvarende: 1, usikker: 2 };

// Egenskaper som må være oppgitt på begge sider for at paret kan kalles
// «tilsvarende». Er én side ukjent, blir forslaget usikkert og må vurderes.
const KRITISK = new Set(["etterslep", "tilstand", "smak", "fiskart"]);

const EGENSKAP = {
  kjottslag: "kjøttslag",
  fiskart: "fiskart",
  melkeklasse: "melkeklasse",
  smak: "smak",
  prosess: "bearbeiding",
  tilstand: "fersk/fryst",
  etterslep: "variant",
};

function overlapp(a, b) {
  return a.filter((verdi) => b.includes(verdi));
}

function motstrid(a, b) {
  return a.length > 0 && b.length > 0 && overlapp(a, b).length === 0;
}

function likhet(a, b) {
  const A = new Set(a);
  const B = new Set(b);
  if (!A.size || !B.size) return 0;
  const felles = a.filter((verdi) => B.has(verdi)).length;
  return felles / (A.size + B.size - felles);
}

function prosent(verdi) {
  return String(verdi).replace(".", ",");
}

// MME krever samme merke, serie, trinn og variant. Merke, serie og trinn må
// være oppgitt på begge sider. Varianten må være lik, og er den bare oppgitt på
// én side kan den ikke bekreftes – da blir det ingen kobling.
function mmeAvvik(no, se) {
  if (!no.mme || !se.mme) return "merke, serie og trinn er ikke oppgitt";
  for (const felt of ["merke", "serie", "trinn"]) {
    if (!no.mme[felt] || !se.mme[felt]) return `${felt} er ikke oppgitt`;
    if (no.mme[felt] !== se.mme[felt]) return `ulikt ${felt}`;
  }
  if (no.mme.variant && se.mme.variant && no.mme.variant !== se.mme.variant) {
    return "ulikt variant";
  }
  if (!!no.mme.variant !== !!se.mme.variant) {
    return "variant er ikke oppgitt på begge sider";
  }
  return null;
}

function sammenlign(no, se) {
  const begrunnelser = [`samme produkttype: ${no.type.etikett}`];
  const forskjeller = [];
  const mangler = [];
  const myke = [];
  // A generic cola name does not document sugar content. Keep variants apart
  // even when names, package and barcode happen to agree.
  if (no.type.key === "brus") {
    for (const [field, label] of [["brusSukker", "sukkerinnhold"], ["brusKoffein", "koffein"]]) {
      const a = no[field], b = se[field];
      if (a.length === 1 && b.length === 1 && a[0] !== b[0])
        return { konflikt: "ulikt " + label };
      if (a.length > 1 || b.length > 1 || (!!a.length !== !!b.length) ||
          (field === "brusSukker" && !a.length && !b.length && no.strekkode !== se.strekkode) ||
          (field === "brusSukker" && !a.length && !b.length && !no.strekkode)) {
        mangler.push(label + " er ikke entydig dokumentert på begge sider");
        myke.push(label);
      }
    }
  }
  let poeng = 40;

  // Produktområde før ingrediens: et barnemåltid er ikke en råvare, og dyrefôr
  // er ikke menneskemat – uansett hvor mange ingrediensord navnene deler.
  if (no.malgruppe !== se.malgruppe) return { konflikt: "dyrefôr mot menneskemat" };
  if (no.sammensatt !== se.sammensatt) {
    return { konflikt: "sammensatt måltid mot enkel vare" };
  }

  // Harde konflikter: samme type er ikke nok når en vesentlig egenskap kolliderer.
  if (motstrid(no.kjottslag, se.kjottslag)) return { konflikt: "ulikt kjøttslag" };
  if (motstrid(no.fiskart, se.fiskart)) return { konflikt: "ulik fiskart" };
  if (motstrid(no.melkeklasse, se.melkeklasse)) return { konflikt: "ulik melkeklasse" };
  // Laktosefri og melkefri er ikke det samme: en laktosefri vare kan inneholde
  // melk. Bare når begge sidene sier det samme kan de være samme vare.
  if (
    (no.kosthold.includes("melkefri") &&
      se.kosthold.includes("laktosefri") &&
      !se.kosthold.includes("melkefri")) ||
    (se.kosthold.includes("melkefri") &&
      no.kosthold.includes("laktosefri") &&
      !no.kosthold.includes("melkefri"))
  ) {
    return { konflikt: "melkefri mot laktosefri" };
  }
  // Vegetar- eller vegans bacon er ikke svinebacon.
  if (no.plantebasert !== se.plantebasert) {
    return {
      konflikt: no.plantebasert ? "vegetarisk mot animalsk" : "animalsk mot vegetarisk",
    };
  }
  if (motstrid(no.smak, se.smak)) return { konflikt: "ulik smak" };
  if (motstrid(no.etterslep, se.etterslep)) return { konflikt: "ulik variant" };

  const revet = ["revet", "hel"].map((nokkel) => [
    no.prosess.includes(nokkel),
    se.prosess.includes(nokkel),
  ]);
  if ((revet[0][0] && revet[1][1]) || (revet[1][0] && revet[0][1])) {
    return { konflikt: "revet mot hel" };
  }
  if (
    (no.tilstand.includes("fryst") && se.tilstand.includes("fersk")) ||
    (se.tilstand.includes("fryst") && no.tilstand.includes("fersk"))
  ) {
    return { konflikt: "fersk mot fryst" };
  }

  for (const [nokkel, etikett] of Object.entries(EGENSKAP)) {
    const a = no[nokkel];
    const b = se[nokkel];
    if (a.length && b.length) {
      const felles = overlapp(a, b);
      // Smak må stemme helt. Én felles smak er ikke nok: «bjørnebær og vanilje»
      // deler vanilje med ren vanilje, men er ikke samme vare. Da skal hele
      // forskjellen stå i `forskjeller` i stedet for en bekreftet likhet.
      const delvis =
        nokkel === "smak"
          ? [...a.filter((v) => !b.includes(v)), ...b.filter((v) => !a.includes(v))]
          : [];
      if (felles.length && !delvis.length) {
        begrunnelser.push(`samme ${etikett}: ${felles.join(", ")}`);
        poeng += nokkel === "prosess" || nokkel === "tilstand" ? 4 : 6;
      }
      // Bearbeiding kan være delvis lik: begge er kokt, men bare den ene er
      // strimlet. Det er en forskjell, ikke en bekreftet likhet.
      const ekstra =
        nokkel === "prosess"
          ? [...a.filter((v) => !b.includes(v)), ...b.filter((v) => !a.includes(v))]
          : delvis;
      if (ekstra.length) {
        forskjeller.push(`ulik ${etikett}: ${a.join(", ")} mot ${b.join(", ")}`);
        myke.push(etikett);
      } else if (!felles.length) {
        forskjeller.push(`ulik ${etikett}: ${a.join(", ")} mot ${b.join(", ")}`);
        myke.push(etikett);
      }
    } else if (a.length || b.length) {
      mangler.push(`${etikett} er bare oppgitt for ${a.length ? "norsk" : "svensk"} vare`);
      // Variant, tilstand, smak og fiskart avgjør om det er samme vare. Er de
      // bare oppgitt på én side, kan likheten ikke bekreftes: da blir forslaget
      // usikkert og må vurderes, aldri dokumentert tilsvarende. Det gjelder
      // blant annet bacon uten oppgitt smak mot krydret bacon.
      if (KRITISK.has(nokkel)) myke.push(etikett);
      // Bearbeiding som endrer formen på varen (strimlet, terninger) kan heller
      // ikke bekreftes når bare én side nevner den.
      if (nokkel === "prosess" && [...a, ...b].some((verdi) => verdi === "strimlet" || verdi === "terninger" || verdi === "biter")) {
        myke.push(etikett);
      }
    }
  }

  if (no.plantebasert && se.plantebasert) {
    begrunnelser.push("begge er plantebaserte");
    poeng += 3;
  }

  if (no.kosthold.join() === se.kosthold.join()) {
    if (no.kosthold.length) {
      begrunnelser.push(`samme kosthold: ${no.kosthold.join(", ")}`);
      poeng += 3;
    }
  } else if (no.kosthold.length || se.kosthold.length) {
    forskjeller.push(
      `ulikt kosthold: ${no.kosthold.join(", ") || "ikke oppgitt"} mot ${se.kosthold.join(", ") || "ikke oppgitt"}`,
    );
    myke.push("kosthold");
  }

  if (no.fett != null && se.fett != null) {
    const avvik = Math.abs(no.fett - se.fett);
    if (avvik < 0.05) {
      begrunnelser.push(`samme fettinnhold: ${prosent(no.fett)} %`);
      poeng += 3;
    } else {
      forskjeller.push(
        `fettinnhold: ${prosent(no.fett)} % mot ${prosent(se.fett)} %`,
      );
      if (avvik >= 5) myke.push("fettinnhold");
    }
  } else if (no.fett != null || se.fett != null) {
    mangler.push(
      `fettinnhold er bare oppgitt for ${no.fett != null ? "norsk" : "svensk"} vare`,
    );
  }

  if (no.merke && se.merke && no.merke === se.merke) {
    begrunnelser.push(`samme merke: ${no.merke}`);
    poeng += 4;
  } else if (no.merke && se.merke) {
    forskjeller.push(`ulikt merke: ${no.merke} mot ${se.merke}`);
  }

  const forhold = se.storrelse.basis / no.storrelse.basis;
  if (Math.abs(forhold - 1) < 0.02) {
    begrunnelser.push(`samme pakningsstørrelse: ${beskrivStorrelse(no.storrelse)}`);
    poeng += 6;
  } else {
    const storst = forhold >= 1 ? forhold : 1 / forhold;
    forskjeller.push(
      `ulik pakningsstørrelse: ${beskrivStorrelse(no.storrelse)} mot ${beskrivStorrelse(se.storrelse)} (${storst.toFixed(2).replace(".", ",")}×)`,
    );
    poeng += Math.max(0, Math.round(6 - Math.abs(Math.log2(forhold)) * 4));
  }

  const navnelikhet = likhet(no.navneord, se.navneord);
  poeng += Math.round(navnelikhet * 8);
  if (navnelikhet >= 0.6) begrunnelser.push("navnene ligner");

  for (const nokkel of no.ukjente) {
    mangler.push(`${EGENSKAP[nokkel] || nokkel} er ikke oppgitt for norsk vare`);
  }
  for (const nokkel of se.ukjente) {
    mangler.push(`${EGENSKAP[nokkel] || nokkel} er ikke oppgitt for svensk vare`);
  }
  if (no.storrelse.kilde === "navn") {
    mangler.push("norsk pakningsstørrelse er lest fra navnet, ikke fra felt");
  }
  if (se.storrelse.kilde === "navn") {
    mangler.push("svensk pakningsstørrelse er lest fra navnet, ikke fra felt");
  }

  let relasjon = "tilsvarende";
  // Et tilbud som dekker flere varianter er ikke én dokumentert vare.
  if (no.variantgruppe || se.variantgruppe) {
    mangler.push("tilbudet dekker flere varianter og er ikke én vare");
    myke.push("variantgruppe");
  }
  if (no.type.key === "mme" && !no.mme?.variant) {
    mangler.push("variant er ikke oppgitt for noen av varene");
    myke.push("MME-variant");
  }
  if (no.ukjente.length || se.ukjente.length || myke.length) relasjon = "usikker";
  // Lik strekkode er et sterkt signal, men overstyrer ikke motstridende
  // opplysninger: er noe ugjenkalt eller ulikt dokumentert, må paret
  // kontrolleres av et menneske i stedet for å kalles identisk.
  // Lik strekkode er et sterkt signal, men bare når ingenting er dokumentert
  // forskjellig. Ethvert avvik i fettinnhold, pakningsstørrelse eller merke
  // betyr at det ikke er samme vare – to prosentpoeng fett er ingen
  // identitetsgrense. Da blir paret usikkert med avvikene oppgitt.
  if (no.strekkode && se.strekkode && no.strekkode === se.strekkode) {
    if (relasjon === "tilsvarende" && !forskjeller.length) {
      relasjon = "identisk";
      begrunnelser.unshift(`samme strekkode: ${no.strekkode}`);
    } else {
      relasjon = "usikker";
      const avvik = forskjeller.length ? ` (${forskjeller.join("; ")})` : "";
      mangler.push(
        `samme strekkode (${no.strekkode}), men opplysningene spriker${avvik} – må kontrolleres`,
      );
    }
  }

  return {
    relasjon,
    poeng,
    begrunnelser,
    forskjeller,
    mangler: [...new Set(mangler)],
  };
}

function noekkel(se) {
  return [se.merke, se.navn, se.storrelse.mengde, se.storrelse.enhet]
    .join("|")
    .toLowerCase();
}

function tommeGrunner(utfall) {
  const grunner = [];
  if (!utfall.vurdert) {
    const koblet = utfall.forkastet["allerede koblet"] || 0;
    grunner.push(
      koblet
        ? `alle ${koblet} aktuelle motparter er allerede koblet`
        : "ingen svensk vare av samme produkttype ble vurdert",
    );
  }
  const topp = Object.entries(utfall.forkastet)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([grunn, antall]) => `${grunn} (${antall})`);
  if (topp.length) grunner.push(`forkastet: ${topp.join(", ")}`);
  return grunner;
}

export function finnKandidater({ norsk, svenske = [], koblinger = [], maks = 3 } = {}) {
  const no = lesProdukt(norsk);
  const kobletTil = new Map();
  for (const kobling of koblinger) {
    if (kobling.no_product_id === no.id) {
      kobletTil.set(kobling.se_product_id, kobling.status || "ukjent");
    }
  }
  const utfall = {
    noId: no.id,
    noNavn: no.navn,
    type: no.type?.etikett || null,
    storrelse: beskrivStorrelse(no.storrelse),
    status: "",
    grunn: [],
    forslag: [],
    alleredeKoblet: [],
    vurdert: 0,
    forkastet: {},
  };
  for (const [seId, status] of kobletTil) {
    utfall.alleredeKoblet.push({ seId, status });
  }
  if (!no.type) {
    return {
      ...utfall,
      status: "utilstrekkelig",
      grunn: ["produkttypen er ikke gjenkjent i ordlisten"],
    };
  }
  if (no.storrelse.ukjent) {
    return {
      ...utfall,
      status: "utilstrekkelig",
      grunn: [no.storrelse.grunn],
    };
  }

  const forkast = (grunn) => {
    utfall.forkastet[grunn] = (utfall.forkastet[grunn] || 0) + 1;
  };
  const unike = new Map();
  for (const svensk of svenske) {
    const se = lesProdukt(svensk);
    if (!se.type || se.type.key !== no.type.key) {
      forkast("annen produkttype");
      continue;
    }
    if (kobletTil.has(se.id)) {
      forkast("allerede koblet");
      continue;
    }
    if (no.type.key === "mme") {
      const avvik = mmeAvvik(no, se);
      if (avvik) {
        forkast(`MME: ${avvik}`);
        continue;
      }
    }
    if (se.storrelse.ukjent) {
      forkast("ukjent pakning");
      continue;
    }
    if (se.storrelse.familie !== no.storrelse.familie) {
      forkast("ulik enhet (vekt/volum/stk)");
      continue;
    }
    utfall.vurdert += 1;
    const dom = sammenlign(no, se);
    if (dom.konflikt) {
      forkast(dom.konflikt);
      continue;
    }
    const kandidat = {
      seId: se.id,
      seNavn: se.navn,
      relasjon: dom.relasjon,
      poeng: dom.poeng,
      begrunnelser: dom.begrunnelser,
      forskjeller: dom.forskjeller,
      dokumentasjonsmangler: dom.mangler,
      storrelse: {
        norsk: beskrivStorrelse(no.storrelse),
        svensk: beskrivStorrelse(se.storrelse),
      },
    };
    const nokkel = noekkel(se);
    const eksisterende = unike.get(nokkel);
    if (!eksisterende || kandidat.poeng > eksisterende.poeng) {
      unike.set(nokkel, kandidat);
    }
  }

  utfall.forslag = [...unike.values()]
    .sort(
      (a, b) =>
        RANG[a.relasjon] - RANG[b.relasjon] ||
        b.poeng - a.poeng ||
        a.seNavn.localeCompare(b.seNavn, "nb"),
    )
    .slice(0, maks);

  if (utfall.forslag.length) {
    utfall.status = "forslag";
  } else {
    utfall.status = "uten-forslag";
    utfall.grunn = tommeGrunner(utfall);
  }
  return utfall;
}