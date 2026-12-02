import test from "node:test";
import assert from "node:assert/strict";
import {BORDER_SHOPPING_LINKS,borderShoppingUrl} from "../src/lib/borderShoppingLinks.js";
import {productMatchesQuery} from "../base44/shared/catalogPolicy.js";
test("shortcuts navigate to the existing Swedish catalogue with a real query",()=>{
  assert.equal(new Set(BORDER_SHOPPING_LINKS.map(p=>p.query)).size,8);
  for(const item of BORDER_SHOPPING_LINKS){
    const url=new URL(borderShoppingUrl(item.query),"https://example.invalid");
    assert.equal(url.pathname,"/sok");
    assert.equal(url.searchParams.get("land"),"SE");
    assert.equal(url.searchParams.get("q"),item.query);
  }
});
test("shortcut search terms match representative Swedish names",()=>{
  const examples=["Nötfärs 12%","Bacon","Ost Gouda","Pepsi Max","Kaffe","Godis","Libero blöjor","Pasta"];
  BORDER_SHOPPING_LINKS.forEach((item,i)=>assert.equal(productMatchesQuery({name:examples[i]},item.query),true,item.query));
});
