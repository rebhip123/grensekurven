import test from "node:test";
import assert from "node:assert/strict";
import { reviewedMeatDifference, productDifferences } from "../src/lib/productDifferences.js";

test("reviewed rib pairs explicitly distinguish the loin cut",()=>{
  const no={id:"6b129f85b287aeae9caaf91b",name:"Familieribbe"};
  for(const id of ["6af154576e8a94c2739bbe1a","6af15455262933aa958af545"]){
    const se={id,name:"Ribbe"};
    assert.match(reviewedMeatDifference(no,se),/med kotelettkam.*uten kam/);
    assert.ok(productDifferences(no,se).some(d=>d.key==="reviewed-meat-difference"));
  }
  assert.equal(reviewedMeatDifference(no,{id:"unreviewed",name:"Ribbe"}),null);
});
test("reviewed ham pair discloses unknown Swedish ingredients",()=>{
  const no={id:"6b129f4ebea9e04792c1a944",name:"Kokt juleskinke"};
  const se={id:"6af15455262933aa958af546",name:"Juleskinke"};
  assert.match(reviewedMeatDifference(no,se),/ingredienser er ikke dokumentert/);
  assert.equal(reviewedMeatDifference(se,no),null);
});
