// Read the complete result, or fail explicitly rather than silently using
// a partial price history. Uses the cursor contract already in catalog.js.
export async function readControlledPages(readPage, { limit = 250, maxPages = 100 } = {}) {
  const items = [];
  const seen = new Set();
  let cursor;
  for (let i = 0; i < maxPages; i += 1) {
    const page = await readPage({ limit, ...(cursor ? { cursor } : {}) });
    if (!Array.isArray(page?.items)) throw new Error("Ugyldig svar fra prisdatabasen");
    items.push(...page.items);
    cursor = page.next_cursor;
    if (!cursor) return { items };
    if (seen.has(cursor)) throw new Error("Gjentatt side i prisdatabasen");
    seen.add(cursor);
  }
  throw new Error("Prisdatabasen kunne ikke leses fullstendig");
}
