import { isUserReportedFuel } from "./pricePolicy.js";

export class FuelPriceLinkConflict extends Error {}

// A linked report may only change its own published type of observation.
// A stale or corrupt link must not touch a national/manual price.
export async function readLinkedUserFuelPrice(entity,report){
  const id=report.fuel_prices_id;
  if(!id)return null;
  const row=await entity.get(id).catch(error=>{
    if(error?.status===404||error?.response?.status===404)return null;
    throw error;
  });
  if(!row)return null;
  const expected=report.country==="NO"?"NOK":report.country==="SE"?"SEK":null;
  if(row.id!==id||row.is_average!==false||!isUserReportedFuel(row)||
      row.country!==report.country||row.fuel!==report.fuel||!expected||row.currency!==expected)
    throw new FuelPriceLinkConflict("Rapporten peker ikke på en godkjent brukerrapportert pris. Kontroller koblingen.");
  return row;
}
