// Fordeler nøyaktig de samme radene som swedishEstimate. Ingen ny prisberegning.
// Alle prisledd må være dokumentert fysisk butikkpris for å havne i butikkgruppen.
export function swedishPriceBreakdown(rows) {
  const buckets = [
    { key: "store", label: "Dokumenterte butikkpriser", count: 0, amount: 0 },
    { key: "online", label: "Nettpriser", count: 0, amount: 0 },
    { key: "reference", label: "Kjedereferanser / øvrige priser", count: 0, amount: 0 },
  ];
  for (const row of rows || []) {
    if (row.seCost == null || row.seInfo?.demo) continue;
    const info = row.seInfo;
    const parts = info?.parts?.length
      ? info.parts.map((part) => part.obs)
      : [info?.obs];
    const store = parts.every((obs) => obs?.channel === "store" && obs.location_verified === true);
    const online = parts.every((obs) => obs?.channel === "online");
    const bucket = buckets[store ? 0 : online ? 1 : 2];
    bucket.count += 1;
    bucket.amount += row.seCost;
  }
  return buckets.filter((bucket) => bucket.count > 0);
}
