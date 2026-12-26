import { formatAmount, formatKr, packageText, reservePrice, unitFamily } from "./pricing.js";
import { priceListAmount, sidePriceView } from "./productSideView.js";

// Antall pakker som faktisk må kjøpes, i klartekst: «for 2 pakker (800 g)».
function outlayNote(packages, amount) {
  if (Number.isInteger(packages) && packages > 0) {
    const count = `for ${packages} ${packages === 1 ? "pakke" : "pakker"}`;
    return amount ? `${count} (${formatAmount(amount)})` : count;
  }
  return amount ? `for ${formatAmount(amount)}` : null;
}

// Én side av varen, bygget på de samme prisetikettene som resten av appen.
// Utlegget gjelder de hele pakkene du må kjøpe; sammenligningen gjelder nøyaktig
// den mengden du har valgt. En pris uten brukbart grunnlag vises med sin egen
// valuta og blir aldri en sum.
function sideView(view, options) {
  const {
    approximate,
    cost,
    packages,
    amount,
    reference,
    selectedText,
    extraNote,
    productNote,
    personal,
    personalLabel,
    packageLine,
  } = options;
  const prefix = approximate ? "ca. " : "";
  const outlayText = cost != null ? `${prefix}${formatKr(cost)}` : null;
  const referenceText = reference != null ? `${prefix}${formatKr(reference)}` : null;
  return {
    available: view.available,
    emptyNote: view.emptyNote,
    unitText: view.unitText,
    outlayText,
    outlayNote: outlayText ? outlayNote(packages, amount) : null,
    outlayPackages: outlayText && Number.isInteger(packages) && packages > 0 ? packages : null,
    original: view.original,
    referenceText,
    referenceNote: referenceText ? `for ${selectedText}` : null,
    priceText: view.available ? view.amountText : null,
    priceSuffix: view.amountSuffix || "",
    // Pakkeprisen i prisens egen valuta, med samme etikett som prislisten.
    // Vises når utlegget gjelder flere pakker, slik at grunnlaget ikke forsvinner.
    packageLine: packageLine || null,
    // En egenregistrert pris er bare brukerens egen referanse.
    sourceLine: personal
      ? personalLabel || "Din norske referansepris – bare din liste"
      : view.sourceLine,
    dateLine: view.dateLine,
    priceTypeLine: view.priceTypeLine,
    notice: view.notice,
    statusText: view.statusText,
    conditions: view.conditions || [],
    alternative: view.alternative,
    basisNote: view.basisNote,
    foreignNote: view.foreignNote,
    noNokNote: view.noNokNote,
    extraNote,
    productNote,
  };
}

// Navnet på varen på den andre siden. Varens eget navn gjentas aldri.
function sideProductNote(product, itemProduct, personal) {
  if (personal) return "Din egen pris for samme pakke";
  if (!product) return "Ingen godkjent motpart";
  if (product.id === itemProduct?.id) return null;
  return [product.name, packageText(product)].filter(Boolean).join(" · ");
}

function missingReason(row) {
  if (!row.noProduct && !row.seProduct)
    return "Ingen godkjent motpart, så det finnes ingenting å sammenligne med.";
  if (!row.noProduct) return "Norsk motpart mangler, så ingen besparelse beregnes.";
  if (!row.seProduct) return "Svensk motpart mangler, så ingen besparelse beregnes.";
  const causes = row.cmp?.cause || [];
  if (causes.includes("rate") && causes.includes("price"))
    return "Verken prisen eller valutakursen kan brukes til en beregning.";
  if (causes.includes("rate"))
    return "Valutakursen kan ikke brukes, så svensk pris er ikke omregnet.";
  if (!row.noInfo?.obs) return "Norsk pris mangler for valgt mengde.";
  if (!row.seInfo?.obs) return "Svensk pris mangler for valgt mengde.";
  return "Prisforskjellen kan ikke beregnes for denne varen.";
}

// Forskjellen for den valgte mengden, i samme retning som enhetsprisen.
// Prosenten hører til hovedlinjen: den har norsk enhetspris som grunnlag, og
// når Norge er billigst betyr den at Sverige er dyrere – ikke at beløpet under
// er en andel. Underlinjen sier derfor bare beløp og retning.
function amountNote(row) {
  if (row.savingSame == null || !row.selectedAmount) return null;
  const amount = formatAmount(row.selectedAmount);
  if (Math.abs(row.savingSame) < 0.005) return `Samme pris for ${amount}.`;
  const cheaper = row.savingSame > 0 ? "Sverige" : "Norge";
  const prefix = row.cmp?.status === "guided" ? "Veiledende: " : "";
  return `${prefix}${formatKr(Math.abs(row.savingSame))} lavere for ${amount} i ${cheaper}.`;
}

