import test from "node:test";
import assert from "node:assert/strict";
import { addCustomShoppingItem, CUSTOM_PRODUCT_ID, normalizeCustomName } from "../src/lib/customShoppingItem.js";
import { guestEntities, GUEST_KEY, GUEST_LIST, GUEST_USER } from "../src/lib/guestList.js";
import { loadListSummary } from "../src/lib/homeListSummary.js";
import { buildShoppingRows, savingTotals, swedishEstimate } from "../src/lib/shopping.js";
import { addProductToList } from "../src/lib/listSave.js";

test("custom item name is validated, private and never priced or sent to catalogue", async () => {
  const data = new Map();
  const storage = {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const forbidden = {filter:async()=>{throw Error("custom item reached catalogue")}};
  const pub = {Products:forbidden, ProductMatches:forbidden, PriceObservations:forbidden, ExchangeRates:{filter:async()=>({items:[]})},get ShoppingListItems(){throw Error("private access")}};
  const entities = guestEntities(pub, storage, ()=>"own-1");
  for (const invalid of ["   ", "x".repeat(81), null, 12]) await assert.rejects(addCustomShoppingItem(entities,GUEST_LIST,invalid));
  assert.equal(storage.getItem(GUEST_KEY),null);
  assert.equal(normalizeCustomName("  Egg   og brød  "),"Egg og brød");
  const row = await addCustomShoppingItem(entities,GUEST_LIST,"  Egg  ");
  assert.equal(row.custom_name,"Egg");
  assert.equal(row.product_id,CUSTOM_PRODUCT_ID);
  await entities.ShoppingListItems.update(row.id,{quantity:2,checked:true});
  const reopened = guestEntities(pub,storage);
  const {summary,raw} = await loadListSummary(reopened,GUEST_USER);
  assert.deepEqual(summary,{count:1,priced:0,estimate:null,compared:0,saving:null,savingPct:null});
  assert.equal(raw.items[0].quantity,2);
  assert.equal(raw.items[0].checked,true);
  await assert.rejects(reopened.ShoppingListItems.update(row.id,{personal_no_price:25}));
  await assert.rejects(addProductToList(reopened,{userId:GUEST_USER,productId:CUSTOM_PRODUCT_ID}));
  const maliciousPrices = {[CUSTOM_PRODUCT_ID]:[{price:100}]};
  const rows = buildShoppingRows(raw.items,{[CUSTOM_PRODUCT_ID]:{name:"fake",country:"SE",quantity:1,unit:"stk"}},maliciousPrices,{},null);
  assert.equal(rows[0].custom,true);
  assert.equal(savingTotals(rows).saving,null);
  assert.deepEqual(swedishEstimate(rows),{estimate:null,coverage:0,total:1});
  await reopened.ShoppingListItems.delete(row.id);
  assert.deepEqual(JSON.parse(storage.getItem(GUEST_KEY)),[]);
});

test("account path writes only a single own-list row, no product or price creation",async()=>{
  const calls=[];
  const entities={ShoppingListItems:{create:async fields=>{calls.push(fields);return {...fields,id:"own"}}}};
  await addCustomShoppingItem(entities,"private-list","Tannkrem");
  assert.deepEqual(calls,[{list_id:"private-list",product_id:CUSTOM_PRODUCT_ID,custom_name:"Tannkrem",quantity:1,checked:false}]);
});
