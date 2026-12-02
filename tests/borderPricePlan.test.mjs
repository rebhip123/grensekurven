import test from "node:test";
import assert from "node:assert/strict";
import {pickDailySwedishQueries,MENY_PRIORITY_HINTS} from "../base44/shared/borderPricePlan.js";
import {readFileSync} from "node:fs";
const core=["köttfärs","bacon","kycklingfilé","ost","smör","cola","pepsi max","kaffe"];
const previous=["köttfärs","bacon","kycklingfilé","ost","yoghurt","smör","cola","kaffe","godis","chips"];
test("every day keeps eight core queries and exactly ten unique terms",()=>{
 for(let i=0;i<30;i++){
 const q=pickDailySwedishQueries(Date.UTC(2026,11,2+i));
 assert.equal(q.length,10);assert.equal(new Set(q).size,10);
 assert.ok(core.every(term=>q.includes(term)));
 }
});
test("every five consecutive days preserve all previous query terms and extend discovery",()=>{
 for(let start=0;start<10;start++){
 const terms=new Set(Array.from({length:5},(_,i)=>pickDailySwedishQueries(Date.UTC(2026,11,2+start+i))).flat());
 for(const term of [...previous,"pepsi max","fläskfilé","blöjor","våtservetter","barnmat","energidryck","falukorv","tvättmedel"])assert.ok(terms.has(term),term);
 assert.equal(terms.size,18);
 }
});
test("same UTC day gives same plan, returned arrays are independent",()=>{
 const a=pickDailySwedishQueries("2026-12-02T00:00:00Z");const b=pickDailySwedishQueries("2026-12-02T23:59:59Z");
 assert.deepEqual(a,b);a.pop();assert.equal(b.length,10);
 assert.throws(()=>pickDailySwedishQueries("bad"),/Ugyldig/);
});
test("Norwegian priorities preserve old hints and include user priorities",()=>{
 for(const term of ["melk","brød","egg","cola","kaffe","kjøttdeig","bacon","kyllingfilet","pepsi max","bleie","våtserviett","barnemat"])assert.ok(MENY_PRIORITY_HINTS.includes(term),term);
});
test("daily job uses the bounded plan, retains MENY budget and blocks paid sources",()=>{
 const s=readFileSync("base44/functions/syncAllPrices/entry.ts","utf8");
 assert.ok(!s.includes("syncPrimatQueries("));
 assert.ok(s.includes('sourceAllowed("store_offers")'));
 assert.ok(s.includes("keywords: [...MENY_PRIORITY_HINTS]"));
 assert.ok(s.includes("maxProducts: 30"));
 assert.ok(!s.includes("syncKassalappQuery("));
 assert.ok(s.includes('sourceAllowed("meny")'));
 assert.ok(!s.includes("previewMmeSources"));
});
