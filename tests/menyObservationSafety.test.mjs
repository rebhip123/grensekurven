import test from "node:test";
import assert from "node:assert/strict";
import {ordinaryMenyObservation,verifiedReplacement} from "../base44/shared/menyObservationSafety.js";
import {readFileSync} from "node:fs";
const expected={product_id:"p",store_id:"s",source:"meny",currency:"NOK",price:40,price_type:"regular",price_basis:"package",is_current:true,source_url:"https://meny.no/varer/cola-5000112637397",channel:"online",confirmed_at:"2026-12-08T06:00:00.000Z",fetched_at:"2026-12-08T06:00:00.000Z"};
const row={...expected,id:"new"};
test("read-back permits retirement only for the exact persisted replacement",()=>{
 assert.equal(verifiedReplacement(expected,[row],"old"),true);
 assert.equal(verifiedReplacement(expected,[],"old"),false);
 assert.equal(verifiedReplacement(expected,[{...row,id:"old"}],"old"),false);
 assert.equal(verifiedReplacement(expected,[row,{...row,id:"duplicate"}],"old"),false);
});
test("partial write and incorrect product/store/price/timestamp never retire old prices",()=>{
 for(const patch of [{product_id:"other"},{store_id:"other"},{price:41},{confirmed_at:"2026-12-07"},{fetched_at:"2026-12-07"},{is_current:false},{currency:"SEK"},{source:"manual"},{source_url:"wrong"},{channel:"store"},{is_demo:true},{is_sample:true}])
  assert.equal(verifiedReplacement(expected,[{...row,...patch}],"old"),false);
});
test("do not treat member, bundle, campaign or mis-sourced records as ordinary MENY rows",()=>{
 assert.equal(ordinaryMenyObservation(row,"s"),true);
 for(const patch of [{price_type:"offer"},{price_type:"member"},{price_basis:"bundle"},{membership_required:true},{valid_until:"2026-12-13"},{conditions:"member"},{max_packages:3},{min_packages:2},{source:"oda"}])
  assert.equal(ordinaryMenyObservation({...row,...patch},"s"),false);
});
test("importer verifies persisted data after create and before archive, and blocks ambiguous current rows",()=>{
 const s=readFileSync(new URL("../base44/shared/norwegian.ts",import.meta.url),"utf8");
 assert.ok(s.indexOf("PriceObservations.bulkCreate(obsToCreate)")<s.indexOf("const persisted = await chunkedFilter"));
 assert.ok(s.indexOf("const persisted = await chunkedFilter")<s.indexOf("PriceObservations.updateMany("));
 assert.match(s,/if \(verifiedIds.length\) await/);
 assert.match(s,/if \(ambiguousCurrent.has\(product.id\)\)/);
});
