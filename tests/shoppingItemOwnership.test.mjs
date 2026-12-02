import test from "node:test";
import assert from "node:assert/strict";
import {writeShoppingItem} from "../base44/shared/shoppingItemWrite.js";
import {shoppingEntities} from "../src/lib/shoppingItemClient.js";
import {readFileSync} from "node:fs";

function setup(){
  const lists=[{id:"la",created_by_id:"a"},{id:"lb",created_by_id:"b"}];
  const rows=[{id:"service-a",created_by_id:"service-account",owner_user_id:"a",list_id:"la",product_id:"p",quantity:1},{id:"service-unassigned",created_by_id:"service-account",list_id:"la",product_id:"p",quantity:1},{id:"cross-list",created_by_id:"b",list_id:"la",product_id:"p",quantity:1},{id:"ia",created_by_id:"a",list_id:"la",product_id:"p",quantity:2},{id:"ib",created_by_id:"b",list_id:"lb",product_id:"p",quantity:1}];
  const writes=[];
  const entities={
    ShoppingLists:{get:async id=>lists.find(r=>r.id===id)},
    Products:{get:async id=>id==="p"?{id}:null},
    ShoppingListItems:{
      get:async id=>rows.find(r=>r.id===id),
      create:async fields=>{writes.push(fields);return {...fields,id:"new",created_by_id:"service-account"}},
      update:async (id,fields)=>{writes.push(fields);return {...rows.find(r=>r.id===id),...fields}},
      delete:async id=>{writes.push(id)}
    }
  };
  const call=(user,body)=>writeShoppingItem({user,body,entities,now:()=>new Date("2026-12-02T10:00:00Z")});
  return {call,writes};
}
const a={id:"a"},b={id:"b"};
const create=(list_id,extra={})=>({action:"create",fields:{list_id,product_id:"p",quantity:1,...extra}});
test("own list: create with server-derived owner",async()=>{const {call,writes}=setup();const r=await call(a,create("la"));assert.equal(r.status,200);assert.equal(writes[0].owner_user_id,"a");assert.equal(r.body.item.created_by_id,"service-account");assert.equal(r.body.item.owner_user_id,"a");assert.equal(writes[0].created_by_id,undefined)});
test("foreign list creation denied",async()=>{const {call,writes}=setup();assert.equal((await call(b,create("la"))).status,404);assert.equal(writes.length,0)});
test("foreign item update and delete denied",async()=>{const {call,writes}=setup();for(const action of ["update","delete"])assert.equal((await call(b,{action,id:"ia",fields:{quantity:2}})).status,404);assert.equal(writes.length,0)});
test("cannot reassign parent, product, or owner",async()=>{const {call,writes}=setup();for(const fields of [{list_id:"lb"},{product_id:"other"},{created_by_id:"b"},{owner_user_id:"b"},{id:"ib"}])assert.equal((await call(a,{action:"update",id:"ia",fields})).status,400);assert.equal((await call(a,create("la",{created_by_id:"b"}))).status,400);assert.equal((await call(a,create("la",{owner_user_id:"b"}))).status,400);assert.equal(writes.length,0)});
test("own quantity and price update preserves fixed identifiers",async()=>{const {call,writes}=setup();const r=await call(a,{action:"update",id:"ia",fields:{quantity:3,list_id:"la",product_id:"p",personal_no_price:30,personal_no_price_recorded_at:"untrusted"}});assert.equal(r.status,200);assert.deepEqual(writes[0],{quantity:3,personal_no_price:30,personal_no_price_recorded_at:"2026-12-02T10:00:00.000Z"})});
test("clearing private price and desired amount works",async()=>{const {call,writes}=setup();assert.equal((await call(a,{action:"update",id:"ia",fields:{personal_no_price:null,personal_no_price_recorded_at:null,desired_quantity:null,desired_unit:null}})).status,200);assert.equal(writes[0].personal_no_price_recorded_at,null)});
test("anonymous and invalid quantities rejected before writes",async()=>{const {call,writes}=setup();assert.equal((await call(null,create("la"))).status,401);for(const quantity of [0,100,1.5,"2",null])assert.equal((await call(a,create("la",{quantity}))).status,400);assert.equal(writes.length,0)});
test("own item delete works",async()=>{const {call,writes}=setup();assert.equal((await call(a,{action:"delete",id:"ia"})).status,200);assert.deepEqual(writes,["ia"])});
test("frontend routes all three item writes to authenticated function",async()=>{const calls=[];const c=shoppingEntities({entities:{ShoppingLists:{},ShoppingListItems:{}},functions:{invoke:async (name,body)=>{calls.push({name,body});return {data:{item:null}}}}});await c.ShoppingListItems.create({quantity:1});await c.ShoppingListItems.update("i",{quantity:2});await c.ShoppingListItems.delete("i");assert.deepEqual(calls.map(x=>x.body.action),["create","update","delete"]);assert.ok(calls.every(x=>x.name==="writeShoppingItem"))});
test("direct item mutation rules require admin",()=>{const s=JSON.parse(readFileSync("base44/entities/ShoppingListItems.jsonc","utf8"));for(const action of ["create","update","delete"])assert.deepEqual(s.rls[action],{user_condition:{role:"admin"}})});

test("service-created item belongs to explicit owner, not technical creator",async()=>{const {call,writes}=setup();assert.equal((await call(a,{action:"update",id:"service-a",fields:{quantity:3}})).status,200);assert.equal((await call(b,{action:"update",id:"service-a",fields:{quantity:4}})).status,404);assert.equal((await call(b,{action:"delete",id:"service-a"})).status,404);assert.equal((await call(a,{action:"delete",id:"service-a"})).status,200);assert.deepEqual(writes,[{quantity:3},"service-a"])});
test("unassigned service rows and legacy foreign-parent rows are not silently claimed",async()=>{const {call,writes}=setup();for(const [user,id] of [[a,"service-unassigned"],[a,"cross-list"],[b,"cross-list"]])assert.equal((await call(user,{action:"update",id,fields:{quantity:3}})).status,404);assert.equal(writes.length,0)});
test("explicit owner read rule preserves legacy creator and admin access",()=>{const s=JSON.parse(readFileSync("base44/entities/ShoppingListItems.jsonc","utf8"));assert.ok(s.properties.owner_user_id);assert.deepEqual(s.rls.read.$or,[{created_by_id:"{{user.id}}"},{"data.owner_user_id":"{{user.id}}"},{user_condition:{role:"admin"}}]);assert.ok(!s.required.includes("owner_user_id"))});
