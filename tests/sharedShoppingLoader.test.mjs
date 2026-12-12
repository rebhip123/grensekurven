import test from "node:test";
import assert from "node:assert/strict";
import { loadShoppingData, loadListSummary, summarizeList } from "../src/lib/homeListSummary.js";

function fixture() {
  const calls = [];
  const pages = (name, first, second = []) => ({
    async filter(query, options) {
      calls.push({name, query, options});
      if (options.cursor) return {items: second, has_more: false};
      return {items: first, has_more: second.length > 0, next_cursor: second.length ? "next" : null};
    }
  });
  const entities = {
    ShoppingLists: pages("lists", [{id:"list"}]),
    ShoppingListItems: pages("items", [{id:"i1",product_id:"se1",quantity:1}], [{id:"i2",product_id:"se2",quantity:1}]),
    Products: { async filter(query, options) {
      calls.push({name:"products",query,options});
      const ids = query.id.$in;
      const id = ids[options.cursor ? 1 : 0];
      return {items: [{id,country:id.startsWith("se")?"SE":"NO",quantity:500,unit:"g"}],has_more:!options.cursor && ids.length>1,next_cursor:!options.cursor && ids.length>1?"next":null};
    }},
    ProductMatches: pages("matches", [{id:"m1",status:"approved",no_product_id:"no1",se_product_id:"se1"}], [{id:"m2",status:"approved",no_product_id:"no2",se_product_id:"se2"}]),
    PriceObservations: pages("prices", [{id:"p1",product_id:"se1"}], [{id:"p2",product_id:"se2"}]),
    ExchangeRates: pages("rates", [{rate:95,rate_date:"2026-12-10"}]),
  };
  return {entities,calls};
}
test("both screens load every page of items, products, matches and observations with the latest rate", async () => {
  const {entities,calls} = fixture();
  const raw = await loadShoppingData(entities,"list");
  assert.equal(raw.items.length,2);
  assert.deepEqual(Object.keys(raw.productsById).sort(),["no1","no2","se1","se2"]);
  assert.deepEqual(raw.matchByProduct.se2.map(m=>m.id),["m2"]);
  assert.deepEqual(raw.matchByProduct.no2.map(m=>m.id),["m2"]);
  assert.equal(raw.obsByProduct.se2[0].id,"p2");
  assert.equal(raw.rateRow.rate_date,"2026-12-10");
  assert.equal(calls.find(c=>c.name==="rates").options.sort,"-rate_date");
  const home = await loadListSummary(entities,"user");
  assert.deepEqual(home.raw,raw);
  assert.deepEqual(home.summary,summarizeList(raw));
});
test("incomplete pagination fails instead of returning a partial total", async () => {
  const {entities} = fixture();
  entities.ShoppingListItems.filter = async () => ({items:[{id:"i1",product_id:"se1"}],has_more:true,next_cursor:null});
  await assert.rejects(loadShoppingData(entities,"list"),/sidepeker/);
});
test("empty list avoids product queries",async()=>{
  const {entities,calls}=fixture();
  entities.ShoppingListItems.filter=async()=>({items:[],has_more:false});
  const home=await loadListSummary(entities,"user");
  assert.deepEqual(home.summary,{count:0});
  assert.equal(home.raw,null);
  assert.equal(calls.some(c=>c.name==="products"),false);
});

test("shared loader retains several approved edges for one SKU across pages", async () => {
  const {entities} = fixture();
  entities.ProductMatches.filter = async (_query, options) => options.cursor
    ? {items:[{id:"m2",status:"approved",no_product_id:"no1",se_product_id:"se2"}],has_more:false}
    : {items:[{id:"m1",status:"approved",no_product_id:"no1",se_product_id:"se1"}],has_more:true,next_cursor:"next"};
  const raw = await loadShoppingData(entities,"list");
  assert.deepEqual(raw.matchByProduct.no1.map(m=>m.id),["m1","m2"]);
  assert.deepEqual(raw.matchByProduct.se1.map(m=>m.id),["m1"]);
  assert.deepEqual(raw.matchByProduct.se2.map(m=>m.id),["m2"]);
});
