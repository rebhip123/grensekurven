import test from "node:test";
import assert from "node:assert/strict";
import {buildHighValueSavings,readSavingsPages} from "../src/lib/highValueSavings.js";
import {rateRow} from "./helpers.mjs";
const rate=rateRow(100);
function pair(id,noPrice,sePrice,{name="Bacon",noQty=1000,seQty=1000,match={},no={},se={},noObs={},seObs={}}={}){
 const n={id:"n"+id,country:"NO",name,quantity:noQty,unit:"g",package_label:noQty+" g",...no};
 const s={id:"s"+id,country:"SE",name,quantity:seQty,unit:"g",package_label:seQty+" g",...se};
 const obs=(p,price,currency,extra)=>({id:"o"+p.id,product_id:p.id,price,currency,store_country:p.country,price_type:"regular",is_current:true,confirmed_at:new Date(Date.now()-3600000).toISOString(),...extra});
 return {matches:[{id,no_product_id:n.id,se_product_id:s.id,status:"approved",...match}],products:{[n.id]:n,[s.id]:s},observations:[obs(n,noPrice,"NOK",noObs),obs(s,sePrice,"SEK",seObs)]};
}
function run(...pairs){return buildHighValueSavings(pairs.flatMap(p=>p.matches),Object.assign({},...pairs.map(p=>p.products)),pairs.flatMap(p=>p.observations),rate);}
test("rank in NOK not percent; scale to one Swedish package",()=>{
 const rows=run(pair("a",40,10),pair("b",180,110,{noQty:500,seQty:1000}));
 assert.deepEqual(rows.map(r=>r.matchId),["b","a"]);
 assert.equal(rows[0].reference,360);assert.equal(rows[0].saving,250);assert.equal(rows[0].sameAmount,false);
});
test("only positive fresh approved unconditional real comparable products",()=>{
 const scenarios=[{match:{status:"pending"}},{match:{match_method:"demo"}},{se:{is_demo:true}},{se:{is_variant_group:true}},{se:{package_uncertain:true}},{se:{sold_by_weight:true}},{name:"NAN PRO 1"},{name:"Pampers bleier"},{seObs:{confirmed_at:"2000-01-01"}},{seObs:{membership_required:true}},{seObs:{min_packages:3}},{seObs:{deposit_extra:true}},{seObs:{currency:"NOK"}},{seObs:{conditions:"App only"}},{seObs:{price_basis:"unit"}},{seObs:{max_packages:1}}];
 for(let i=0;i<scenarios.length;i++)assert.equal(run(pair(String(i),100,50,scenarios[i])).length,0,JSON.stringify(scenarios[i]));
 assert.equal(run(pair("loss",40,60)).length,0);
});
test("incomplete or repeated cursor results fail closed",async()=>{
 await assert.rejects(readSavingsPages({filter:async()=>({items:[],next_cursor:"same"})},{}),/Gjentatt/);
 await assert.rejects(readSavingsPages({filter:async()=>[]},{}),/Ukjent/);
 const rows=await readSavingsPages({filter:async(q,{cursor})=>cursor?{items:[2]}:{items:[1],next_cursor:"next"}},{});
 assert.deepEqual(rows,[1,2]);
});

test("a cheaper approved Norwegian reference prevents cherry-picking a saving",()=>{
 const a=pair("a",100,60),b=pair("b",50,60);
 b.matches[0].se_product_id="sa";
 assert.equal(run(a,b).length,0);
});
