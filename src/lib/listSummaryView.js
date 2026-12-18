// Én kilde for teksten som viser prisforskjellen for den valgte mengden og hvor
// mange varer som faktisk inngår. Forsiden og handlelisten bruker samme bygger,
// så de kan aldri vise ulike tall for samme rådata. Summeringen selv gjøres av
// savingTotals – her formuleres bare resultatet.
const EQUAL_LIMIT = 0.005;

// Beløp i NOK med norsk desimalskilletegn. Fortegnet er en retning, ikke et
// beløp, og tas derfor bort: retningen sies med ord.
export function nokText(value) {
  // Manglende beløp er ikke null kroner: det skal ikke skrives som et beløp.
  if (value == null || value === "") return null;
  const amount = Math.abs(Number(value));
  if (!Number.isFinite(amount)) return null;
  return `${amount.toLocaleString("nb-NO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} NOK`;
}

export function comparisonView({ saving, count = 0, total = 0 } = {}) {
  const compared = Number(count) || 0;
  const rows = Number(total) || 0;
  // Antallet kommer fra savingTotals, ikke fra svensk prisdekning: det er
  // antallet varer som faktisk ligger bak prisforskjellen.
  const coverage = `${compared} av ${rows} ${
    rows === 1 ? "vare inngår" : "varer inngår"
  } i sammenligningen`;

  const value = saving == null ? null : Number(saving);
  const hasBasis = compared > 0 && value != null && Number.isFinite(value);
  // Manglende grunnlag er ikke en prisforskjell på null: da vises ingen sum.
  if (!hasBasis)
    return {
      hasBasis: false,
      equal: false,
      amount: null,
      headline: "Prisforskjellen kan ikke beregnes ennå",
      coverage,
    };

  if (Math.abs(value) < EQUAL_LIMIT)
    return {
      hasBasis: true,
      equal: true,
      amount: null,
      headline: "Samme pris for valgt mengde",
      coverage,
    };

  const amount = nokText(value);
  return {
    hasBasis: true,
    equal: false,
    amount,
    headline: `Ca. ${amount} lavere i ${value > 0 ? "Sverige" : "Norge"}`,
    coverage,
  };
}

// The front-page shortcut uses the same exact amount and comparison basis
// as ShoppingTotals, but keeps the two tiles short on narrow screens.
export function homeListPresentation(summary) {
  const items = summary?.count || 0;
  const count = Number(summary?.compared) || 0;
  const view = comparisonView({ saving: summary?.saving, count, total: items });
  if (!items) return {
    items, countText: "", scope: "", headline: "",
    emptyText: summary?.count === null ? "Åpne handleliste" : "Lag din første handleliste",
    fullText: "",
    cheaperInSweden: false,
  };
  const countText = `${items} ${items === 1 ? "vare" : "varer"} i listen`;
  return {
    items, countText,
    scope: `${count} sammenlignet`,
    headline: !view.hasBasis ? "Prisforskjell ukjent"
      : view.equal ? "Samme pris"
      : `Ca. ${view.amount.replace(/ NOK$/, " kr")} billigere i ${summary.saving > 0 ? "Sverige" : "Norge"}`,
    fullText: `${countText}. ${view.headline}. ${view.coverage}.`,
    cheaperInSweden: view.hasBasis && !view.equal && summary.saving > 0,
  };
}
