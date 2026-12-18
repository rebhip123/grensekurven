// National fuel import: source-specific validation and a read-only plan.
// No DB credentials or write operations here.
export const SSB_URL = "https://data.ssb.no/api/pxwebapi/v2/tables/09654/data";
export const SSB_QUERY = { lang: "no", "valueCodes[PetroleumProd]": "031,035",
  "valueCodes[ContentsCode]": "Priser", "valueCodes[Tid]": "top(3)", outputFormat: "json-stat2" };
const DAY = 86400000;
const codes = { "031": "bensin95", "035": "diesel" };
function requireThat(ok, message) { if (!ok) throw new Error(message); }
function categories(dataset, dim) {
  const index = dataset.dimension?.[dim]?.category?.index;
  requireThat(index && typeof index === "object", "Mangler dimensjon " + dim);
  return Array.isArray(index) ? index : Object.keys(index).sort((a,b) => index[a]-index[b]);
}
function dateValid(date, now) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0,10) === date && Date.parse(date) <= now;
}
export function monthEnd(period) {
  requireThat(/^\d{4}M(0[1-9]|1[0-2])$/.test(period), "Ugyldig SSB-periode");
  const [y,m] = period.split("M").map(Number);
  return new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
}
export function parseSsb(dataset, now = Date.now()) {
  const dims = ["PetroleumProd","ContentsCode","Tid"];
  requireThat(dataset?.class === "dataset" && dataset.id?.length === 3 &&
    dims.every(d=>dataset.id.includes(d)) && dataset.size?.length === 3, "Uventet SSB-format");
  const labels = Object.fromEntries(dataset.id.map(d=>[d,categories(dataset,d)]));
  requireThat(dataset.id.every((d,i)=>dataset.size[i]===labels[d].length) &&
    dataset.size.every(n=>Number.isInteger(n)&&n>0) && dataset.size.reduce((a,b)=>a*b,1)<=100, "Uventet SSB-dimensjon");
  requireThat(labels.ContentsCode.length===1 && labels.ContentsCode[0]==="Priser" &&
    labels.PetroleumProd.length===2 && Object.keys(codes).every(c=>labels.PetroleumProd.includes(c)), "Feil SSB-serie");
  requireThat(dataset.value && typeof dataset.value==="object", "SSB-verdier mangler");
  const latest = [...labels.Tid].sort().at(-1);
  const price_date=monthEnd(latest);
  requireThat(dateValid(price_date,now) && now-Date.parse(price_date)<=75*DAY, "SSB-periode er fremtidig eller for gammel");
  const rows = Object.entries(codes).map(([product,fuel])=>{
    const selection = { PetroleumProd: product, ContentsCode: "Priser", Tid: latest };
    const offset = dataset.id.reduce((n,d,i)=>n*dataset.size[i]+labels[d].indexOf(selection[d]),0);
    const price = dataset.value[offset];
    requireThat(typeof price==="number" && Number.isFinite(price) && price>=5 && price<=60, "Manglende eller urimelig SSB-pris for "+fuel);
    return { country:"NO", fuel, currency:"NOK", price, is_average:true,
      station_or_area:"Norge", source:"ssb", price_date };
  });
  return rows;
}
export async function fetchSsb(fetcher = fetch, now = Date.now()) {
  const url = new URL(SSB_URL);
  for (const [key,value] of Object.entries(SSB_QUERY)) url.searchParams.set(key,value);
  const response = await fetcher(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)});
  requireThat(response.ok, "SSB HTTP "+response.status);
  return parseSsb(await response.json(),now);
}
// A Swedish observation must come from a verified tax-inclusive bulletin.
// Input is explicit SEK/l; never treat EUR/1000 l as SEK/l or use today's rate
// for conversion of the underlying bulletin. The official EU/ECB adapter is in scripts/.
export function swedishRows(input, now=Date.now()) {
  requireThat(["eu_weekly_oil_bulletin","eu_bulletin_via_fuel_prices_eu"].includes(input?.source) && input.currency==="SEK" &&
    input.unit==="liter" && input.taxes_included===true, "Svensk kilde, enhet eller avgiftsgrunnlag ikke bekreftet");
  const price_date=input.price_date;
  requireThat(dateValid(price_date,now) && new Date(price_date).getUTCDay()===1 &&
    now-Date.parse(price_date)<=21*DAY,"Ugyldig svensk prisuke");
  return ["bensin95","diesel"].map(fuel=>{
    const price=input[fuel];
    requireThat(typeof price==="number" && Number.isFinite(price) && price>=5 && price<=60,"Ugyldig svensk literpris");
    return { country:"SE",fuel,currency:"SEK",price,is_average:true,
      station_or_area:"Sverige",source:input.source,price_date };
  });
}
// Compare with existing national rows only. Revisions and conflicts are held
// for review, and local user reports are never updated or deleted.
export function planImport(incoming, existing, now = Date.now()) {
  requireThat(Array.isArray(existing) && Array.isArray(incoming) && incoming.length>0,"Prisgrunnlag mangler");
  const seen=new Set();
  return incoming.map(row=>{
    const key=[row.country,row.fuel,row.price_date].join("|");
    requireThat(!seen.has(key),"Duplikat i import"); seen.add(key);
    requireThat(row.is_average===true && ((row.country==="NO" && row.currency==="NOK" && row.source==="ssb") ||
      (row.country==="SE" && row.currency==="SEK" && ["eu_weekly_oil_bulletin","eu_bulletin_via_fuel_prices_eu"].includes(row.source))) &&
      ["bensin95","diesel"].includes(row.fuel) && typeof row.price==="number" && Number.isFinite(row.price) &&
      row.price>=5 && row.price<=60 && dateValid(row.price_date,now) &&
      now-Date.parse(row.price_date)<=(row.country==="NO"?75:21)*DAY &&
      (row.country==="NO"? new Date(Date.parse(row.price_date)+DAY).getUTCDate()===1 : new Date(row.price_date).getUTCDay()===1),"Ugyldig importpost");
    const allNational=existing.filter(r=>r.is_average===true && r.country===row.country && r.fuel===row.fuel);
    const same=allNational.filter(r=>r.source===row.source);
    const otherSourceSameDate=allNational.some(r=>r.source!==row.source && String(r.price_date).slice(0,10)===row.price_date);
    const matches=same.filter(r=>String(r.price_date).slice(0,10)===row.price_date);
    const newer=allNational.some(r=>String(r.price_date).slice(0,10)>row.price_date);
    const action = otherSourceSameDate ? "review_source_conflict" : matches.length>1 ? "review_duplicate" : newer ? "skip_older" :
      matches.length===1 ? (Number(matches[0].price)===row.price && matches[0].currency===row.currency ? "unchanged" : "review_revision") : "create";
    return {action,row};
  });
}

