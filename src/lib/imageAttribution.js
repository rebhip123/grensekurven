// Respect the recorded source, license and missing metadata. Never invent links.
export function referenceCredit(reference) {
  if (!reference) return null;
  const safeLink = value => {
    try { const url=new URL(value); return url.protocol==="https:" ? url.href : null; } catch { return null; }
  };
  const sourceUrl = safeLink(reference.source);
  const licenseUrl = safeLink(reference.licenseUrl);
  const explicit = typeof reference.sourceLabel==="string" && reference.sourceLabel.trim();
  let sourceLabel = explicit || null;
  if (!sourceLabel && sourceUrl) {
    const host = new URL(sourceUrl).hostname;
    sourceLabel = host==="openfoodfacts.org" || host.endsWith(".openfoodfacts.org") ? "Open Food Facts" :
      host==="commons.wikimedia.org" ? "Wikimedia Commons" : "Bildekilde";
  }
  return {sourceUrl,sourceLabel,credit:reference.credit||null,license:reference.license||null,licenseUrl};
}
