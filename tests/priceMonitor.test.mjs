import test from "node:test";
import assert from "node:assert/strict";
import {priceMonitor,loadPriceMonitor} from "../src/lib/priceMonitor.js";
const now=Date.parse("2026-12-15T12:00:00Z");
const prod=(id,country,name)=>({id,country,name,quantity:500,unit:"g"});
const products=[prod("n","NO","Kjøttdeig"),prod("s","SE","Nötfärs"),prod("s2","SE","Kaffe")];
const matches=[{id:"m",status:"approved",no_product_id:"n",se_product_id:"s"},{id:"m2",status:"approved",no_product_id:"n",se_product_id:"s2"}];
const row=(id,p,country,patch={})=>({id,product_id:p,store_country:country,currency:country==="NO"?"NOK":"SEK",store_id:"shop",source:"test",is_current:true,price:30,price_type:"regular",price_basis:"package",confirmed_at:"2026-12-09T12:00:00Z",...patch});
const observations=[row("a","n","NO"),row("b","s","SE"),row("c","s2","SE",{price_type:"offer",valid_until:"2026-12-14"}),row("d","s2","SE",{confirmed_at:"2026-12-15T08:00:00Z",membership_required:true})];
test("counts conservative pair coverage, expiry and distinct queue with no mutation",()=>{
 const input={products,observations,matches};const before=JSON.stringify(input);
 const r=priceMonitor(input,now);
 assert.equal(r.both,1);assert.equal(r.noOnly,1);assert.equal(r.atRisk,1);assert.equal(r.queueTotal,2);
 assert.deepEqual(r.queue.map(x=>[x.id,x.reason]),[["s2","missing"],["s","soon"]]);
 assert.equal(r.sources[0].expired,1);assert.equal(r.sources[0].checkedToday,1);
 assert.equal(JSON.stringify(input),before);
});
test("bad dates, sample, terms, unknown basis and wrong currency do not create coverage",()=>{
 for(const patch of [{is_sample:true},{confirmed_at:"2026-12-16"},{confirmed_at:null,fetched_at:"2026-12-15"},{currency:"NOK"},{price_basis:null},{min_packages:2},{max_packages:1},{deposit_extra:true},{conditions:"App"},{price_type:"offer"}]){
  const r=priceMonitor({products,matches,observations:[observations[0],{...observations[1],...patch}]},now);
  assert.equal(r.both,0,JSON.stringify(patch));
 }
 assert.throws(()=>priceMonitor({products:[...products,products[0]],matches,observations},now));
});
test("reader limits scope and rejects missing rows instead of returning partial numbers",async()=>{
 const e=rows=>({filter:async(q)=>({items:rows.filter(r=>q.status?r.status===q.status:q.id?q.id.$in.includes(r.id):q.product_id.$in.includes(r.product_id)),has_more:false})});
 const entities={Products:e(products),PriceObservations:e(observations),ProductMatches:e(matches)};
 assert.equal((await loadPriceMonitor(entities,now)).approvedPairs,2);
 await assert.rejects(loadPriceMonitor({...entities,Products:e(products.slice(0,1))},now));
});
