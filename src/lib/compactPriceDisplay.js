// Presentation only: never feed rounded numbers back into price or savings logic.
// Preserve precise SEK, conditions, unknown text and low unit prices.
export function compactNokText(text, { unit = null } = {}) {
  if (typeof text !== "string") return text;
  const match = text.match(/^(?:ca\.\s*)?([0-9][0-9\s\u00a0\u202f]*,[0-9]{2})\s*(kr|NOK)$/i);
  if (!match) return text;
  const n = Number(match[1].replace(/\s/g,"").replace(",","."));
  if (!Number.isFinite(n) || n < 10 || unit==="l" || unit==="stk") return text;
  return "ca. "+Math.round(n).toLocaleString("nb-NO")+" "+match[2];
}
export function compactUnitNok(value, unit, approximate=false) {
  if (value==null || !Number.isFinite(Number(value))) return "–";
  const amount=Number(value).toLocaleString("nb-NO",{minimumFractionDigits:2,maximumFractionDigits:2})+" kr";
  return compactNokText((approximate?"ca. ":"")+amount,{unit})+"/"+unit;
}
