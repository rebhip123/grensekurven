import { FUEL_USER_REPORT_SOURCE, isUserReportedFuel } from "./pricing.js";

const DAY=86400000;
const currency={NO:"NOK",SE:"SEK"};
const sourcesReserved=new Set([FUEL_USER_REPORT_SOURCE.toLowerCase(),"user_report","ssb","eu_weekly_oil_bulletin","eu_bulletin_via_fuel_prices_eu"]);
const stationKey=value=>String(value??"").trim().replace(/\s+/g," ").toLowerCase();
const validDate=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;

export function manualFuelRow({country,fuel,price,area,isAverage,source,date},now=Date.now()){
  const raw=String(price??"").trim();
  const value=Number(raw.replace(",","."));
  if (!["NO","SE"].includes(country)||!["bensin95","diesel"].includes(fuel)||typeof isAverage!=="boolean")
    throw Error("Kontroller land, drivstoff og prisgrunnlag.");
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(raw)||!Number.isFinite(value)||value<5||value>60)
    throw Error("Oppgi en gyldig literpris mellom 5 og 60.");
  const station=String(area??"").trim().replace(/\s+/g," ");
  const label=String(source??"").trim()||"Administrasjon";
  if(!validDate(date)||Date.parse(date)>now||(!isAverage&&!station)||station.length>100||label.length>100)
    throw Error("Kontroller prisdato, kilde og område.");
  if(sourcesReserved.has(label.toLowerCase())||isUserReportedFuel({source:label}))
    throw Error("Bruk en manuell kildebeskrivelse, for eksempel SSB (manuell).");
  return {country,fuel,price:value,currency:currency[country],station_or_area:station||null,is_average:isAverage,source:label,price_date:date};
}

// Day-level duplicate check covers legacy ISO timestamps as well as date-only
// rows. The app never overwrites or deletes an existing observation here.
export async function appendManualFuelPrice(entity,input,now=Date.now()){
  const row=manualFuelRow(input,now);
  const nextDay=new Date(Date.parse(row.price_date)+DAY).toISOString().slice(0,10);
  const result=await entity.filter(
    {country:row.country,fuel:row.fuel,price_date:{$gte:row.price_date,$lt:nextDay}},
    {limit:100}
  );
  const existing=Array.isArray(result)?result:result?.items;
  if(!Array.isArray(existing)||existing.length>=100||result?.has_more||result?.next_cursor||
      existing.some(r=>r.country!==row.country||r.fuel!==row.fuel||String(r.price_date).slice(0,10)!==row.price_date))
    throw Error("Ufullstendig priskontroll. Ingen pris ble lagret.");
  const matches=existing.filter(r=>typeof r.is_average!=="boolean"||
    (r.is_average===row.is_average&&(row.is_average||stationKey(r.station_or_area)===stationKey(row.station_or_area))));
  if(matches.length){
    const identical=matches.length===1&&matches[0].is_average===row.is_average&&
      matches[0].currency===row.currency&&matches[0].source===row.source&&Number(matches[0].price)===row.price;
    return {status:identical?"unchanged":"review_required"};
  }
  // The duplicate read is not a transaction: only one administrator should
  // register the same date/place at a time. Do not retry an uncertain write.
  let created;
  try{created=await entity.create(row);}
  catch{throw Error("Lagring kunne ikke bekreftes. Kontroller prislisten før nytt forsøk.");}
  if(!created?.id)throw Error("Lagring kunne ikke bekreftes. Kontroller prislisten før nytt forsøk.");
  return {status:"created",id:created.id};
}
