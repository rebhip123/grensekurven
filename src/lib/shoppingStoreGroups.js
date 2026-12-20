// Organize the already calculated rows; no new price choice or persistence.
// A physical-store group requires the same verified store on every price part.
// Personal Swedish prices without verified store affiliation are kept separate.
export function shoppingStoreGroups(rows = []) {
  const stores = new Map();
  const other = {
    personal: { key: "personal", label: "Egne svenske priser (ikke butikkbekreftet)", rows: [] },
    online: { key: "online", label: "Svenske nettpriser", rows: [] },
    reference: { key: "reference", label: "Butikksted ikke bekreftet", rows: [] },
    missing: { key: "missing", label: "Mangler brukbar svensk pris", rows: [] },
    demo: { key: "demo", label: "Eksempelvarer", rows: [] },
  };
  for (const row of rows) {
    const info = row.seInfo;
    if (info?.demo) { other.demo.rows.push(row); continue; }
    if (row.seSekCost == null && (row.seCost == null || !Number.isFinite(row.seCost))) {
      other.missing.rows.push(row); continue;
    }
    const parts = info?.parts?.length ? info.parts.map(p => p.obs) : [info?.obs];
    if (row.personalSe || parts.some(o => o?.source === "personal")) {
      other.personal.rows.push(row); continue;
    }
    const first = parts[0];
    const id = first?.store_id;
    const name = first?.store_name?.trim();
    if (id && name && parts.every(o => o?.store_country === "SE" &&
      o.channel === "store" && o.location_verified === true && o.store_id === id)) {
      if (!stores.has(id)) stores.set(id, { key: "store:" + id, label: name, rows: [] });
      stores.get(id).rows.push(row);
    } else if (parts.every(o => o?.store_country === "SE" && o.channel === "online")) {
      other.online.rows.push(row);
    } else {
      other.reference.rows.push(row);
    }
  }
  return [...stores.values(), ...Object.values(other)].filter(g => g.rows.length);
}
