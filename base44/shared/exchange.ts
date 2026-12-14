import { syncExchange } from "./exchangeSafety.js";
export async function fetchAndStoreRate(base44,options={}) {
  return syncExchange(base44.entities.ExchangeRates,options);
}
