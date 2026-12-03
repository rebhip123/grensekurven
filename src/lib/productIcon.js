const ICON_GROUPS = [
  [/barneprodukter|barnprodukter|baby|pampers|libero|bleie|blöj|mjölkersättning|morsmelkerstatning|combiotik|välling/, "baby"],
  [/kjøtt|kjott|kjött|kött|meat|biff|svin|kylling|bacon|farse|deig|chark/, "meat"],
  [/ost|meieri|dairy|melk|brie|fløte/, "dairy"],
  [/pasta|saus|skafferi|pantry|gryn|hermetikk|middagstilbehør/, "pantry"],
  [/frukt|grønt|gront|grønnsak|produce/, "produce"],
];

// Kategoriikon som reserve når varen ikke har bilde.
export function productIconGroup(product) {
  const text = `${product?.category || ""} ${product?.name || ""}`.toLowerCase();
  const hit = ICON_GROUPS.find(([pattern]) => pattern.test(text));
  return hit ? hit[1] : "other";
}