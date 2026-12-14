import test from "node:test";
import assert from "node:assert/strict";
import {guestChecklistRows,readGuestNames,rememberGuestNames} from "../src/lib/guestChecklist.js";
import {savingTotals,swedishEstimate} from "../src/lib/shopping.js";
test("guest checklist preserves quantities and completion but cannot invent prices",()=>{
 const items=[{id:"1",product_id:"p",quantity:3,checked:true,personal_no_price:100},{id:"2",product_id:"custom:manual",custom_name:"Egg",quantity:2},{id:"3",product_id:"missing",quantity:1,desired_quantity:2,desired_unit:"kg"}];
 const rows=guestChecklistRows(items,{p:"Kaffe"});
 assert.equal(rows[0].name,"Kaffe");
 assert.equal(rows[1].name,"Egg");
 assert.equal(rows[2].name,"Lagret vare – navn ikke tilgjengelig");
 assert.deepEqual(rows.map(r=>r.item),items);
 assert.equal(savingTotals(rows).saving,null);
 assert.deepEqual(swedishEstimate(rows),{estimate:null,coverage:0,total:3});
});
test("optional cache keeps names only, excludes custom and unrelated products",()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 const items=[{product_id:"p"},{product_id:"custom:manual",custom_name:"private"}];
 rememberGuestNames(items,{p:{name:"Kaffe",price:99},unrelated:{name:"Other"}},storage);
 assert.deepEqual(readGuestNames(storage),{p:"Kaffe"});
 rememberGuestNames(items,{},storage);
 assert.deepEqual(readGuestNames(storage),{p:"Kaffe"});
 rememberGuestNames([],{},storage);
 assert.deepEqual(readGuestNames(storage),{});
});
test("malformed or inaccessible name cache does not block checklist",()=>{
 assert.deepEqual(readGuestNames({getItem:()=>"{broken"}),{});
 assert.deepEqual(readGuestNames({getItem:()=>{throw Error("denied")}}),{});
 assert.doesNotThrow(()=>rememberGuestNames([{product_id:"p"}],{p:{name:"Kaffe"}},{getItem:()=>null,setItem:()=>{throw Error("denied")}}));
});
