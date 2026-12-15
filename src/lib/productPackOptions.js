import { priceInfo, reservePrice, packageText, formatKr } from "./pricing.js";
import { sidePriceView } from "./productSideView.js";
import { differences, resolveRelation, withoutBrandDifference } from "./comparisonPreview.js";
import { pairAssessment } from "./pairAssessments.js";
import { reviewedMeatDifference, reviewedQualityDifference } from "./productDifferences.js";

// Reuse the same price selection, comparison status and SKU identity as the
// main panel. Alternatives are informational; opening a SKU is explicit.
export function productPackOptions(product, ranked, rate) {
  if (!product || ranked.length < 2) return [];
  return ranked.slice(1).map(({ other, match, counterpartPrices, comparison, otherPackages }) => {
    const country = other.country;
    const info = priceInfo(counterpartPrices, country, { packages: otherPackages ?? 1, rate });
    const reserve = info.obs ? null : reservePrice(counterpartPrices, country);
    const view = sidePriceView({
      label: country === "SE" ? "🇸🇪 Sverige" : "🇳🇴 Norge",
      country, info, reserve, product: other, rate,
    });
    const no = product.country === "NO" ? product : other;
    const se = product.country === "SE" ? product : other;
    const relation = resolveRelation(pairAssessment(match.id), no, se);
    const comparable = ["ok", "guided"].includes(comparison.status) && comparison.unit;
    const status = comparison.status === "ok" ? "Bekreftet sammenligning"
      : comparison.status === "guided" ? "Veiledende – ikke bekreftet"
      : comparison.status === "demo" ? "Eksempeldata – ikke ekte priser"
      : comparison.status === "incompatible" ? "Ulike måleenheter"
      : "Ingen beregnet besparelse";
    const title = [other.brand, other.name].filter(Boolean).join(" ");
    const total = comparable && !other.sold_by_weight && Number.isInteger(otherPackages) &&
      otherPackages > 0 && info.nok != null &&
      info.parts.length > 0 && info.parts.every(({ obs }) => ["package", "bundle"].includes(obs.price_basis))
      ? `${country === "SE" ? "ca. " : ""}${formatKr(info.nok * otherPackages)} for ${otherPackages} ${otherPackages === 1 ? "pakke" : "pakker"}`
      : null;
    return {
      id: other.id, title, pack: packageText(other) || "Pakning ikke dokumentert",
      view, status, comparable: Boolean(comparable), total,
      relation: relation.label, differences: [...withoutBrandDifference(differences(no, se)), reviewedMeatDifference(no, se), reviewedQualityDifference(no, se)?.tekst].filter(Boolean),
    };
  });
}
