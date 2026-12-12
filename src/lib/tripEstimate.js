// Optional scenario only. Never modify the grocery totals or the shopping list.
// A positive value means a lower estimated cost in Sweden.
import { nationalEstimate } from "./fuelView.js";
import { rateGuard } from "../../base44/shared/pricePolicy.js";
const round = n => Math.round(n*100)/100;
const eligibleSource = row => row?.country==="NO" ? row.source==="ssb" :
  row?.country==="SE" && ["eu_weekly_oil_bulletin","eu_bulletin_via_fuel_prices_eu"].includes(row.source);
export function tripEstimate({ groceries, totalRows, no, se, rate, liters, extraCost=0, now=Date.now() }) {
  if (!Number.isInteger(totalRows) || totalRows<1 || !Number.isInteger(groceries?.count) ||
      groceries.count<1 || groceries.count>totalRows || !Number.isFinite(groceries.saving)) return null;
  if (!eligibleSource(no) || !eligibleSource(se) || rateGuard(rate,new Date(now)).key!=="valid") return null;
  if (!Number.isFinite(extraCost) || extraCost<0 || extraCost>100000) return null;
  if (typeof liters!=="number" || !Number.isFinite(liters) || liters<1 || liters>200) return null;
  const fuel=nationalEstimate(no,se,rate,liters,now);
  if (!fuel) return null;
  return { grocerySaving:round(groceries.saving), fuelSaving:round(fuel.difference),
    extraCost:round(extraCost), net:round(groceries.saving+fuel.difference-extraCost),
    count:groceries.count,totalRows,partial:groceries.count<totalRows,estimated:true };
}
