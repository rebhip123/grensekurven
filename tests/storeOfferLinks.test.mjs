import test from "node:test";
import assert from "node:assert/strict";
import {OFFER_AREAS,resolveOfferArea} from "../src/lib/storeOfferLinks.js";
test("official offer directory covers five regions and eleven entries",()=>{
 assert.deepEqual(OFFER_AREAS.map(a=>a.id),["nordby","svinesund","stromstad","charlottenberg","tocksfors"]);
 const stores=OFFER_AREAS.flatMap(a=>a.stores);
 assert.equal(stores.length,11);
 assert.equal(new Set(stores.map(s=>s.id)).size,11);
 assert.equal(new Set(stores.map(s=>s.url)).size,10);
 const allowed=new Set(["www.nordbysupermarket.se","www.maximatnordby.se","www.maximatsvinesund.se","nordby.se","www.eurocash.se","www.granskop.se","tocksforsshopping.se"]);
 for(const s of stores){const u=new URL(s.url);assert.equal(u.protocol,"https:");assert.ok(allowed.has(u.hostname));assert.equal(u.username+u.password+u.search+u.hash,"");}
});
test("unknown or missing stored region defaults safely to Nordby",()=>{
 for(const id of [null,undefined,"invalid","https://example.com"])assert.equal(resolveOfferArea(id).id,"nordby");
 assert.equal(resolveOfferArea("tocksfors").id,"tocksfors");
});
