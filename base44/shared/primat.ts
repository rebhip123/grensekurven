// Primat is disabled by project decision: no paid price feeds.
// Retain the call signature and failure summary for existing sync callers.
// No HTTP requests, database reads, writes or subscription activation.
// Previous implementation remains available in Git history.
export async function syncPrimatQueries(_base44, queries) {
  return { summary: {
    source: "primat",
    query: Array.isArray(queries) ? queries.join(", ").slice(0,500) : "",
    status: "error",
    products_fetched: 0,
    products_created: 0,
    products_updated: 0,
    observations_created: 0,
    matches_created: 0,
    errors: ["Primat er deaktivert: Grensekurven skal ikke bruke betalte priskilder."],
  }};
}
