import test from "node:test";
import assert from "node:assert/strict";
import {removedItemSnapshot,restoreRemovedItem} from "../src/lib/shoppingUndo.js";
import {guestEntities,GUEST_LIST} from "../src/lib/guestList.js";
test("restore uses exactly writable fields and refuses another list",async()=>{
 const row={id:"old",list_id:"mine",product_id:"p",quantity:2,checked:true,desired_quantity:1.5,desired_unit:"kg",personal_no_price:59,personal_no_price_recorded_at:"2026-12-14T00:00:00Z",created_by_id:"secret",created_date:"old"};
 const expected={list_id:"mine",product_id:"p",quantity:2,checked:true,desired_quantity:1.5,desired_unit:"kg",personal_no_price:59,personal_no_price_recorded_at:"2026-12-14T00:00:00Z"};
 const snapshot=removedItemSnapshot(row,"mine");
 assert.deepEqual(snapshot,expected);
 let calls=0; const entities={ShoppingListItems:{create:async fields=>{calls++;assert.deepEqual(fields,expected);return {...fields,id:"new"}}}};
 await assert.rejects(restoreRemovedItem(entities,snapshot,"other"));
 assert.equal(calls,0);
 assert.equal((await restoreRemovedItem(entities,snapshot,"mine")).id,"new");
 assert.equal(calls,1);
});
test("restore guest custom item preserves quantity and completion",async()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 let n=0;const e=guestEntities({},storage,()=>String(++n));
 const old=await e.ShoppingListItems.create({list_id:GUEST_LIST,product_id:"custom:manual",custom_name:"Egg",quantity:3,checked:true});
 const snap=removedItemSnapshot(old,GUEST_LIST);
 await e.ShoppingListItems.delete(old.id);
 const row=await restoreRemovedItem(e,snap,GUEST_LIST);
 assert.notEqual(row.id,old.id);
 assert.deepEqual(row,{...snap,id:row.id});
 assert.deepEqual((await e.ShoppingListItems.filter({list_id:GUEST_LIST})).items,[row]);
});
test("ambiguous create failure never automatically retries",async()=>{
 let calls=0;
 const e={ShoppingListItems:{create:async()=>{calls++;throw Error("network")}}};
 await assert.rejects(restoreRemovedItem(e,{list_id:"a",product_id:"p",quantity:1},"a"));
 assert.equal(calls,1);
});
