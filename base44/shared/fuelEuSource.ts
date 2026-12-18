// Direct tax-inclusive EU workbook, ECB reference rate on the observation day.
import { unzipSync } from "npm:fflate@0.8.2";
import { load } from "npm:cheerio@1.2.0";
import { swedishRows } from "./fuelImport.js";
const URL_EU="https://energy.ec.europa.eu/document/download/264c2d0f-f161-4ea3-a777-78faae59bea0_en?filename=Weekly+Oil+Bulletin+Weekly+prices+with+Taxes+-+2026-09-21.xlsx";
const URL_ECB="https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml";
const MAX=2000000;
function check(ok,message){if(!ok)throw Error(message)}
async function download(url,fetcher){
  const response=await fetcher(url,{signal:AbortSignal.timeout(20000)});
  check(response.ok && new URL(response.url).origin===new URL(url).origin,"Uventet kilde eller HTTP-feil");
  const reader=response.body?.getReader();check(reader,"Tom kilde");
  const chunks=[];let size=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;check(size<=MAX,"Kilde for stor");chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
  const out=new Uint8Array(size);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.length}return out;
}
function xml(data){const s=new TextDecoder().decode(data);check(!/<!DOCTYPE|<!ENTITY/i.test(s),"Uventet XML");return load(s,{xmlMode:true})}
export function parseEuWorkbook(bytes,ecbBytes,now=Date.now()){
  let size=0;const names=new Set();
  const archive=unzipSync(bytes,{filter:file=>{size+=file.originalSize;check(size<=10000000&&!names.has(file.name),"Uventet arbeidsbok");names.add(file.name);return /^xl\/(workbook\.xml|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(file.name)}});
  const sheets=Object.keys(archive).filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  check(sheets.length===1&&sheets[0]==="xl/worksheets/sheet1.xml"&&archive["xl/workbook.xml"],"Uventet regneark");
  const wb=xml(archive["xl/workbook.xml"]);check(["0","false",undefined].includes(wb("workbookPr").attr("date1904")),"Feil datosystem");
  const strings=[];if(archive["xl/sharedStrings.xml"]){const $=xml(archive["xl/sharedStrings.xml"]);$("si").each((_,e)=>{strings.push($(e).find("t").text())})}
  const $=xml(archive[sheets[0]]);const cells=new Map();
  $("c").each((_,e)=>{const c=$(e),key=c.attr("r");check(key&&!cells.has(key),"Ugyldig celle");let v=c.children("v").text();if(c.attr("t")==="s")v=strings[Number(v)];else if(c.attr("t")==="inlineStr")v=c.find("t").text();cells.set(key,v)});
  check(cells.get("A1")?.trim()==="in EUR"&&cells.get("B1")?.trim().startsWith("Euro-super 95")&&cells.get("C1")?.includes("Automotive gas oil")&&cells.get("B2")==="1000 l"&&cells.get("C2")==="1000 l","Feil prisgrunnlag");
  const serial=Number(cells.get("A2"));check(Number.isInteger(serial)&&serial>=40000&&serial<=60000,"Feil dato");
  const date=new Date(Date.UTC(1899,11,30)+serial*86400000).toISOString().slice(0,10);
  const rows=[...cells].filter(([key,value])=>/^A\d+$/.test(key)&&value?.trim()==="Sweden");check(rows.length===1,"Sverige mangler eller duplikat");
  const row=rows[0][0].slice(1),b=Number(cells.get("B"+row)),d=Number(cells.get("C"+row));check([b,d].every(v=>Number.isFinite(v)&&v>=300&&v<=5000),"Ugyldig EUR/1000 l");
  const ec=xml(ecbBytes);const rates=[];ec("*").each((_,e)=>{if(ec(e).attr("time")===date){ec(e).children().each((_,c)=>{if(ec(c).attr("currency")==="SEK")rates.push(Number(ec(c).attr("rate")))})}});
  check(rates.length===1&&Number.isFinite(rates[0])&&rates[0]>=5&&rates[0]<=20,"Mangler entydig ECB-kurs samme dag");
  const rate=rates[0];return swedishRows({source:"eu_weekly_oil_bulletin",currency:"SEK",unit:"liter",taxes_included:true,price_date:date,bensin95:Math.round(b*rate/10)/100,diesel:Math.round(d*rate/10)/100},now);
}
export async function fetchSweden(fetcher=fetch,now=Date.now()){
  const [book,ecb]=await Promise.all([download(URL_EU,fetcher),download(URL_ECB,fetcher)]);
  return parseEuWorkbook(book,ecb,now);
}
