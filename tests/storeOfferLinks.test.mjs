import test from "node:test";
import assert from "node:assert/strict";
import {OFFER_AREAS,resolveOfferArea} from "../src/lib/storeOfferLinks.js";
test("official offer directory covers five regions and twelve entries",()=>{
 assert.deepEqual(OFFER_AREAS.map(a=>a.id),["nordby","svinesund","stromstad","charlottenberg","tocksfors"]);
 const stores=OFFER_AREAS.flatMap(a=>a.stores);
 assert.equal(stores.length,12);
 assert.equal(new Set(stores.map(s=>s.id)).size,12);
 assert.equal(new Set(stores.map(s=>s.url)).size,11);
 const allowed=new Set(["www.nordbysupermarket.se","www.maximatnordby.se","www.maximatsvinesund.se","nordby.se","www.eurocash.se","www.granskop.se","tocksforsshopping.se","www.ica.se"]);
 for(const s of stores){const u=new URL(s.url);assert.equal(u.protocol,"https:");assert.ok(allowed.has(u.hostname));assert.equal(u.username+u.password+u.search+u.hash,"");}
});
test("unknown or missing stored region defaults safely to Nordby",()=>{
 for(const id of [null,undefined,"invalid","https://example.com"])assert.equal(resolveOfferArea(id).id,"nordby");
 assert.equal(resolveOfferArea("tocksfors").id,"tocksfors");
});

test("Strömstad directory retains Eurocash and links to the exact ICA store, not a copied price feed",()=>{
 const stores=resolveOfferArea("stromstad").stores;
 assert.ok(stores.some(s=>s.id==="eurocash-stromstad"));
 assert.equal(stores.find(s=>s.id==="ica-kvantum-stromstad")?.url,"https://www.ica.se/erbjudanden/ica-kvantum-stromstad-1003740/");
});

import { ALL_OFFER_AREAS, resolveOfferAreaSelection, registeredOfferArea, offersForArea } from "../src/lib/storeOfferLinks.js";
test("registered offers are assigned only by an explicit, unambiguous place",()=>{
 const data=[
  {id:"a",store_name:"MaxiMat Nordby"},
  {id:"b",store_name:"MaxiMat Svinesund"},
  {id:"c",store_name:"ICA Kvantum Strömstad"},
  {id:"d",store_name:"Eurocash Töcksfors Handelspark"},
  {id:"e",store_name:"MaxiMat"},
  {id:"f",store_name:"Nordby / Strömstad"},
  {id:"g",store_name:"Eurocash Charlottenberg"}
 ];
 assert.deepEqual(data.map(registeredOfferArea),["nordby","svinesund","stromstad","tocksfors",null,null,"charlottenberg"]);
 assert.deepEqual(offersForArea(data,"nordby").map(x=>x.id),["a"]);
 assert.deepEqual(offersForArea(data,"stromstad").map(x=>x.id),["c"]);
 assert.deepEqual(offersForArea(data,ALL_OFFER_AREAS),data);
 assert.equal(resolveOfferAreaSelection(ALL_OFFER_AREAS),ALL_OFFER_AREAS);
 assert.equal(resolveOfferAreaSelection("unknown"),"nordby");
});
