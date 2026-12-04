// Hent alle sider, men stopp med en synlig feil hvis API-et ikke kan gi et komplett resultat.
// Sikkerhetsgrensen forhindrer uendelige løkker; den returnerer aldri en umerket delliste.
export async function loadAll(entity, query, options, maxPages = 100) {
  const items = [];
  const seen = new Set();
  let cursor = null;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await entity.filter(
      query,
      cursor ? { ...options, cursor } : options,
    );
    if (!Array.isArray(result?.items)) {
      throw new Error("Ugyldig svar ved innlasting av sammenligninger");
    }
    items.push(...result.items);
    if (result.has_more === false || (!result.has_more && !result.next_cursor)) {
      return items;
    }
    const next = result.next_cursor;
    if (!next || seen.has(next)) {
      throw new Error("Ugyldig sidepeker ved innlasting av sammenligninger");
    }
    seen.add(next);
    cursor = next;
  }
  throw new Error("Sidegrensen nådd før alle sammenligninger ble hentet");
}
