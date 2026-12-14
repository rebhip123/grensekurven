const NB_URL = "https://data.norges-bank.no/api/data/EXR/B.SEK.NOK.SP?lastNObservations=1&format=sdmx-json";

export async function fetchAndStoreRate(base44) {
  const res = await fetch(NB_URL, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error("Norges Bank svarte " + res.status);
  const json = await res.json();
  const obs = json?.data?.dataSets?.[0]?.series?.["0:0:0:0"]?.observations?.["0"];
  const rate = obs ? parseFloat(obs[0]) : NaN;
  const rateDate =
    json?.data?.structure?.dimensions?.observation?.[0]?.values?.[0]?.id || null;
  if (!rate || !isFinite(rate)) throw new Error("Klarte ikke lese kurs fra Norges Bank");
  const existing = await base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 });
  if (existing.items && existing.items[0]) {
    await base44.entities.ExchangeRates.update(existing.items[0].id, {
      rate,
      rate_date: rateDate,
      source: "norges-bank",
    });
  } else {
    await base44.entities.ExchangeRates.create({
      currency: "SEK",
      rate,
      rate_date: rateDate,
      source: "norges-bank",
    });
  }
  return { rate, rate_date: rateDate };
}