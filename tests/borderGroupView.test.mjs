import test from "node:test";
import assert from "node:assert/strict";
import { borderGroupResult,isBorderGroupPrice } from "../src/lib/borderGroupView.js";
const now=new Date("2026-12-10T20:00:00Z");
const rate={key:"valid",value:95.81,date:"2026-12-07",age_days:3};
const no={kg:200,obs:{id:"no"}};
const local={kg:100,obs:{id:"local",store_id:"6addf2a5cf1b3727c9f5e6ff",store_name:"MaxiMat Nordby",store_country:"SE",channel:"store",source:"store_offers",location_verified:true}};
const online={kg:70,obs:{id:"online",store_id:"online",store_country:"SE",channel:"online",location_verified:false}};
const group={no,se:online,seNok:67.067,percent:66,rate,alternatives:{NO:[no],SE:[online,local]},bundleOffers:[online]};
test("local filter recalculates cheapest local winner and preserves original group",()=>{
 const g=borderGroupResult(group,now);assert.equal(g.se,local);assert.equal(g.no,no);
 assert.equal(g.seNok,95.81);assert.equal(g.percent,52);assert.equal(g.alternatives.SE.length,1);assert.equal(g.bundleOffers.length,0);
 assert.equal(group.se,online);assert.equal(group.alternatives.SE.length,2);
});
test("only exact documented physical store observations qualify",()=>{
 for(const patch of [{store_id:"other",store_name:undefined},{store_name:"Wrong"},{location_verified:false},{location_verified:"true"},{channel:"online"},{source:"primat"},{store_country:"NO"}])
  assert.equal(isBorderGroupPrice({...local,obs:{...local.obs,...patch}}),false);
 const g=borderGroupResult({...group,alternatives:{NO:[no],SE:[online]}},now);
 assert.equal(g.se,null);assert.equal(g.percent,null);
});
test("local filter does not resurrect an invalid exchange rate or unknown drink pant",()=>{
 const n={unitPrice:20,depositKnown:true},s={...local,unitPrice:10,depositKnown:false};
 const g=borderGroupResult({...group,unit:"l",no:n,alternatives:{NO:[n],SE:[s]}},now);
 assert.equal(g.percent,null);assert.match(g.missingReason,/pantgrunnlag/);
 assert.equal(borderGroupResult({...group,rate:null},now).percent,null);
});
