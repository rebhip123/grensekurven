import test from "node:test";
import assert from "node:assert/strict";
import {collectMatchPages,proposeImportMatches} from "../base44/shared/importMatchCandidates.js";
const no={id:"n",name:"NAN Pro 2 SensiPro pulver",brand:"NAN",country:"NO",quantity:800,unit:"g",barcode:"12345678"};
const se={...no,id:"s",country:"SE"};
test("candidate lookup reads beyond first 500",async()=>{
  const all=Array.from({length:562},(_,i)=>({id:String(i)}));
  const entity={filter:async(q,{limit,cursor})=>{const i=Number(cursor||0);return {items:all.slice(i,i+limit),next_cursor:i+limit<all.length?String(i+limit):null}}};
  assert.equal((await collectMatchPages(entity,{})).length,562);
});
test("incomplete or cyclic lookup fails rather than silently truncating",async()=>{
  const entity={filter:async()=>({items:[],next_cursor:"same"})};
  await assert.rejects(collectMatchPages(entity,{}),/Gjentatt/);
  await assert.rejects(collectMatchPages(entity,{}, {maxPages:1}),/Ufullstendig/);
});
test("MME identity is pending only and conflicting stage is excluded",()=>{
  const result=proposeImportMatches({norwegian:[no],swedish:[se,{...se,id:"wrong",name:"NAN Pro 1 SensiPro pulver"}]});
  assert.deepEqual(result.map(p=>[p.se_product_id,p.status]),[["s","pending"]]);
});
test("existing decisions and demo/uncertain/variant group products are excluded",()=>{
  const result=proposeImportMatches({norwegian:[no],swedish:[se,{...se,id:"demo",is_demo:true},{...se,id:"uncertain",package_uncertain:true},{...se,id:"group",is_variant_group:true}],existing:[{no_product_id:"n",se_product_id:"s",status:"rejected"}]});
  assert.deepEqual(result,[]);
});
test("targeted import preserves exact-barcode restriction",()=>{
  assert.deepEqual(proposeImportMatches({norwegian:[no],swedish:[{...se,barcode:"87654321"}],targeted:true}),[]);
});
