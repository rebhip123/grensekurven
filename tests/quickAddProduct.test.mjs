import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { quickAddProduct } from "../src/lib/quickAddProduct.js";
const se = {id:"se", country:"SE", name:"Kaffe", quantity:500, unit:"g"};
const no = {...se,id:"no",country:"NO"};
const vm = product => ({product,display:{price:50}});
test("hurtigvalg bruker svensk pakning, også fra norsk godkjent varepar",()=>{
 assert.equal(quickAddProduct(vm(se)),se);
 assert.equal(quickAddProduct(vm(no)),null);
 assert.equal(quickAddProduct({...vm(no),pair:{se:{product:se,available:true}}}),se);
 assert.equal(quickAddProduct({...vm(no),pair:{se:{product:se,available:false}}}),null);
});
test("hurtigvalg utelater usikre pakninger, veievarer, babyvarer og eksempeldata",()=>{
 for(const fields of [{sold_by_weight:true},{package_uncertain:true},{is_variant_group:true},{is_demo:true},{quantity:0},{quantity:undefined},{unit:"?"},{name:"BabySemp 1"}])
  assert.equal(quickAddProduct(vm({...se,...fields})),null,JSON.stringify(fields));
 assert.equal(quickAddProduct({...vm(se),demo:true}),null);
 assert.equal(quickAddProduct({product:se}),null);
});
test("hurtigknappen ligger utenfor varekortets åpningsknapp og gjenbruker lagringsflyten",()=>{
 const source=readFileSync("src/components/ProductRow.jsx","utf8");
 assert.match(source,/<\/button>\s*\{quickAdd && <AddToListButton productId=\{quickAdd.id\}/);
 assert.match(readFileSync("src/pages/Search.jsx","utf8"),/aria-label="Tøm søk" onClick=\{\(\) => change\("q", ""\)\}/);
});
