import test from "node:test";
import assert from "node:assert/strict";
import {favoriteScope, readFavorites, setFavorite} from "../src/lib/favorites.js";
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test("scope only uses checked session, guest and accounts separate",()=>{
  assert.equal(favoriteScope({authChecked:false}),null);
  assert.equal(favoriteScope({authChecked:true,authError:true}),null);
  assert.equal(favoriteScope({authChecked:true,isAuthenticated:true}),null);
  assert.equal(favoriteScope({authChecked:true,isAuthenticated:false}),"guest");
  assert.equal(favoriteScope({authChecked:true,isAuthenticated:true,user:{id:"a"}}),"account:a");
  const s=memory();
  setFavorite("guest","p1",true,s);
  setFavorite("guest","p1",true,s);
  setFavorite("account:a","p2",true,s);
  assert.deepEqual(readFavorites("guest",s),["p1"]);
  assert.deepEqual(readFavorites("account:a",s),["p2"]);
  assert.deepEqual(readFavorites("account:b",s),[]);
  assert.deepEqual(setFavorite("guest","p1",false,s),[]);
  assert.deepEqual(readFavorites("account:a",s),["p2"]);
});
test("invalid data and unavailable storage never pretend success or overwrite",()=>{
  const s=memory(),key="grensekurven-favorites-v1:guest";
  assert.throws(()=>setFavorite("guest","custom:manual",true,s));
  assert.throws(()=>setFavorite(null,"p",true,s));
  s.setItem(key,"broken");
  assert.throws(()=>setFavorite("guest","p",true,s));
  assert.equal(s.getItem(key),"broken");
  assert.throws(()=>setFavorite("guest","p",true,{getItem:()=>null,setItem:()=>{throw Error("denied")}}));
});
test("limit favorites without losing older items",()=>{
  const s=memory();
  for(let n=0;n<100;n++)setFavorite("guest","p"+n,true,s);
  assert.throws(()=>setFavorite("guest","overflow",true,s));
  assert.equal(readFavorites("guest",s).length,100);
});
