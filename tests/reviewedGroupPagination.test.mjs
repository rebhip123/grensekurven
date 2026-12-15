import test from "node:test";
import assert from "node:assert/strict";
import { loadReviewedRows } from "../src/lib/comparisonPagination.js";
test("116 reviewed IDs are loaded in bounded chunks and all pages retained",async()=>{
 const ids=Array.from({length:116},(_,i)=>"p"+i),calls=[];
 const entity={filter:async(q,opt)=>{
  const chunk=q.id.$in;calls.push({chunk,cursor:opt.cursor});
  const rows=chunk.map(id=>({id}));
  return opt.cursor?{items:rows.slice(20),has_more:false}:{items:rows.slice(0,20),has_more:rows.length>20,next_cursor:rows.length>20?"second":null};
 }};
 const rows=await loadReviewedRows(entity,"id",ids,{limit:20});
 assert.deepEqual(rows.map(r=>r.id),ids);
 assert.deepEqual(calls.filter(c=>!c.cursor).map(c=>c.chunk.length),[50,50,16]);
});
test("missing products, foreign IDs and duplicate observations fail closed",async()=>{
 const make=items=>({filter:async()=>({items,has_more:false})});
 await assert.rejects(loadReviewedRows(make([{id:"a"}]),"id",["a","b"],{}));
 await assert.rejects(loadReviewedRows(make([{id:"c"}]),"id",["a"],{}));
 await assert.rejects(loadReviewedRows(make([{id:"o",product_id:"a"},{id:"o",product_id:"a"}]),"product_id",["a"],{}));
 await assert.rejects(loadReviewedRows(make([{id:"o",product_id:"c"}]),"product_id",["a"],{}));
});
test("products without prices are allowed but broken pagination is not",async()=>{
 const entity={filter:async()=>({items:[],has_more:false})};
 assert.deepEqual(await loadReviewedRows(entity,"product_id",["a"],{}),[]);
 await assert.rejects(loadReviewedRows({filter:async()=>({items:[],has_more:true})},"product_id",["a"],{}));
});
