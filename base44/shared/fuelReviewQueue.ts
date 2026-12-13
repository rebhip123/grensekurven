// Advisory-only triage. No publication, database writes or user identifiers
// in the returned summary. Call only from an authenticated admin context.
import { validateReport, normalizeStation, COUNTRIES } from "./fuelReportValidation.ts";
const HOUR=3600000;
export function reviewCandidates(rows, now=Date.now()){
  if(!Array.isArray(rows)||!Number.isFinite(now))throw Error("Ugyldig rapportgrunnlag");
  const groups=new Map();
  for(const row of rows){
    if(!row||!["pending","approved"].includes(row.status)||row.source!=="user_report"||
      validateReport(row,now)||row.currency!==COUNTRIES[row.country])continue;
    const observed=Date.parse(row.observed_at);
    if(now-observed>6*HOUR)continue;
    const key=JSON.stringify([row.country,row.fuel,normalizeStation(row.station_or_area)]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  const results=[];
  for(const group of groups.values()){
    const pending=group.filter(r=>r.status==="pending");
    if(!pending.length)continue;
    const latest=[...group].sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at))[0];
    const accounts=new Set(group.filter(r=>typeof r.created_by_id==="string"&&r.created_by_id.trim()).map(r=>r.created_by_id.trim()));
    const prices=new Set(group.map(r=>Math.round(r.price*100)));
    const unknown=group.some(r=>typeof r.created_by_id!=="string"||!r.created_by_id.trim());
    const conflict=prices.size!==1;
    const recent=now-Date.parse(latest.observed_at)<=2*HOUR;
    const status=conflict?"conflicting_prices":unknown?"unknown_reporter":!recent?"await_fresh_report":accounts.size<2?"await_second_account":"suggest_review";
    results.push({country:latest.country,fuel:latest.fuel,station_or_area:latest.station_or_area,
      currency:latest.currency,price:conflict?null:latest.price,observed_at:latest.observed_at,
      account_count:accounts.size,pending_count:pending.length,status,publication_allowed:false});
  }
  const priority={conflicting_prices:0,unknown_reporter:1,suggest_review:2,await_second_account:3,await_fresh_report:4};
  return results.sort((a,b)=>priority[a.status]-priority[b.status]||Date.parse(b.observed_at)-Date.parse(a.observed_at));
}