// Optional file-based D1 adapter. The documented panel derives SEK/l from the
// bulletin's EUR/l and its historical ECB fixing. Do not replace that fixing
// with today's SEK/NOK rate. No scheduled downloads from the intermediary.
export function parseSwedishD1Csv(text, now=Date.now()) {
  requireThat(typeof text==="string" && text.length>0 && text.length<15000000,"Ugyldig D1-fil");
  function split(line) {
    const cells=[]; let value="", quoted=false;
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if(c==='"'){
        if(quoted && line[i+1]==='"'){value+='"';i++;}
        else if(quoted || value==="")quoted=!quoted;
        else throw new Error("Ugyldig CSV-sitat");
      } else if(c==="," && !quoted){cells.push(value);value="";}
      else value+=c;
    }
    requireThat(!quoted,"Ufullstendig CSV-rad");
    cells.push(value); return cells;
  }
  const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).filter(l=>l.trim() && !l.trimStart().startsWith("#"));
  requireThat(lines.length>1,"D1-data mangler");
  const header=split(lines[0]);
  const required=["country_code","week","currency","eur_rate","eur_rate_date","euro95_eur_l","diesel_eur_l","euro95_local_l","diesel_local_l"];
  requireThat(new Set(header).size===header.length && required.every(k=>header.includes(k)),"Uventet D1-header");
  const rows=[];
  for(const line of lines.slice(1)){
    const cells=split(line);
    requireThat(cells.length===header.length,"Uventet D1-rad");
    const row=Object.fromEntries(header.map((k,i)=>[k,cells[i]]));
    if(row.country_code==="SE"){
      requireThat(dateValid(row.week,now) && new Date(row.week).getUTCDay()===1,"Ugyldig svensk uke");
      rows.push(row);
    }
  }
  requireThat(rows.length>0,"Sverige mangler i D1");
  rows.sort((a,b)=>b.week.localeCompare(a.week));
  const r=rows[0];
  requireThat(rows.filter(x=>x.week===r.week).length===1,"Duplikat for svensk prisuke");
  requireThat(r.currency==="SEK" && dateValid(r.eur_rate_date,now) && r.eur_rate_date<=r.week &&
    Date.parse(r.week)-Date.parse(r.eur_rate_date)<=7*DAY,"Feil valuta eller historisk ECB-dato");
  const decimal = value => {
    requireThat(/^\d+(\.\d+)?$/.test(value),"Ugyldig D1-tall");
    return Number(value);
  };
  const fx=decimal(r.eur_rate);
  requireThat(fx>=5 && fx<=20,"Urimelig historisk EUR/SEK");
  const bensin95=decimal(r.euro95_local_l),diesel=decimal(r.diesel_local_l);
  // EUR/l rounded to 3 decimals, so permit the documented rounding difference.
  for(const [local,eur] of [[bensin95,decimal(r.euro95_eur_l)],[diesel,decimal(r.diesel_eur_l)]]){
    requireThat(eur>0 && Math.abs(local-eur*fx)<=0.02,"SEK/l stemmer ikke med dokumentert EUR/l og kurs");
  }
  return swedishRows({source:"eu_bulletin_via_fuel_prices_eu",currency:"SEK",unit:"liter",
    taxes_included:true,price_date:r.week,bensin95,diesel},now);
}
