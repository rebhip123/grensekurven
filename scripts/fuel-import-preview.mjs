// Run manually: node scripts/fuel-import-preview.mjs
// Optional: --existing <export.json> --sweden <verified-source.json>
// This script never connects to Base44, writes to a DB or publishes prices.
import { readFile } from "node:fs/promises";
import { fetchSsb, swedishRows, planImport } from "../base44/shared/fuelImport.js";
const args=process.argv.slice(2);
const options={};
for(let i=0;i<args.length;i+=2){
  const name=args[i];
  if(!["--existing","--sweden"].includes(name)||!args[i+1]||args[i+1].startsWith("--"))
    throw new Error("Bruk: node scripts/fuel-import-preview.mjs [--existing export.json] [--sweden verified-source.json]");
  options[name]=args[i+1];
}
const now=Date.now();
const incoming=await fetchSsb(fetch,now);
if(options["--sweden"])incoming.push(...swedishRows(JSON.parse(await readFile(options["--sweden"],"utf8")),now));
const existing=options["--existing"]?JSON.parse(await readFile(options["--existing"],"utf8")):null;
if(existing!==null&&!Array.isArray(existing))throw new Error("Eksport må være en JSON-liste.");
console.log(JSON.stringify({mode:"preview_only",checked_against_database_export:existing!==null,
  rows:incoming,plan:existing===null?null:planImport(incoming,existing,now),
  swedish_status:options["--sweden"]?"manual_verified_input":"not_fetched"},null,2));
