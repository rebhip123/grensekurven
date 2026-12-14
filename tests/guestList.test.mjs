import test from "node:test";
import assert from "node:assert/strict";
import {guestEntities,GUEST_KEY,GUEST_LIST,GUEST_USER} from "../src/lib/guestList.js";
import {addProductToList,addFromCard} from "../src/lib/listSave.js";
import {clearPrivateSessionData} from "../src/lib/sessionExit.js";
import {loadListSummary} from "../src/lib/homeListSummary.js";
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test("guest adapter persists independently and never calls private entities",async()=>{
 const local=storage();let i=0;const pub={Products:{},PriceObservations:{},ProductMatches:{},ExchangeRates:{},get ShoppingListItems(){throw Error("private")},get ShoppingLists(){throw Error("private")}};
 const entities=guestEntities(pub,local,()=>String(++i));
 await addProductToList(entities,{userId:GUEST_USER,productId:"p1",packages:1});
 await entities.ShoppingListItems.update("1",{checked:true});
 await addProductToList(entities,{userId:GUEST_USER,productId:"p1",packages:2});
 const reopened=guestEntities(pub,local);
 assert.deepEqual((await reopened.ShoppingListItems.filter({list_id:GUEST_LIST})).items,[{id:"1",list_id:GUEST_LIST,product_id:"p1",quantity:3,checked:false}]);
 await reopened.ShoppingListItems.delete("1");
 assert.deepEqual(JSON.parse(local.getItem(GUEST_KEY)),[]);
});
test("corrupt or unavailable storage is not overwritten or treated as successful",async()=>{
 const local=storage();local.setItem(GUEST_KEY,"broken");
 const e=guestEntities({},local,()=>"1");
 await assert.rejects(e.ShoppingListItems.create({product_id:"p",quantity:1}));
 assert.equal(local.getItem(GUEST_KEY),"broken");
 const denied=guestEntities({}, {getItem:()=>null,setItem:()=>{throw Error("denied")}},()=>"1");
 await assert.rejects(denied.ShoppingListItems.create({product_id:"p",quantity:1}));
});
test("local rows cannot be changed to another list or product",async()=>{
 const local=storage(),e=guestEntities({},local,()=>"row");
 await e.ShoppingListItems.create({product_id:"p",quantity:1});
 const row=await e.ShoppingListItems.update("row",{list_id:"private",product_id:"other",checked:true,created_by_id:"other"});
 assert.equal(row.list_id,GUEST_LIST);assert.equal(row.product_id,"p");assert.equal(row.checked,true);assert.equal(row.created_by_id,undefined);
 assert.deepEqual((await e.ShoppingListItems.filter({list_id:"private"})).items,[]);
});

test("guest quick add saves locally without login or private access, and home summary uses the same list",async()=>{
 const local=storage();
 const pub={Products:{filter:async()=>({items:[]})},ProductMatches:{filter:async()=>({items:[]})},PriceObservations:{filter:async()=>({items:[]})},ExchangeRates:{filter:async()=>({items:[]})},get ShoppingListItems(){throw Error("private")},get ShoppingLists(){throw Error("private")}};
 const entities=guestEntities(pub,local,()=>"row");
 const result=await addFromCard({auth:{isAuthenticated:async()=>false,me:()=>{throw Error("private")},redirectToLogin:()=>{throw Error("redirect")}},entities:pub,productId:"p",localGuest:{entities,userId:GUEST_USER}});
 assert.equal(result.redirected,false);
 const {raw}=await loadListSummary(entities,GUEST_USER);
 assert.equal(raw.items[0].product_id,"p");
 assert.equal(raw.items[0].quantity,1);
 clearPrivateSessionData();
 assert.equal(JSON.parse(local.getItem(GUEST_KEY)).length,1);
});
