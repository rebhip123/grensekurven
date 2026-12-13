import test from "node:test";
import assert from "node:assert/strict";
import { approvedMenyTargets } from "../base44/shared/approvedMenyTargets.js";
import {readFileSync} from "node:fs";
const now=Date.parse("2026-12-08T12:00:00Z");
const p=(id,code,patch={})=>({id,barcode:code,dedup_key:"meny:gtin:"+code,source_url:"https://meny.no/varer/brus/cola-"+code,country:"NO",source:"meny",...patch});
const a=p("a","5000112637397"),b=p("b","5000112637380"),c=p("c","5000112636833");
const m=(p,patch={})=>({no_product_id:p.id,status:"approved",...patch});
test("only approved existing MENY identities due for maintenance; oldest first",()=>{
 const checked=new Map([[a.dedup_key,"2026-12-01"],[b.dedup_key,"2026-11-30"],[c.dedup_key,"2026-12-07"]]);
 assert.deepEqual(approvedMenyTargets([a,b,c],[m(a),m(b),m(c)],checked,30,now).map(x=>x.id),["b","a"]);
 assert.deepEqual(approvedMenyTargets([a,b],[m(a),m(b,{status:"pending"})],checked,30,now).map(x=>x.id),["a"]);
});
test("reject demos, wrong source, wrong GTIN, noncanonical URLs and ambiguous source keys",()=>{
 for(const patch of [{is_demo:true},{is_sample:true},{source:"oda"},{barcode:"wrong"},{source_url:"https://example.com/cola-5000112637397"},{is_variant_group:true}])assert.equal(approvedMenyTargets([{...a,...patch}],[m(a)],new Map(),30,now).length,0);
 assert.equal(approvedMenyTargets([a,{...a,id:"copy"}],[m(a),m({...a,id:"copy"})],new Map(),30,now).length,0);
});
test("no fallback to unapproved products when nothing due, cap daily requests",()=>{
 const products=Array.from({length:40},(_,i)=>p(String(i),String(1000000000000+i)));
 assert.equal(approvedMenyTargets(products,products.map(x=>m(x)),new Map(),100,now).length,30);
 assert.deepEqual(approvedMenyTargets(products,[],new Map(),30,now),[]);
});
test("scheduled sync invokes the maintenance-only path and creates replacement before archiving",()=>{
 const daily=readFileSync(new URL("../base44/functions/syncAllPrices/entry.ts",import.meta.url),"utf8");
 const importer=readFileSync(new URL("../base44/shared/norwegian.ts",import.meta.url),"utf8");
 assert.match(daily,/approvedOnly: true/);
 assert.match(importer,/if \(approvedOnly \|\| existingByKey.has/);
 assert.match(importer,/if \(!approvedOnly\) \{\s*const seProducts/);
 assert.ok(importer.indexOf("PriceObservations.bulkCreate(obsToCreate)")<importer.indexOf("PriceObservations.updateMany("));
});
