// Norges Bank EXR B.SEK.NOK.SP: NOK per 100 SEK.
export const NB_URL="https://data.norges-bank.no/api/data/EXR/B.SEK.NOK.SP?lastNObservations=1&format=sdmx-json";
const day=86400000;
const dateOk=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const osloDate=now=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Oslo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
const rateOk=n=>typeof n==="number"&&Number.isFinite(n)&&n>=30&&n<=200;
export function parseNbRate(json,now=Date.now()){
 const sets=json?.data?.dataSets;
 const dims=json?.data?.structure?.dimensions?.observation;
 const series=sets?.[0]?.series;
 const obs=series?.["0:0:0:0"]?.observations;
 const dates=dims?.[0]?.values;
 if(!Array.isArray(sets)||sets.length!==1||!series||Object.keys(series).length!==1||!obs||Object.keys(obs).length!==1||!Array.isArray(dates)||dates.length!==1)throw Error("Uventet kursformat fra Norges Bank");
 const raw=obs["0"]?.[0],rate_date=dates[0]?.id;
 // SDMX may encode observations as numeric strings. Accept only the entire decimal, not parseFloat prefixes.
 const rate=typeof raw==="string"&&/^\d+(?:\.\d+)?$/.test(raw)?Number(raw):raw;
 if(!rateOk(rate)||!dateOk(rate_date))throw Error("Ugyldig SEK-kurs eller kursdato (observasjonstype: "+typeof raw+", datoformat: "+(dateOk(rate_date)?"gyldig":"ugyldig")+")");
 const age=(Date.parse(osloDate(now))-Date.parse(rate_date))/day;
 if(age<0||age>14)throw Error("Kursdato utenfor tillatt periode");
 return {currency:"SEK",rate,rate_date,source:"norges-bank"};
}
export async function readNbRate(fetcher=fetch,now=Date.now()){
 const res=await fetcher(NB_URL,{signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error("Norges Bank svarte "+res.status);
 if(res.url&&new URL(res.url).origin!==new URL(NB_URL).origin)throw Error("Uventet kurskilde");
 return parseNbRate(await res.json(),now);
}
export function ratePlan(incoming,response){
 const rows=Array.isArray(response)?response:response?.items;
 if(!Array.isArray(rows)||rows.length>1||response?.has_more||response?.next_cursor)throw Error("Uavklart antall SEK-kursrader – ingen endring");
 if(!rows.length)return {action:"create"};
 const r=rows[0];
 if(!r?.id||r.currency!=="SEK"||!dateOk(r.rate_date)||!rateOk(r.rate))throw Error("Ugyldig eksisterende kurs – kontroller manuelt");
 if(r.rate_date>incoming.rate_date)throw Error("Kilden er eldre enn lagret kurs – ingen endring");
 if(r.rate_date===incoming.rate_date){
  if(r.rate!==incoming.rate||r.source!==incoming.source)throw Error("Avvik for samme kursdato – kontroller manuelt");
  return {action:"unchanged",id:r.id};
 }
 return {action:"update",id:r.id};
}
export async function syncExchange(entity,{fetcher=fetch,now=Date.now(),preview=true}={}){
 const incoming=await readNbRate(fetcher,now);
 const read=()=>entity.filter({currency:"SEK"},{sort:"-rate_date",limit:2});
 const plan=ratePlan(incoming,await read());
 if(preview||plan.action==="unchanged")return {...incoming,action:plan.action,mode:preview?"preview":"apply"};
 // Re-check immediately before writing; no concurrency or transaction guarantee.
 const latest=ratePlan(incoming,await read());
 if(latest.action==="unchanged")return {...incoming,action:"unchanged",mode:"apply"};
 if(latest.action!==plan.action||latest.id!==plan.id)throw Error("Kursgrunnlaget endret seg – kontroller på nytt");
 if(plan.action==="create")await entity.create(incoming);
 else await entity.update(plan.id,incoming);
 if(ratePlan(incoming,await read()).action!=="unchanged")throw Error("Kurslagring ikke bekreftet – sjekk databasen");
 return {...incoming,action:plan.action,mode:"apply"};
}
