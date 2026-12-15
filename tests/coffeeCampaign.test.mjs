import test from "node:test";
import assert from "node:assert/strict";
import { COFFEE_CAMPAIGN_ID, reviewedCoffeeCampaign } from "../src/lib/coffeeCampaign.js";
import { pantryGroup } from "../src/lib/pantryGroups.js";
import { borderGroupResult } from "../src/lib/borderGroupView.js";
const now=new Date("2026-12-11T12:00:00Z"),rate={rate:95.81,rate_date:"2026-12-07"};
const p={id:COFFEE_CAMPAIGN_ID,country:"SE",name:"Kaffe",brand:"Löfbergs",category:"coffee",quantity:450,unit:"g",is_variant_group:true,source:"store_offers",source_url:"https://www.nordbysupermarket.se/ukens-tilbud",variant_description:"Löfbergs, filtermalt, ulike smaker, 450 g"};
const o={id:"6b1bdc1791b28341743fe388",product_id:p.id,store_id:"6addf2a324ba790c4ed98a82",store_name:"Nordby Supermarket",store_country:"SE",source:"store_offers",channel:"store",location_verified:true,currency:"SEK",price:49.95,price_type:"offer",price_basis:"package",max_packages:6,min_packages:1,membership_required:false,deposit_extra:false,valid_until:"2026-12-13",confirmed_at:"2026-12-11T11:18:46.710Z",source_url:p.source_url,conditions:"Maks 6 pakker per husholdning; ulike varianter av Löfbergs filtermalt, 450 g.",is_current:true};
const n={id:"6b129cb5db099757738796be",name:"Mellanrost filtermalt",brand:"Löfbergs",country:"NO",quantity:450,unit:"g"};
const no={id:"6b129cb6ce2d4c04fe531fbe",product_id:n.id,price:95.12,source_url:"https://oda.com/no/products/68499-lofbergs-mellanrost-filtermalt/",store_id:"6adcd4d57ea641c2daf52b2c",store_name:"Oda",store_country:"NO",source:"oda",channel:"online",currency:"NOK",price_type:"offer",price_basis:"package",max_packages:10,valid_until:"2026-12-19",confirmed_at:"2026-12-07T22:19:50.279Z",conditions:"Maks 10 per kunde. Salget varer til 19. desember eller så lenge beholdningen rekker.",is_current:true};
test("verified exported successor displays separately with limits and Norwegian offer",()=>{
 const g=reviewedCoffeeCampaign([p,n],[o,no,{...o,id:"old",is_current:false}],rate,now);
 assert.equal(g.obs.id,o.id);assert.equal(g.kg,111);assert.equal(g.norwegian[0].obs.price,95.12);
 assert.ok(Math.abs(g.nok-47.857095)<1e-8);
 const ordinary=pantryGroup("coffee",[p,n],[o,no],rate,now);
 assert.equal(ordinary.se,null);assert.equal(ordinary.no,null);assert.equal(ordinary.percent,null);
 const local=borderGroupResult({...ordinary,coffeeCampaign:g},now);
 assert.equal(local.coffeeCampaign,g);assert.equal(local.percent,null);
});
test("reject altered scope, identity, terms, dates and competing current campaign",()=>{
 for(const patch of [{max_packages:undefined},{max_packages:3},{conditions:""},{price:1},{location_verified:false},{channel:"online"},{membership_required:true},{deposit_extra:true},{is_current:false},{is_demo:true},{valid_until:"2026-12-20"},{confirmed_at:"2026-12-11T13:00:00Z"},{id:"other"}])
  assert.equal(reviewedCoffeeCampaign([p],[{...o,...patch}],rate,now),null);
 for(const patch of [{brand:"Other"},{is_variant_group:false},{quantity:500},{variant_description:"Hele bønner"},{package_uncertain:true}])
  assert.equal(reviewedCoffeeCampaign([{...p,...patch}],[o],rate,now),null);
 assert.equal(reviewedCoffeeCampaign([p],[o,{...o,id:"other"}],rate,now),null);
 assert.equal(reviewedCoffeeCampaign([p],[o],rate,new Date("2026-12-14T00:00:00Z")),null);
 assert.equal(reviewedCoffeeCampaign([p],[o],rate,new Date("2026-12-11T11:00:00Z")),null);
});
test("missing currency rate or unreviewed Norwegian campaign cannot produce inferred saving",()=>{
 const g=reviewedCoffeeCampaign([p,n],[o,{...no,max_packages:1}],null,now);
 assert.equal(g.nok,null);assert.equal(g.norwegian.length,0);assert.equal(g.percent,undefined);
});

test("renewed local coffee campaign requires recorded limit, unchanged identity and complete source scope",()=>{
 const date=new Date("2026-12-15T10:00:00Z"),fx={rate:95.38,rate_date:"2026-12-14"};
 const next={...o,id:"6b1f790117d7a2b06cdafe07",valid_until:"2026-12-20",confirmed_at:"2026-12-15T05:03:45.122Z",conditions:"Maks 6 pakker per husholdning",raw:JSON.stringify({name:"Kaffe",description:p.variant_description,valid_until:"2026-12-20",url:p.source_url})};
 const result=reviewedCoffeeCampaign([p],[o,next],fx,date);
 assert.equal(result.obs.id,next.id);assert.equal(result.kg,111);assert.equal(result.obs.max_packages,6);
 assert.equal(result.nok,49.95*95.38/100);
 for(const patch of [{max_packages:null},{max_packages:0},{conditions:"Medlemspris"},{min_packages:2},{price:-1},{raw:"{}"},{valid_until:"2026-12-21"},{membership_required:true},{deposit_extra:true},{location_verified:false}]){
  assert.equal(reviewedCoffeeCampaign([p],[o,{...next,...patch}],fx,date),null,JSON.stringify(patch));
 }
 assert.equal(reviewedCoffeeCampaign([p],[next,{...next,id:"conflict"}],fx,date),null);
 assert.equal(reviewedCoffeeCampaign([p],[next],fx,new Date("2026-12-21T00:00:00Z")),null);
});
