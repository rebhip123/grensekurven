import test from "node:test";
import assert from "node:assert/strict";
import {priceMonitor,loadPriceMonitor,latestSourceLog} from "../src/lib/priceMonitor.js";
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
 assert.deepEqual(r.queue.map(x=>[x.id,x.reason]),[["s","soon"],["s2","review"]]);
 assert.deepEqual(r.queueCounts,{missing:0,soon:1,review:1});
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

test("future-dated rows cannot prevent the renewal alert",()=>{
 const future=row("future","s","SE",{confirmed_at:"2026-12-16T12:00:00Z"});
 const r=priceMonitor({products,matches,observations:[...observations,future]},now);
 assert.equal(r.atRisk,1);
});
test("manual links are exact previously stored product URLs, ambiguity and unsafe links blocked",()=>{
 const prior={...observations[1],source:"mathem",channel:"online",source_url:"https://www.mathem.se/se/products/1234-notfars/"};
 const report=rows=>priceMonitor({products,matches,observations:[observations[0],...rows]},now).queue.find(x=>x.id==="s");
 assert.equal(report([prior]).reviewLink.url,prior.source_url);
 for(const source_url of ["https://evil.test/se/products/1234-notfars/","https://www.mathem.se/se/products/1234-notfars/?x=1","https://www.mathem.se/se/search/","javascript:alert(1)"]){
  assert.equal(report([{...prior,source_url}]).reviewLink,null);
 }
 assert.equal(report([prior,{...prior,id:"other",source_url:"https://www.mathem.se/se/products/4567-notfars/"}]).reviewLink,null);
});
test("latest visible source log distinguishes partial, older and missing logs",()=>{
 const l={source:"store_offers",status:"ok",created_date:"2026-12-12T10:00:00Z"};
 const later={...l,status:"partial",created_date:"2026-12-15T08:00:00Z"};
 assert.deepEqual(latestSourceLog([later,l],"store_offers",now),{status:"partial",date:later.created_date,old:false});
 assert.equal(latestSourceLog([l],"store_offers",now).old,true);
 assert.equal(latestSourceLog([l],"mathem",now),null);
 assert.equal(latestSourceLog([later,{...later,status:"error"}],"store_offers",now).status,"unknown");
 assert.equal(latestSourceLog([{...later,created_date:"2026-12-16"}],"store_offers",now),null);
});

test("separates true freshness gaps from recent prices requiring basis review",()=>{
 const make=rows=>priceMonitor({products,matches,observations:[observations[0],...rows]},now);
 const recent={...observations[1],confirmed_at:"2026-12-15T08:00:00Z",price_basis:"unit"};
 const r=make([recent]);
 assert.deepEqual(r.queueCounts,{missing:1,soon:0,review:1});
 assert.deepEqual(r.queue.map(x=>[x.id,x.reason]),[["s2","missing"],["s","review"]]);
 for(const patch of [{currency:"NOK"},{store_country:"NO"},{store_id:null},{confirmed_at:"2026-12-16"},{valid_until:"2026-12-14"},{is_demo:true}]){
  const q=make([{...recent,...patch}]);assert.equal(q.queue.find(x=>x.id==="s").reason,"missing");
 }
});
