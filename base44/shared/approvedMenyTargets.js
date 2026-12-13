// Scheduled maintenance, not product discovery. One request per existing source key.
// Never infer an identity from a name or a different store's barcode.
export function approvedMenyTargets(products, matches, checkedAt, maxProducts=30, now=Date.now()) {
  const ids = new Set(matches.filter(m=>m.status==="approved" && !m.is_demo && !m.is_sample).map(m=>m.no_product_id));
  const candidates = new Map();
  for (const p of products) {
    if (p.source!=="meny" || p.country!=="NO" || !ids.has(p.id) || p.is_demo || p.is_sample || p.is_variant_group) continue;
    const url = p.source_url;
    const m = typeof url==="string" && url.match(/^https:\/\/meny\.no\/varer\/[a-z0-9/-]+-(\d{8,14})$/);
    if (!m || p.dedup_key!==`meny:gtin:${m[1]}` || String(p.barcode||"")!==m[1]) continue;
    const ts = Date.parse(checkedAt.get(p.dedup_key)||"");
    const due = Number.isFinite(ts) && ts<=now ? ts : -Infinity;
    if (due > now-3*86400000) continue;
    const current = candidates.get(p.dedup_key);
    if (current && current.id!==p.id) { candidates.set(p.dedup_key,{ambiguous:true}); continue; }
    if (!current) candidates.set(p.dedup_key,{id:p.id,key:p.dedup_key,url,due});
  }
  return [...candidates.values()].filter(c=>!c.ambiguous)
    .sort((a,b)=>a.due===b.due?a.key.localeCompare(b.key):a.due-b.due)
    .slice(0,Math.max(0,Math.min(30,Math.floor(maxProducts)||0)));
}
