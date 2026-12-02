import test from "node:test";
import assert from "node:assert/strict";
import {productImageUrl} from "../src/lib/productImage.js";
test("keeps original HTTPS image URLs including encoded paths and query",()=>{
  const url="https://images.example.org/sku%201.jpg?v=2";
  assert.equal(productImageUrl({image_url:url}),url);
});
test("rejects missing, malformed, insecure and credentialed image URLs",()=>{
  for(const image_url of [null,undefined,{}, "", "/image.jpg", "http://example.org/x", "javascript:alert(1)", "data:image/png;base64,x","https://user:pass@example.org/image.jpg","https://example.org:8080/x"]){
    assert.equal(productImageUrl({image_url}),null);
  }
});
test("never substitutes another product image",()=>{
  assert.equal(productImageUrl({id:"se",related_product:{image_url:"https://example.org/no.jpg"}}),null);
});
