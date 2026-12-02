import { categoryFor } from "../../base44/shared/catalogPolicy.js";
const ICON_GROUPS = [
  [/kjøtt|kjott|kjött|kött|meat|biff|svin|kylling|bacon|farse|deig|chark/, "meat"],
  [/ost|meieri|dairy|melk|brie|fløte/, "dairy"],
  [/pasta|saus|skafferi|pantry|gryn|hermetikk|middagstilbehør/, "pantry"],
  [/frukt|grønt|gront|grønnsak|produce/, "produce"],
];

// Kategoriikon som reserve når varen ikke har bilde.
export function productIconGroup(product) {
  if (categoryFor(product) === "baby") return "baby";
  const text = `${product?.category || ""} ${product?.name || ""}`.toLowerCase();
  const hit = ICON_GROUPS.find(([pattern]) => pattern.test(text));
  return hit ? hit[1] : "other";
}