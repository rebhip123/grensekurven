import test from "node:test";
import assert from "node:assert/strict";
import {syncPrimatQueries} from "../base44/shared/primat.ts";
import {memoryClient} from "./helpers.mjs";

// The retired active-import regression remains in Git history.
// New invariant: a retired source must never update or delete historical data.
test("disabled Primat makes no requests and preserves existing catalogue and prices",async()=>{
 const db=memoryClient({Products:[{id:"p",source:"primat"}],PriceObservations:[{id:"o",product_id:"p",source:"primat",price:20,is_current:true}]},1);
 const before=JSON.stringify(db.data);
 const oldFetch=globalThis.fetch;
 let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error("unexpected external request");};
 try{
  const result=await syncPrimatQueries(db,["test"]);
  assert.equal(result.summary.status,"error");
  assert.equal(result.summary.products_fetched,0);
  assert.equal(result.summary.observations_created,0);
  assert.match(result.summary.errors[0],/deaktivert/);
  assert.equal(calls,0);
  assert.equal(JSON.stringify(db.data),before);
 }finally{globalThis.fetch=oldFetch;}
});
