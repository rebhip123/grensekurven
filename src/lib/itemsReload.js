// Et svar fra en gjeninnlasting er bare sant på det tidspunktet hentingen
// startet. Rader som er endret lokalt etter det, eller som fortsatt ligger i
// skrivekøen, beholder den lokale mengden – ellers kan et eldre svar
// overskrive et nyere antall brukeren nettopp har trykket inn.
export function mergeReloadedItems(
  serverRows,
  localRows,
  { startedAt = 0, versionOf, busy } = {},
) {
  const local = new Map((localRows || []).map((row) => [row.id, row]));
  const keepLocal = (id) =>
    local.has(id) &&
    ((versionOf?.(id) ?? 0) > startedAt || busy?.(id) === true);

  const merged = (serverRows || []).map((row) =>
    keepLocal(row.id) ? local.get(row.id) : row,
  );

  // En rad som er endret etter at hentingen startet, men som ennå ikke finnes i
  // svaret, skal heller ikke forsvinne fra listen.
  const known = new Set(merged.map((row) => row.id));
  for (const row of localRows || [])
    if (!known.has(row.id) && keepLocal(row.id)) merged.push(row);

  return merged;
}