// Én tydelig prisforskjell per vare. Retningen kommer fra sammenligningen, og
// lik pris sies rett ut.
function diffView(row) {
  const cmp = row.cmp || {};
  if (cmp.status === "incompatible")
    return {
      tone: "neutral",
      text: "Kan ikke sammenlignes",
      note: `Måleenhetene er ulike (${cmp.unit} mot ${cmp.otherUnit}), så ingen prisforskjell beregnes.`,
    };
  if (cmp.status === "missing")
    return {
      tone: "neutral",
      text: "Ingen prisforskjell beregnet",
      note: missingReason(row),
    };
  const tone =
    cmp.status === "demo" ? "demo" : cmp.status === "guided" ? "guided" : "confirmed";
  // Den kompakte listen viser bare retning, prosent og sammenligningsenhet.
  // Eksakt kr-forskjell og valgt mengde er fortsatt i prisdetaljene.
  const pct = Math.abs(cmp.savingPct);
  const comparablePct = tone === "confirmed" && !cmp.sameUnitPrice && Number.isFinite(pct) && pct > 0 && cmp.unit;
  const compactText = comparablePct && cmp.savingKr > 0
    ? `Ca. ${pct} % lavere per ${cmp.unit} i Sverige`
    : comparablePct && cmp.savingKr < 0
      ? `Sverige ca. ${pct} % dyrere per ${cmp.unit}`
      : row.unitDiff || "Prisforskjellen kan ikke beregnes";
  return {
    tone,
    text: row.unitDiff || "Prisforskjellen kan ikke beregnes",
    compactText,
    cheaperInSweden: cmp.savingKr > 0,
    note: amountNote(row),
  };
}

export function shoppingRowView(row, { obsByProduct = {}, rate = null } = {}) {
  const item = row.item;
  const product = row.product;
  const noReserve = row.noInfo?.obs
    ? null
    : reservePrice(obsByProduct[row.noProduct?.id] || [], "NO");
  const seReserve = row.seInfo?.obs
    ? null
    : reservePrice(obsByProduct[row.seProduct?.id] || [], "SE");
  const no = sidePriceView({
    label: "🇳🇴 Norge",
    country: "NO",
    info: row.noInfo,
    reserve: noReserve,
    product: row.noProduct,
    rate,
  });
  const se = sidePriceView({
    label: "🇸🇪 Sverige",
    country: "SE",
    info: row.seInfo,
    reserve: seReserve,
    product: row.seProduct,
    rate,
  });
  const selectedText = row.selectedAmount ? formatAmount(row.selectedAmount) : null;
  const noObs = row.noInfo?.obs || noReserve;
  return {
    id: item.id,
    product,
    name: product?.name || "Ukjent vare",
    brand: product?.brand || null,
    packageLabel: packageText(product),
    selectedText,
    mode: row.mode,
    quantity: item.quantity,
    no: sideView(no, {
      approximate: false,
      cost: row.noCost,
      packages: row.noPackages,
      amount: row.noAmount,
      reference: row.noReferenceCost,
      selectedText,
      extraNote: row.noExtraNote,
      productNote: sideProductNote(row.noProduct, product, row.personal),
      personal: row.personal,
      packageLine:
        Number(row.noPackages) > 1 && noObs
          ? priceListAmount(noObs, row.noProduct)
          : null,
    }),
    se: {
      ...sideView(se, {
        approximate: row.seInfo?.nok != null,
        cost: row.seCost,
        packages: row.sePackages,
        amount: row.seAmount,
        reference: row.seReferenceCost,
        selectedText,
        extraNote: row.extraNote,
        productNote: sideProductNote(row.seProduct, product, row.personalSe),
        personal: row.personalSe,
        personalLabel: "Din svenske pris – bare din liste",
      }),
      sekOutlay: row.seSekCost,
      hasUnknownDeposit: Boolean(row.seHasUnknownDeposit),
    },
    diff: diffView(row),
    // En medlemspris vises, men er aldri en del av totalsummen.
    memberNote:
      row.noInfo?.member || row.seInfo?.member
        ? "Medlemspris finnes for denne varen (app-/medlemspris) og inngår ikke i totalsummen."
        : null,
    personal: Boolean(row.personal),
    personalSe: Boolean(row.personalSe),
    hasCatalogDeposit: Boolean(row.hasCatalogDeposit),
    seHasUnknownDeposit: Boolean(row.seHasUnknownDeposit),
    ownPriceUnitLabel: product?.sold_by_weight
      ? unitFamily(product.unit) === "l"
        ? "liter"
        : "kg"
      : unitFamily(product?.unit) === "stk" && Number(product?.quantity) === 1
        ? "stk."
        : "pakke",
    canRecordOwnPrice:
      product?.country === "SE" && !product.is_variant_group && product.quantity > 0,
    canRecordOwnSePrice:
      Boolean(product) && !product.is_variant_group && product.quantity > 0,
  };
}

// Hvor mange varer som faktisk inngår i hver sum, og hvor mange som mangler
// grunnlag. Bare telling – summeringen er uendret.
export function shoppingCoverage(rows) {
  const list = rows || [];
  return {
    total: list.length,
    withoutSwedishPrice: list.filter((row) => row.seSekCost == null && row.seCost == null).length,
    // Eksempelpriser har en svensk pris, men inngår aldri i prisoverslaget.
    // De telles for seg, slik at forklaringen beskriver samme utvalg som beløpet.
    demoSwedish: list.filter((row) => row.seCost != null && row.seInfo?.demo).length,
    withoutComparison: list.filter(
      (row) => row.noReferenceCost == null || row.seReferenceCost == null,
    ).length,
  };
}
// Keep terms affecting the amount payable visible in a short form. Unknown
// conditions are explicitly flagged; the original wording is in the details.
export function compactShoppingTerms(side) {
  const terms = (side.conditions || []).map(term => {
    const max = term.match(/^Maks (\d+) pakker/);
    if (max) return `Maks ${max[1]} pk.`;
    if (/^Krever butikkens app\/medlemskap/.test(term)) return "Krever medlemskap/app";
    if (/^Kjøp \d+ pakker/.test(term)) return term;
    if (/^Pant kommer i tillegg$/i.test(term)) return "Pant i tillegg";
    return "Se vilkår";
  });
  return [...new Set([side.priceTypeLine, ...terms].filter(Boolean))].join(" · ");
}

