// Never retire an observation on the strength of a successful HTTP response alone.
// The exact replacement must be visible as a persisted, current, real MENY row.
export function ordinaryMenyObservation(o, storeId) {
  return o?.store_id===storeId && o.source==="meny" && o.currency==="NOK" &&
    o.price_type==="regular" && (!o.price_basis || o.price_basis==="package") &&
    !o.is_demo && !o.is_sample && !o.membership_required && !o.valid_from &&
    !o.valid_until && !o.conditions && !o.max_packages &&
    (o.min_packages==null || o.min_packages==="" || Number(o.min_packages)===1) &&
    Number(o.price)>0;
}
export function verifiedReplacement(expected, rows, previousId) {
  if (!expected || !previousId || !expected.confirmed_at) return false;
  const matches = rows.filter(o=>o.id && o.id!==previousId &&
    o.is_current===true && ordinaryMenyObservation(o,expected.store_id) &&
    o.product_id===expected.product_id && o.price_basis==="package" &&
    Number(o.price)===Number(expected.price) &&
    o.confirmed_at===expected.confirmed_at && o.source_url===expected.source_url &&
    o.channel===expected.channel && o.fetched_at===expected.fetched_at);
  return matches.length===1;
}
