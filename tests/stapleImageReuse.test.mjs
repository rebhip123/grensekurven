import test from "node:test";
import assert from "node:assert/strict";
import { illustrationFor, productImageChoice } from "../src/lib/productIllustration.js";
import { referenceImageFor } from "../src/lib/referenceImages.js";
import { illustrationImage } from "../src/lib/illustrationImages.js";

const base = {country:"SE",image_url:"",variant_description:"",pack_count:null};
const milk = [
  ["6adcd456424bde2709f0f6c1","Lättmjölk","Coop",1000,"7300156596833","Mejeri & Ägg > Mjölk > Lättmjölk"],
  ["6adcd454c5f6c07b733936b7","Mellanmjölken","Norrmejerier",1750,"7310861000822","Mejeri & Ägg > Mjölk > Mellanmjölk"],
  ["6adcd44b7656e400ec365e88","Mjölkdryck","GARANT",1000,"7340083435980","Mejeri, ost & ägg > Mjölk & dryck > Laktosfri mjölk"],
  ["6adcd44942a29db87ac8f2ec","Mjölken","Norrmejerier",1750,"7310861000884","Mejeri & Ägg > Mjölk > Standardmjölk"],
].map(([id,name,brand,quantity,barcode,category]) => Object.freeze({...base,id,name,brand,quantity,barcode,category,unit:"ml",package_label:quantity+" ml"}));
const coffee = Object.freeze({...base,id:"6adcd49ad03ba28fbf3783e1",name:"Kaffebönor Hazienda",brand:"ZOÉGAS",quantity:450,unit:"g",package_label:"450 g",barcode:"7310731101840",category:"Dryck > Kaffe > Hela kaffebönor"});
const chicken = Object.freeze({...base,id:"6add04183bc06e0c9aca4f24",name:"Kyckling Filé Fryst",brand:"Eldorado",quantity:900,unit:"g",package_label:"900 g",barcode:"7340083410956",category:"fryst > kott-och-kyckling > kyckling-och-ovrig-fagel"});
const oats = Object.freeze({...base,id:"6add044aa1bbb99de4fbcec3",name:"Sol havregryn",brand:"Salta Kvarn",quantity:600,unit:"g",package_label:"600 g",barcode:"7317731714100"});
const turkey = [
  ["6b03c95694320956e95e9fd7","Ingelsta Kalkon, fryst, pr kg"],
  ["6af15455262933aa958af547","Ingelsta Kalkon, fryst"],
].map(([id,variant_description]) => Object.freeze({...base,id,name:"Hel kalkun",brand:"Ingelsta Kalkon",quantity:1,unit:"kg",package_label:"Pris per kg · veievare",barcode:"",sold_by_weight:true,variant_description}));

test("four reviewed Swedish liquid milk rows share existing generic illustration", () => {
  for(const p of milk) {
    assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"milk"});
    for(const patch of [{id:"unknown"},{country:"NO"},{name:"Havredryck"},{brand:"X"},{quantity:2},
      {unit:"g"},{barcode:""},{category:"dryck"},{package_label:"wrong"},{pack_count:2},{pack_count:0},
      {is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},
      {variant_description:"Choklad"}]) assert.notEqual(illustrationFor({...p,...patch}),"milk",JSON.stringify(patch));
  }
  assert.ok(illustrationImage("milk"));
});

test("reviewed whole-bean coffee shares brand-free coffee photo, not equipment",()=>{
  assert.deepEqual(productImageChoice(coffee),{kind:"illustration",type:"coffee"});
  for(const patch of [{id:"unknown"},{brand:"Other"},{name:"Kaffefilter"},{quantity:500},
    {barcode:"other"},{category:"Kaffefilter"},{is_sample:true},{package_uncertain:true},{pack_count:2}])
    assert.notEqual(illustrationFor({...coffee,...patch}),"coffee");
  assert.ok(illustrationImage("coffee"));
});

test("reviewed raw frozen Eldorado breast shares existing whole fillet illustration",()=>{
  assert.deepEqual(productImageChoice(chicken),{kind:"illustration",type:"wholechickenbreast"});
  for(const patch of [{id:"unknown"},{name:"Kycklingfilé tunnskivad"},{brand:"Other"},{quantity:800},
    {barcode:"other"},{variant_description:"Stekt"},{category:"fardigmat"},{is_sample:true},
    {package_uncertain:true},{pack_count:2}]) assert.notEqual(illustrationFor({...chicken,...patch}),"wholechickenbreast");
  assert.equal(illustrationImage("wholechickenbreast"),"/illustrations/hel-kyllingbrystfilet.webp");
});

test("reviewed Sol rolled oats uses attributed dry-oats reference, not branded pack",()=>{
  const r=referenceImageFor(oats);
  assert.match(r.url,/Rolled_oats_in_bowl_2/);
  assert.equal(r.license,"CC BY-SA 4.0");
  assert.ok(r.credit && r.licenseUrl && r.source);
  for(const patch of [{id:"unknown"},{name:"Havregryn Fiber"},{brand:"Other"},{barcode:"other"},{quantity:800},
    {image_url:"https://example.org/own"},{is_sample:true},{package_uncertain:true},{pack_count:2}])
    assert.equal(referenceImageFor({...oats,...patch}),null);
});

test("two more Ingelsta whole frozen turkey store rows use attributed raw whole turkey reference",()=>{
  for(const p of turkey) {
    const r=referenceImageFor(p);
    assert.match(r.url,/Heritage_turkey/);
    assert.equal(r.license,"CC BY 2.0");
    assert.ok(r.credit && r.licenseUrl && r.source);
    for(const patch of [{id:"unknown"},{name:"Kalkunbryst"},{variant_description:"Ferdigstekt"},
      {brand:"Other"},{quantity:2},{country:"NO"},{sold_by_weight:false},{image_url:"https://example.org/own"},
      {is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true}])
      assert.equal(referenceImageFor({...p,...patch}),null);
  }
});

test("existing images win on all nine rows",()=>{
  for(const p of [...milk,coffee,chicken,oats,...turkey]) {
    const own=Object.freeze({...p,image_url:"https://example.org/own"});
    assert.deepEqual(productImageChoice(own),{kind:"photo",url:own.image_url});
    assert.equal(referenceImageFor(own),null);
    assert.equal(p.image_url,"");
  }
});
