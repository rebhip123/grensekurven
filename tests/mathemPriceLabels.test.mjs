import test from "node:test";
import assert from "node:assert/strict";
import {isOnlinePrice,priceSourceLine,sourceLabelFor} from "../src/lib/priceLabels.js";
import {priceScope,storeLabel} from "../src/lib/comparisonFilters.js";
const card=(sourceLabel,channel,locationVerified,store="Mathem")=>({seSide:{primary:{sourceLabel,channel,locationVerified,store}}});
test("Mathem source always remains a Swedish online reference even on legacy rows",()=>{
 for(const channel of [null,undefined,"","online","store"]){
  const obs={source:"mathem",channel,store_name:"Mathem",location_verified:true};
  assert.equal(isOnlinePrice(obs),true);
  assert.equal(priceSourceLine(obs,"SE"),"Mathem · nettpris");
  assert.equal(sourceLabelFor(obs,"SE"),"Svensk nettpris");
  assert.equal(priceScope(card("mathem",channel,true)),"online");
  assert.equal(storeLabel(card("mathem",channel,true)),"Mathem (nettbutikk)");
 }
});
test("physical local and unverified chain references remain distinct",()=>{
 const local={source:"store_offers",channel:"store",location_verified:true,store_name:"Nordby Supermarket"};
 assert.equal(isOnlinePrice(local),false);
 assert.equal(priceScope(card("store_offers","store",true,"Nordby Supermarket")),"local");
 assert.equal(priceSourceLine(local,"SE"),"Nordby Supermarket · dokumentert butikkpris");
 assert.equal(priceScope(card("primat",null,false,"Willys")),"reference");
 assert.equal(priceSourceLine({source:"oda",store_name:"Oda"},"NO"),"Norsk referansepris · nettpris");
});
