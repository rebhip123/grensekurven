import test from "node:test";
import assert from "node:assert/strict";
import { referenceImageFor } from "../src/lib/referenceImages.js";
const pepsi = {id:"6b0d03b5ffa5c9afdef1e6c2",country:"SE",name:"Pepsi Max",brand:"",quantity:12,unit:"l",package_label:"8x1,5 liter",variant_description:"8x1,5 liter"};
test("reviewed Pepsi recipient has a labeled 4-pack reference without mutation",()=>{
  const input = {...pepsi};
  const ref = referenceImageFor(input);
  assert.equal(ref.label,"Pepsi Max 4 × 1,5 l");
  assert.equal(ref.license,"CC BY-SA 3.0");
  assert.ok(ref.credit && ref.source && ref.licenseUrl);
  assert.deepEqual(input,pepsi);
});
test("no substitution for own photo, changed identity, size, barcode, mixed offers or demo",()=>{
  for (const patch of [
    {image_url:"https://example.org/actual.jpg"},{name:"Pepsi Max Lime"},{country:"NO"},
    {quantity:6},{unit:"ml"},{package_label:"4x1,5 liter"},{variant_description:"Lime"},
    {barcode:"123"},{brand:"Other"},{is_variant_group:true},{is_demo:true},{is_sample:true},
    {package_uncertain:true},{sold_by_weight:true},{id:"unknown"},
  ]) assert.equal(referenceImageFor({...pepsi,...patch}),null,JSON.stringify(patch));
});
test("Coca-Cola Zero and Original stay separate",()=>{
  const zero={id:"6add04310d48451d913300af",country:"SE",name:"Coca-Cola Zero",brand:"Coca-Cola",quantity:1500,unit:"ml",package_label:"1500 ml",barcode:"5000112689792"};
  assert.equal(referenceImageFor(zero).label,"Coca-Cola Zero 500 ml");
  assert.equal(referenceImageFor({...zero,name:"Coca-Cola"}),null);
  assert.equal(referenceImageFor({...zero,is_variant_group:true}),null);
});
test("whole Jarlsberg reference never stands for sliced cheese",()=>{
  const cheese={id:"6b03c95443a0f2fbf0762c34",country:"SE",name:"Jarlsberg",brand:"Tine",quantity:1,unit:"kg",package_label:"Pris per kg · veievare",variant_description:"Tine, hel bit (ca. 830 g)",sold_by_weight:true};
  assert.equal(referenceImageFor(cheese).label,"Jarlsberg hel bit 700 g");
  assert.equal(referenceImageFor({...cheese,variant_description:"Skivet"}),null);
  assert.equal(referenceImageFor({...cheese,sold_by_weight:false}),null);
});
