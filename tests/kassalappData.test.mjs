import test from "node:test";
import assert from "node:assert/strict";
import {kassalUnitMap,kassalPrice,kassalStore,positiveNumber} from "../base44/shared/kassalappData.js";
import {readFileSync} from "node:fs";
test("hectograms convert to grams and centilitres to millilitres",()=>{
 assert.deepEqual(kassalUnitMap("hg"),{qtyUnit:"g",qtyFactor:100,unitPriceUnit:"kg"});
 assert.deepEqual(kassalUnitMap("cl"),{qtyUnit:"ml",qtyFactor:10,unitPriceUnit:"l"});
 assert.equal(kassalUnitMap("dl").qtyFactor,.1);
 assert.equal(kassalUnitMap("unknown").unitPriceUnit,null);
});
test("numeric and documented object price shapes remain unconfirmed",()=>{
 assert.deepEqual(kassalPrice({current_price:89.9,current_unit_price:14.98,updated_at:"2026-12-01"}),{price:89.9,unitPrice:14.98,date:"2026-12-01",confirmedAt:null});
 assert.deepEqual(kassalPrice({current_price:{price:91,unit_price:195.7,date:"2023-09-07T02:57:39Z"},updated_at:"2026-12-02"}),{price:91,unitPrice:195.7,date:"2023-09-07T02:57:39Z",confirmedAt:null});
});
test("invalid prices cannot become observations",()=>{
 for(const price of [null,0,-1,true,[],{},Infinity,"","NaN","0x12"])assert.equal(kassalPrice({current_price:price}).price,null);
 assert.equal(positiveNumber("0.5"),0.5);
 assert.equal(kassalPrice({current_price:{price:8,date:"bad"}}).date,null);
});
test("only a single actual store is used, never vendor fallback",()=>{
 assert.deepEqual(kassalStore({store:{name:"MENY",code:"MENY_NO"}}),{name:"MENY",code:"MENY_NO"});
 assert.deepEqual(kassalStore({store:[{name:"SPAR"}]}),{name:"SPAR",code:null});
 for(const row of [{vendor:"Producer"},{store:[]},{store:[{name:"A"},{name:"B"}]},{store:{name:""}}])assert.equal(kassalStore(row),null);
});
test("importer uses normalizers and does not overwrite existing images",()=>{
 const source=readFileSync("base44/shared/kassalapp.ts","utf8");
 assert.match(source,/kassalPrice\(item\)/);
 assert.match(source,/kassalStore\(item\)/);
 assert.match(source,/confirmed_at: parsed.confirmedAt/);
 assert.doesNotMatch(source,/image_url\s*:/);
 assert.match(source,/if \(parsed.price != null && storeEntry\)/);
});
