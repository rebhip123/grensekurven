import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {submitGroceryPriceFeedback} from "../base44/shared/groceryPriceFeedback.js";
const now=Date.parse("2026-12-14T12:00:00Z");
function fixture({rows=[],obs={id:"obs",product_id:"p",store_id:"s",store_name:"MaxiMat",currency:"SEK",price:49.95,price_basis:"package",is_current:true}}={}){
 const created=[];let reads=0;
 const args={user:{id:"u"},body:{observation_id:"obs",reason:"wrong_price"},now,
  reports:{filter:async()=>({items:rows}),create:async r=>{created.push(r);}},
  observations:{get:async()=>{reads++;return obs;}}};
 return {args,created,get reads(){return reads;}};
}
test("feedback creates private pending snapshot only",async()=>{
 const f=fixture();
 const result=await submitGroceryPriceFeedback(f.args);
 assert.equal(result.body.status,"ok");
 assert.equal(f.created.length,1);
 assert.equal(f.created[0].status,"pending");
 assert.equal(f.created[0].reported_price,49.95);
 assert.equal(f.created[0].reporter_id,"u");
 assert.equal(f.created[0].observation_id,"obs");
});
test("guest or forged fields never read or write observations",async()=>{
 for(const patch of [{user:null},{body:{observation_id:"obs",reason:"wrong_price",price:1}},{body:{observation_id:"obs",reason:"toString"}},{body:{observation_id:"obs",reason:["wrong_price"]}},{body:{observation_id:"obs",reason:"wrong_price",status:"reviewed"}}]){
  const f=fixture();const result=await submitGroceryPriceFeedback({...f.args,...patch});
  assert.ok([400,401].includes(result.httpStatus));assert.equal(f.created.length,0);assert.equal(f.reads,0);
 }
});
test("duplicate report acknowledged without new write and rate cap",async()=>{
 const recent={reporter_id:"u",created_date:"2026-12-14T11:00:00Z",observation_id:"obs",reason:"wrong_price"};
 const f=fixture({rows:[recent]});
 assert.equal((await submitGroceryPriceFeedback(f.args)).body.status,"already_reported");
 assert.equal(f.created.length,0);
 const g=fixture({rows:Array.from({length:5},(_,i)=>({...recent,observation_id:"x"+i}))});
 assert.equal((await submitGroceryPriceFeedback(g.args)).httpStatus,429);
 assert.equal(g.created.length,0);
});
test("invalid and noncurrent price rows cannot create reports",async()=>{
 for(const obs of [null,{id:"obs",is_current:false},{id:"different",is_current:true},{id:"obs",is_current:true,is_demo:true}]){
  const f=fixture({obs});assert.equal((await submitGroceryPriceFeedback(f.args)).httpStatus,404);assert.equal(f.created.length,0);
 }
});
test("entity only grants admins direct data access",()=>{
 const schema=JSON.parse(readFileSync(new URL("../base44/entities/GroceryPriceFeedback.jsonc",import.meta.url),"utf8"));
 for(const op of ["read","create","update","delete"])assert.deepEqual(schema.rls[op],{user_condition:{role:"admin"}});
});
