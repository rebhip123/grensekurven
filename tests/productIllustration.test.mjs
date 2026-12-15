import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { illustrationFor, productImageChoice } from "../src/lib/productIllustration.js";

const cases = [
  ["Garant Bacon Skivat 420 g","bacon"], ["Grillpølser 600 g","sausage"],
  ["Kronfågel Minutstrimlor 550 g","chicken"], ["Köttfärs 1 kg","mince"],
  ["Jarlsberg 500 g","cheese"], ["Carlshamn Smörgåsmargarin","butter"],
  ["Coca-Cola Zero 500 ml","soda"], ["Monster Energy Ultra","energy"],
  ["Barilla Pastasås Classico","sauce"], ["Spaghetti","pasta"],
  ["Libero Blöja Touch (5)","diaper"], ["Buksebleier str. 5","diaper"],
  ["NAN Pro 2","formula"], ["Fruktmums jordbær fra 6 mnd","babyfood"],
  ["Filterkaffe","coffee"], ["Havregryn","oats"], ["Apelsinjuice","juice"],
  ["Espresso kaffekapslar","capsule"], ["Kaffekapsler 10 stk","capsule"],
];
test("Norwegian and Swedish product names select specific illustrations", () => {
  for (const [name,type] of cases) assert.equal(illustrationFor({name}),type,name);
});
test("ambiguous, nonfood, fixtures and accessories stay with neutral icon", () => {
  for (const product of [
    {name:"Havregryn Fiber"}, {name:"Kaffefilter"}, {name:"Kaffemaskin"}, {name:"Pizza deg",category:"Djur"},
    {name:"Kattgodis Lax"}, {name:"Ostkrokar"}, {name:"Kokosmjölk"},
    {name:"Vegansk bacon"}, {name:"Utvalgte pølser"}, {name:"Bacon",is_demo:true},
    {name:"Coca-Cola",is_variant_group:true}, {name:"Ukjent vare",category:"meat"}, null,
  ]) assert.equal(productImageChoice(product).kind,"icon",JSON.stringify(product));
});
test("existing images always win, source failure falls back without modifying records", () => {
  const row=Object.freeze({id:"unchanged",name:"Jarlsberg",image_url:"https://example.org/photo.jpg",image_credit:"credit"});
  assert.deepEqual(productImageChoice(row),{kind:"photo",url:row.image_url});
  assert.deepEqual(productImageChoice(row,row.image_url),{kind:"illustration",type:"cheese"});
  assert.equal(row.image_url,"https://example.org/photo.jpg");
  assert.equal(productImageChoice({...row,image_url:"https://example.org/new.jpg"},row.image_url).kind,"photo");
  assert.equal(productImageChoice({name:"Unknown",image_url:"bad"},"bad").kind,"icon");
});
test("every selector type has a local drawing and illustrations are marked discreetly", () => {
  const selector=readFileSync(new URL("../src/lib/productIllustration.js",import.meta.url),"utf8");
  const drawings=readFileSync(new URL("../src/components/GroceryIllustration.jsx",import.meta.url),"utf8");
  const thumb=readFileSync(new URL("../src/components/ProductThumb.jsx",import.meta.url),"utf8");
  const hero=readFileSync(new URL("../src/components/product/ProductHero.jsx",import.meta.url),"utf8");
  // Both declarative rules and specialized early returns can select a drawing.
  // Compare the complete sets rather than an outdated fixed rule count.
  const rules=[...selector.matchAll(/\["([a-z]+)",\s*\//g)].map(m=>m[1]);
  const explicit=[...selector.matchAll(/return "([a-z]+)"/g)].map(m=>m[1]);
  const keys=new Set([...rules,...explicit]);
  const drawingKeys=new Set([...drawings.matchAll(/^  ([a-z]+): /gm)].map(m=>m[1]));
  assert.equal(keys.size,47);
  assert.deepEqual([...drawingKeys].sort(),[...keys].sort());
  // Den lille teksten under bildet er fjernet; igjen står en diskret markering
  // på miniatyren og forklaringen på produktsiden.
  assert.doesNotMatch(thumb,/Illustrasjons<wbr\/>bilde/);
  assert.match(thumb,/aria-label="Illustrasjonsbilde"/);
  assert.match(thumb,/choice\.kind === "photo"/);
  assert.match(hero,/Illustrasjonsbilde: et generelt bilde av varetypen/);
  assert.doesNotMatch(drawings,/https?:\/\//);
});

test("generic illustration images are own files outside the product database", async () => {
  const { illustrationImage } = await import("../src/lib/illustrationImages.js");
  const types = [
    "diaper","coffee","capsule","cheese","bacon","chicken","mince","sausage","soda","chocolate","candy",
    "feta","goatcheese","spreadcheese","butter","ribs","steak","chips","egg","milk","yogurt","pizza","pasta","energy","formula",
  ];
  assert.equal(types.length,25);
  for (const type of types)
    assert.match(illustrationImage(type),/^https:\/\/media\.base44\.com\/images\/public\//,type);
  // Melk hadde tidligere ingen realistisk reserve og falt tilbake til den lokale tegningen.
  assert.match(illustrationImage("milk"),/^https:\/\/media\.base44\.com\/images\/public\//);
  assert.equal(illustrationImage(undefined),null);
});

test("real catalogue edge cases avoid misleading ingredients and use narrow categories", () => {
  for (const [name, type] of [
    ["Sour cola skulls","candy"], ["Cola bottles","candy"], ["Sura Colamattor","candy"],
    ["Grandiosa Kjøttdeig & løk","pizza"], ["Potetgull classic salt","chips"],
    ["Strimlet kylling","chicken"],
    ["Bananscharlottenlök",null], ["Yoghurtdryck mango banan laktosfri",null],
    ["Köttfärs Paj",null], ["Köttfärslasagne",null], ["Korvbröd",null],
    ["Kalkonbacon 3-pack","turkeybacon"], ["Indrefilet av svin",null],
    ["NAN Pro 2 Drickfärdig Tillskottsnäring",null],
  ]) assert.equal(illustrationFor({name}),type,name);
  assert.equal(illustrationFor({name:"6-pack",brand:"Coca-Cola",category:"Dryck > Läsk > Colasmak"}),"soda");
  assert.equal(illustrationFor({name:"6-pack",brand:"Coca-Cola",category:"other"}),null);
  assert.equal(illustrationFor({name:"Varsamt Saltad",category:"Snacks > Chips > CHIPS POTATIS"}),"chips");
  assert.equal(illustrationFor({name:"Smoothie The Green One",category:"Barneprodukter"}),"babyfood");
});

test("phase two chooses narrow types rather than misleading ingredient images", () => {
  for (const [name,type] of [
    ["Fetaost","feta"],["Salladsost","feta"],["Getost","goatcheese"],
    ["Chèvre","goatcheese"],["Mjukost","spreadcheese"],["Baconost","spreadcheese"],
    ["Färskost","spreadcheese"],["Kremost","spreadcheese"],
    ["Vanilj Proteinyoghurt","yogurt"],["Tyrkisk Yoghurt","yogurt"],
    ["Geitost",null],["Nystekt ribbe",null],["Ribbe",null],
    ["Ribbestek",null],["Yoghurtdryck Ayran",null],["Yoghurtkvarg",null],
    ["Yoghurtsmoothie Mango",null],["Kryddsmör",null],["Pizza med baconost","pizza"]
  ]) assert.equal(illustrationFor({name}),type,name);
  assert.equal(illustrationFor({name:"Ribbe",variant_description:"Svensk, fersk, hel side"}),"ribs");
  assert.equal(illustrationFor({name:"Ribbe",variant_description:"Ferdigstekt fra varmeskapet"}),null);
  assert.equal(illustrationFor({name:"Monster Ultra White",brand:"Monster",category:"Drikke"}),"energy");
  assert.equal(illustrationFor({name:"Monster",brand:"Monster",category:"other"}),null);
  assert.equal(illustrationFor({name:"Libero Touch",category:"Barneprodukter"}),"diaper");
  assert.equal(illustrationFor({name:"Libero Touch",category:"other"}),null);
  assert.deepEqual(productImageChoice({name:"Fetaost",image_url:"https://example.org/real.jpg"}),{kind:"photo",url:"https://example.org/real.jpg"});
  assert.equal(illustrationFor({name:"Fetaost",is_variant_group:true}),null);
});


test("additional Nordic sodas reuse the existing image only with beverage evidence", async () => {
  const { illustrationImage } = await import("../src/lib/illustrationImages.js");
  for (const name of ["Trocadero Original 1,5 l","Trocadero Zero","Zingo Zero Apelsin",
    "Nygårda Julmust","Nygårda Julmust Sockerfri","Dr Pepper","Dr. Pepper",
    "Pommac","Champis","Mountain Dew","Schweppes Tonic","Påskmust","Sockerdricka","7 Up Free",
    "Fanta Exotic","Sprite Zero"]) {
    const choice=productImageChoice({name,category:"Drikke"});
    const expectedType=name === "Fanta Exotic" ? "tropicalsoda" : "soda";
    assert.deepEqual(choice,{kind:"illustration",type:expectedType},name);
    assert.ok(illustrationImage(choice.type),name);
  }
  assert.equal(illustrationFor({name:"Trocadero",category:"other"}),null);
  assert.equal(illustrationFor({name:"Trocadero koncentrat",category:"Dryck"}),null);
  assert.equal(illustrationFor({name:"Dr Pepper sirap",category:"Dryck"}),null);
  assert.equal(illustrationFor({name:"Schweppes Gin",category:"Dryck"}),null);
  assert.equal(illustrationFor({name:"Julmust",category:"Dryck > Alkohol"}),null);
  assert.equal(illustrationFor({name:"Trocadero godis",category:"Godis"}),"candy");
  assert.equal(illustrationFor({name:"Trocadero",category:"Drikke",is_demo:true}),null);
  assert.equal(illustrationFor({name:"Trocadero",category:"Drikke",is_variant_group:true}),null);
  const photo=Object.freeze({name:"Trocadero",category:"Drikke",image_url:"https://example.org/real.jpg"});
  assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
  assert.deepEqual(productImageChoice(photo,photo.image_url),{kind:"illustration",type:"soda"});
  assert.equal(illustrationFor({name:"Monster Ultra White",category:"Drikke",brand:"Monster"}),"energy");
  assert.equal(illustrationFor({name:"Appelsinjuice",category:"Drikke"}),"juice");
});

test("reviewed ICA oats conflict is hidden without deleting the saved image; replacement wins",()=>{
 const row=Object.freeze({id:"6add044aa1bbb99de4fbcebc",name:"Havregryn",barcode:"7318690056577",image_url:"https://images.openfoodfacts.org/images/products/731/075/189/8928/front_en.3.400.jpg"});
 assert.deepEqual(productImageChoice(row),{kind:"illustration",type:"oats"});
 assert.equal(row.image_url,"https://images.openfoodfacts.org/images/products/731/075/189/8928/front_en.3.400.jpg");
 const newUrl="https://example.org/reviewed-photo.jpg";
 assert.deepEqual(productImageChoice({...row,image_url:newUrl}),{kind:"photo",url:newUrl});
 assert.equal(productImageChoice({...row,id:"other"}).kind,"photo");
});

test("turkey bacon and diced bacon have distinct fallbacks; only reviewed URL is hidden",()=>{
  for (const [name,type] of [["Kalkunbacon","turkeybacon"],["Kalkonbacon","turkeybacon"],["Baconterninger","dicedbacon"],["Bacontärningar Ekonomipack","dicedbacon"],["Skivat Bacon","bacon"]])
    assert.equal(illustrationFor({name}),type);
  const p=Object.freeze({id:"6add04183bc06e0c9aca4f08",name:"Kalkonbacon",barcode:"7331044002839",image_url:"https://images.openfoodfacts.org/images/products/733/104/400/2839/front_es.5.400.jpg"});
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"turkeybacon"});
  assert.equal(productImageChoice({...p,image_url:"https://example.org/new.jpg"}).kind,"photo");
  assert.equal(productImageChoice({...p,id:"other"}).kind,"photo");
});

test("shared shredded mozzarella illustration covers reviewed NO and SE products without changing photos",async()=>{
  const { illustrationImage } = await import("../src/lib/illustrationImages.js");
  const examples=[
    {id:"6b1c20e577d87aa7c2e7b08a",name:"Revet Mozzarella",brand:"Delivida",country:"NO",quantity:500,unit:"g"},
    {id:"6b1c20e6e3ffa2eec376ca7e",name:"Mozzarella Riven Ost",brand:"Delivida",country:"SE",quantity:500,unit:"g"},
    {id:"6ae030602fd5e4038092bf1e",name:"Revet mozzarella",brand:"Längta",country:"SE",quantity:500,unit:"g"},
    {name:"Riven mozzarella 250 g",country:"SE"}
  ];
  const url="/illustrations/revet-mozzarella.webp";
  for (const p of examples) {
    Object.freeze(p);
    assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"shreddedmozzarella"});
    assert.equal(illustrationImage(illustrationFor(p)),url);
    assert.equal(p.image_url,undefined);
    assert.deepEqual(productImageChoice({...p,image_url:"https://example.org/real.jpg"}),{kind:"photo",url:"https://example.org/real.jpg"});
  }
  for (const name of ["Mozzarella","Mozzarella i lake","Grandiosa Mozzarella","Pizzarull med mozzarella og skinke","Revet mozzarella og cheddar","Vegansk revet mozzarella","Jarlsberg","Revet ost"])
    assert.notEqual(illustrationFor({name}),"shreddedmozzarella",name);
  assert.equal(illustrationFor({name:"Revet mozzarella",is_variant_group:true}),null);
  assert.equal(illustrationFor({name:"Revet mozzarella",is_demo:true}),null);
  const image=readFileSync(new URL("../public/illustrations/revet-mozzarella.webp",import.meta.url));
  assert.equal(image.subarray(0,4).toString(),"RIFF");
  assert.equal(image.subarray(8,12).toString(),"WEBP");
  assert.equal(image.length,3530);
});

test("one local diced bacon image fills four empty catalogue records; existing Majesty photos win", async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=[
  {id:"6b129cb5db099757738796c1",name:"Ternet bacon",brand:"Nordfjord",country:"NO"},
  {id:"6af15458e97fffe652df51f6",name:"Baconterninger",brand:"Majesty",country:"SE"},
  {id:"6add04183bc06e0c9aca4f0b",name:"Bacontärningar",brand:"XTRA",country:"SE"},
  {id:"6add04183bc06e0c9aca4f0a",name:"Bacontärningar ojämna",brand:"Pärsons",country:"SE"}
 ];
 for(const p of rows){
  Object.freeze(p);
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"dicedbacon"});
  assert.equal(illustrationImage(illustrationFor(p)),"/illustrations/baconterninger.webp");
  assert.equal(p.image_url,undefined);
 }
 for(const id of ["6b03c9531e0c3518a474a8c4","6af154576e8a94c2739bbe16","6add04183bc06e0c9aca4f09"]){
  const url="https://images.openfoodfacts.org/images/products/570/719/606/0515/front_sv.4.400.jpg";
  const p=Object.freeze({id,name:"Bacontärningar Ekonomipack",image_url:url});
  assert.deepEqual(productImageChoice(p),{kind:"photo",url});
  assert.deepEqual(productImageChoice(p,url),{kind:"illustration",type:"dicedbacon"});
 }
 for(const name of ["Skivat Bacon","Kalkunbacon","Kycklingbacon","Baconost","Bacon Snacks","Baconterninger ferdigstekt","Pizza med baconterninger","Vegansk baconterninger","Baconterninger og ost","Bacon Snitt"])
  assert.notEqual(illustrationFor({name}),"dicedbacon",name);
 for(const variant_description of ["Ferdigstekt","Kalkun","Kylling","Grillad"])
  assert.equal(illustrationFor({name:"Baconterninger",variant_description}),null);
 const image=readFileSync(new URL("../public/illustrations/baconterninger.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");
 assert.equal(image.subarray(8,12).toString(),"WEBP");
 assert.equal(image.length,3242);
});

test("one raw turkey breast roast illustration for three reviewed Granhøj records, never other cuts or cooked meat",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=[
  {id:"6b163df272ae8f61a58947e7",name:"Kalkunbryststek",brand:"Granhøj",country:"SE",variant_description:"Granhøj, smørmarinert/tomat og ramsløk, fryst, 1200 g"},
  {id:"6af15458e97fffe652df51f8",name:"Kalkunbryststek",brand:"Granhøj",country:"SE",variant_description:"Granhøj, smørmarinert/tomat og ramsløk, 1,2 kg, fryst, pr stk"},
  {id:"6addf2a3d060b75c12a50723",name:"Kalkunbryststek",brand:"Granhøj",country:"SE",variant_description:"Granhøj, smørmarinert/tomat og ramsløk, 1,2 kg, fryst, pr stk"}
 ];
 for(const p of rows){
  Object.freeze(p);
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"turkeyroast"});
  assert.equal(illustrationImage(illustrationFor(p)),"/illustrations/kalkunbryststek.webp");
  assert.equal(p.image_url,undefined);
  assert.deepEqual(productImageChoice({...p,image_url:"https://example.org/good.jpg"}),{kind:"photo",url:"https://example.org/good.jpg"});
 }
 for(const name of ["Kalkunbryststek fryst","Kalkonbröststek fryst 1200 g","Kalkunbryststeg fersk"]) assert.equal(illustrationFor({name}),"turkeyroast",name);
 for(const name of ["Hel kalkun","Kalkunbrystfilet","Kalkunstek med skinn","Kalkunkjøttboller","Kalkunbacon","Kalkunbryststek ferdigstekt","Kalkunbryststek","Kalkunbryststek fryst med bacon","Pizza med kalkunbryststek"]) assert.notEqual(illustrationFor({name}),"turkeyroast",name);
 for(const variant_description of ["Fryst ferdigstekt","Fryst skivad","Fryst sous vide"]) assert.notEqual(illustrationFor({name:"Kalkunbryststek",variant_description}),"turkeyroast");
 const image=readFileSync(new URL("../public/illustrations/kalkunbryststek.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");
 assert.equal(image.subarray(8,12).toString(),"WEBP");
 assert.equal(image.length,2742);
});

test("shared turkey bacon image fills missing Ingelsta pack and replaces only the reviewed poor photo",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const oldUrl="https://images.openfoodfacts.org/images/products/733/104/400/2839/front_es.5.400.jpg";
 const ingelsta=Object.freeze({id:"6add04183bc06e0c9aca4f08",barcode:"7331044002839",name:"Kalkonbacon",brand:"INGELSTAKALKON",image_url:oldUrl});
 const multi=Object.freeze({id:"6b1249256797ebdaaf746305",barcode:"7331044080394",name:"Kalkonbacon 3-pack",brand:"Ingelsta Kalkon"});
 for(const p of [ingelsta,multi]){
   assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"turkeybacon"});
   assert.equal(illustrationImage(illustrationFor(p)),"/illustrations/kalkunbacon.webp");
 }
 assert.equal(ingelsta.image_url,oldUrl);
 assert.equal(multi.image_url,undefined);
 const prior=Object.freeze({id:"6ae2d397cf27009fc7bf960c",name:"Kalkunbacon",barcode:"7039610026233",image_url:"https://bilder.ngdata.no/7039610026233/meny/large.jpg"});
 const tulip=Object.freeze({id:"6add04183bc06e0c9aca4f0c",name:"Kalkonbacon",barcode:"5707196171938",image_url:"https://images.openfoodfacts.org/images/products/570/719/617/1938/front_en.3.400.jpg"});
 for(const p of [prior,tulip,{...ingelsta,image_url:"https://example.org/new.jpg"}]) assert.deepEqual(productImageChoice(p),{kind:"photo",url:p.image_url});
 for(const name of ["Kalkunbacon 140 g","Kalkonbacon skivad 100 g","Kalkonbacon 3-pack"]) assert.equal(illustrationFor({name}),"turkeybacon");
 for(const name of ["Kalkonbacon tärnad","Kalkunbacon terninger","Kalkunbacon strimlet","Kalkonbacon rå","Baconterninger","Skivat Bacon","Vegansk kalkonbacon","Pizza med kalkunbacon","Kalkunbacon og ost"]) assert.notEqual(illustrationFor({name}),"turkeybacon",name);
 assert.equal(illustrationFor({name:"Kalkonbacon",variant_description:"Tärnad"}),null);
 assert.equal(illustrationFor({name:"Kalkunbacon",variant_description:"Rå"}),null);
 const image=readFileSync(new URL("../public/illustrations/kalkunbacon.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");
 assert.equal(image.subarray(8,12).toString(),"WEBP");
 assert.equal(image.length,2926);
});

test("cooked meatball image is shared by two verified Ingelsta products; unknown preparation and existing photos are preserved",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=["6b0d03b5ffa5c9afdef1e6bf","6b03c9531e0c3518a474a8c6"].map(id=>Object.freeze({id,name:"Kalkunkjøttboller",brand:"Ingelsta Kalkon",country:"SE",quantity:400,unit:"g",variant_description:"Ingelsta Kalkon, fryst, 400 g"}));
 for(const p of rows){
   assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"cookedmeatballs"});
   assert.equal(illustrationImage(illustrationFor(p)),"/illustrations/stekte-kjottboller.webp");
   assert.equal(p.image_url,undefined);
   assert.deepEqual(productImageChoice({...p,image_url:"https://example.org/good.jpg"}),{kind:"photo",url:"https://example.org/good.jpg"});
   assert.notEqual(illustrationFor({...p,variant_description:"Fryst, rå"}),"cookedmeatballs");
   assert.notEqual(illustrationFor({...p,quantity:800}),"cookedmeatballs");
 }
 for(const name of ["Ferdigstekte kjøttboller","Köttbullar färdigstekta 1 kg","Kalkonköttbullar stekta 400 g","Stekte kyllingkjøttboller"]) assert.equal(illustrationFor({name}),"cookedmeatballs",name);
 for(const name of ["Kjøttboller","Köttbullar fryst","Rå kjøttboller","Köttbullar i gräddsås","Veganske kjøttboller","Pizza med kjøttboller","Kjøttdeig","Kjøttkaker"]) assert.notEqual(illustrationFor({name}),"cookedmeatballs",name);
 for(const id of ["6b03c95694320956e95e9fde","6adedebcee969ed94ad33069"]) assert.notEqual(illustrationFor({id,name:"Kjøttboller",brand:"Tulip",country:"SE",quantity:2,unit:"kg",variant_description:"Tulip, 2 kg, fryst"}),"cookedmeatballs");
 assert.notEqual(illustrationFor({name:"Ferdigstekte kjøttboller",variant_description:"Ikke ferdigstekt"}),"cookedmeatballs");
 const image=readFileSync(new URL("../public/illustrations/stekte-kjottboller.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");
 assert.equal(image.subarray(8,12).toString(),"WEBP");
 assert.equal(image.length,2458);
});

test("one brie illustration fills seven empty export rows while Dovre and other photos remain",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=[
 ["6b0d03b77e79729d475b2f03","Brie","Mon Ami",200],
 ["6ae819d936e32d785efb1fb5","Brie","Mon Ami",200],
 ["6adedeb8fdd13aa8acf4243d","Brie","Mon Ami",200],
 ["6addf2a56417dd3d0c799486","Brie","Mon Ami",200],
 ["6b03c95694320956e95e9fdc","Kolibrie","Wernersson Ost",500],
 ["6af154576e8a94c2739bbe19","Kolibrie","Wernersson",500],
 ["6af15455262933aa958af543","Kolibrie","Wernersson",500]
 ];
 for(const [id,name,brand,quantity] of rows){
 const p=Object.freeze({id,name,brand,quantity,unit:"g",country:"SE"});
 assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"brie"});
 assert.equal(illustrationImage(illustrationFor(p)),"/illustrations/brie.webp");
 assert.equal(p.image_url,undefined);
 assert.deepEqual(productImageChoice({...p,image_url:"https://example.org/photo.jpg"}),{kind:"photo",url:"https://example.org/photo.jpg"});
 }
 const dovre=Object.freeze({id:"6ae3416c92f7b4d0f7cffa59",name:"Brie",brand:"Dovre ysteri",image_url:"https://bilder.ngdata.no/7038010020698/meny/large.jpg"});
 assert.deepEqual(productImageChoice(dovre),{kind:"photo",url:dovre.image_url});
 for(const name of ["Brie 200 g","Brie Vitmögelost 30%","Brie 31 % 200 g","Kolibrie 500 g","Brieost"]) assert.equal(illustrationFor({name}),"brie",name);
 for(const name of ["Camembert","Brie med trøffel","Brie sandwich","Brie og kjeks","Vegansk brie","Brieost panert","Brie smøreost","Pizza med brie"]) assert.notEqual(illustrationFor({name}),"brie",name);
 assert.equal(illustrationFor({name:"Brie",is_variant_group:true}),null);
 assert.equal(illustrationFor({name:"Brie",is_demo:true}),null);
 const image=readFileSync(new URL("../public/illustrations/brie.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");
 assert.equal(image.subarray(8,12).toString(),"WEBP");
 assert.equal(image.length,1494);
});

test("whole breast image improves five reviewed Swedish rows and never replaces a good photo",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=[["6b163df0f3832bbe70fd341e","Guldfågeln"],["6b0d03b49da4133af3668186","Guldfågeln"],["6b03c95694320956e95e9fd8","Guldfågeln"],["6ae96abf89ed8eeeeb1c0827","Emsland"],["6adedeb8fdd13aa8acf4243c","Emsland"]];
 for(const [id,brand] of rows){
 const p=Object.freeze({id,brand,name:"Kyllingbrystfilet",country:"SE",quantity:2,unit:"kg",variant_description:brand+", fryst, 2 kg"});
 assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"wholechickenbreast"});
 assert.equal(illustrationImage(illustrationFor(p)),"/illustrations/hel-kyllingbrystfilet.webp");
 assert.deepEqual(productImageChoice({...p,image_url:"https://example.org/good.jpg"}),{kind:"photo",url:"https://example.org/good.jpg"});
 assert.notEqual(illustrationFor({...p,variant_description:"Fryst, strimlet"}),"wholechickenbreast");
 assert.notEqual(illustrationFor({...p,quantity:1}),"wholechickenbreast");
 assert.notEqual(illustrationFor({...p,id:"unknown"}),"wholechickenbreast");
 }
 for(const name of ["Hele kyllingfileter naturell","Hel kyllingbrystfilet frossen","Kycklingfilé hel fryst"]) assert.equal(illustrationFor({name}),"wholechickenbreast",name);
 for(const name of ["Kyllingfilet skivet naturell","Kycklingfilé i bit","Kyllingbrystfilet","Hel kyllingfilet fryst marinert","Hel kyllingfilet naturell strimlet","Kyllingklubber","Kalkunbryststek"]) assert.notEqual(illustrationFor({name}),"wholechickenbreast",name);
 const image=readFileSync(new URL("../public/illustrations/hel-kyllingbrystfilet.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,1346);
});

test("soy sauce illustration covers four reviewed empty rows and preserves original photos",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=[
 ["6b1d426a2c37d940f43e25a9","NO",1,"l"],
 ["6b1d426ac4e22342fb1ad277","SE",1,"l"],
 ["6b1d426a34717b96b3ea4d72","NO",150,"ml"],
 ["6b1d426a7856512b7757d9cd","SE",150,"ml"]
 ];
 for(const [id,country,quantity,unit] of rows){
  const p=Object.freeze({id,country,quantity,unit,name:"Soyasaus",brand:"Kikkoman",image_url:""});
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"soysauce"});
  const photo={...p,image_url:"https://example.org/photo.jpg"};
  assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
  assert.deepEqual(productImageChoice(photo,photo.image_url),{kind:"illustration",type:"soysauce"});
  assert.equal(p.image_url,"");
 }
 assert.equal(illustrationImage("soysauce"),"/illustrations/soyasaus.webp");
 for(const name of ["Sojasås","Soy sauce","Soyasaus 150 ml"]) assert.equal(illustrationFor({name}),"soysauce");
 for(const name of ["Soyagurt","Soya Iskaffe","Matlag Soyabasert","Kylling med soyasaus","Soyasaus og teriyaki","Soyasaus med sopp"]) assert.notEqual(illustrationFor({name}),"soysauce");
 assert.equal(illustrationFor({name:"Soyasaus",is_variant_group:true}),null);
 const image=readFileSync(new URL("../public/illustrations/soyasaus.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,2142);
});

test("crunchy peanut butter shares a fallback across the approved Skippy pair",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=[["6b1d4abb7c89808d736e6235","NO","Peanøttsmør Crunchy"],["6b1d4abb6cf6c0cda9e49ded","SE","Jordnötssmör Crunchy"]];
 for(const [id,country,name] of rows){
  const p=Object.freeze({id,country,name,brand:"Skippy",quantity:340,unit:"g",image_url:""});
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"crunchypeanutbutter"});
  const photo={...p,image_url:"https://example.org/photo.jpg"};
  assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
  assert.deepEqual(productImageChoice(photo,photo.image_url),{kind:"illustration",type:"crunchypeanutbutter"});
  assert.equal(p.image_url,"");
 }
 for(const name of ["Peanøttsmør Creamy","Jordnötssmör Smooth","Jordnötssmör","Peanøttsmør Crunchy med sjokolade","Peanøttsmør Crunchy og Creamy"]) assert.notEqual(illustrationFor({name}),"crunchypeanutbutter");
 assert.equal(illustrationFor({name:"Peanøttsmør Crunchy",is_variant_group:true}),null);
 assert.equal(illustrationImage("crunchypeanutbutter"),"/illustrations/peanottsmor-crunchy.webp");
 const image=readFileSync(new URL("../public/illustrations/peanottsmor-crunchy.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,2090);
});

test("Fanta Exotic shares tropical soda fallback for three reviewed rows",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=[["6b171f45da6fee35093112f2","NO","Fanta Exotic Zero Sugar",0.5],["6b17178c80b9185499566f31","SE","Fanta Zero Sugar Exotic",1.5],["6b17178c80b9185499566f30","SE","Fanta Exotic",1.5]];
 for(const [id,country,name,quantity] of rows){
  const p=Object.freeze({id,country,name,brand:"Fanta",quantity,unit:"l",category:"Drikke",image_url:""});
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"tropicalsoda"});
  const photo={...p,image_url:"https://example.org/photo.jpg"};
  assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
  assert.deepEqual(productImageChoice(photo,photo.image_url),{kind:"illustration",type:"tropicalsoda"});
  assert.equal(p.image_url,"");
 }
 for(const name of ["Fanta Orange","Fanta Exotic godis","Fanta Exotic syrup","Fanta Exotic is","Fanta Exotic og Sprite","Pepsi Max Lime"]) assert.notEqual(illustrationFor({name}),"tropicalsoda");
 assert.equal(illustrationFor({name:"Fanta Exotic",is_variant_group:true}),null);
 assert.equal(illustrationImage("tropicalsoda"),"/illustrations/tropisk-brus.webp");
 const image=readFileSync(new URL("../public/illustrations/tropisk-brus.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,1986);
});

test("lime cola uses a dedicated fallback before the Swedish general soda rule",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 for(const [id,country,category,quantity] of [["6b1d66ca79b4b2d3fc2a08e2","NO","Drikke",1.5],["6b1d66ca377408103180ddd2","SE","Dryck > Läsk",1.5],["6addd4150af6d1b60f868ffc","NO","Drikke",0.5]]){
  const p=Object.freeze({id,country,name:"Pepsi Max Lime",brand:"Pepsi",quantity,unit:"l",category,image_url:""});
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"colalime"});
  const photo={...p,image_url:"https://example.org/photo.jpg"};
  assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
  assert.deepEqual(productImageChoice(photo,photo.image_url),{kind:"illustration",type:"colalime"});
  for(const changes of [{name:"Pepsi Max"},{name:"Pepsi Max Lime godis"},{unit:"g"},{pack_count:6},{package_uncertain:true},{is_variant_group:true},{is_sample:true}]){
   assert.notEqual(illustrationFor({...p,...changes}),"colalime");
  }
  assert.equal(p.image_url,"");
 }
 assert.equal(illustrationImage("colalime"),"/illustrations/cola-lime.webp");
 const image=readFileSync(new URL("../public/illustrations/cola-lime.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,2138);
});

test("plain Schweppes tonic uses the specific illustration before the broad soda rule",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const rows=[["6b171cb0e717a1a288447814","NO","Schweppes Tonic Zero",1],["6b17178c80b9185499566f34","SE","Schweppes Indian Tonic Zero",1.5]];
 for(const [id,country,name,quantity] of rows){
  const p=Object.freeze({id,country,name,brand:"Schweppes",quantity,unit:"l",pack_count:1,category:"Drikke",image_url:"",is_demo:false,is_sample:false,is_variant_group:false,package_uncertain:false});
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"tonic"});
  assert.equal(illustrationFor({...p,category:"Dryck > Läsk > Stor"}),"tonic");
  const photo={...p,image_url:"https://example.org/good.jpg"};
  assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
  assert.deepEqual(productImageChoice(photo,photo.image_url),{kind:"illustration",type:"tonic"});
  for(const changes of [{name:"Schweppes Bitter Lemon"},{name:"Schweppes Tonic Zero syrup"},{name:"Schweppes Tonic Zero Raspberry"},{name:"Schweppes Tonic Zero og Sprite"},{name:"Schweppes Tonic Zero godis"},{category:"Djur"},{unit:"g"},{pack_count:6},{package_uncertain:true},{is_variant_group:true},{is_sample:true}]){
   assert.notEqual(illustrationFor({...p,...changes}),"tonic");
  }
  assert.equal(p.image_url,"");
 }
 assert.equal(illustrationImage("tonic"),"/illustrations/tonic.webp");
 const image=readFileSync(new URL("../public/illustrations/tonic.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,1776);
});

test("reviewed Sprite single bottles use the citrus fallback, preserving good photos",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 for(const [id,country] of [["6b171bf02881bfb1f4ba6529","NO"],["6b17178c80b9185499566f32","SE"]]){
  const p=Object.freeze({id,country,name:"Sprite",brand:"Sprite",quantity:1.5,unit:"l",pack_count:1,category:"Drikke",image_url:""});
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"citrussoda"});
  const photo={...p,image_url:"https://example.org/good.jpg"};
  assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
  assert.deepEqual(productImageChoice(photo,photo.image_url),{kind:"illustration",type:"citrussoda"});
  for(const changes of [{name:"Sprite Zero"},{name:"Sprite godis"},{quantity:.33},{pack_count:6},{id:"other"},{package_uncertain:true},{is_demo:true},{is_variant_group:true},{is_sample:true}]) assert.notEqual(illustrationFor({...p,...changes}),"citrussoda");
 }
 assert.equal(illustrationImage("citrussoda"),"/illustrations/sitrusbrus.webp");
 const image=readFileSync(new URL("../public/illustrations/sitrusbrus.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,874);
});

test("reviewed raw chicken strips share one illustration without replacing real photos",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 for(const [id,country,name,brand,quantity,barcode] of [
 ["6b1301d50990aadd7e566442","NO","Kyllingfilet naturell strimlet","Ytterøy",450,""],
 ["6add04183bc06e0c9aca4f1a","SE","Kycklingfilé Strimlad","GARANT",300,"7340083452093"],
 ["6add04183bc06e0c9aca4f1b","SE","Kycklingfilé minutstrimlor","Kronfågel",550,"7300328592007"]
 ]){
  const p=Object.freeze({id,country,name,brand,quantity,barcode,unit:"g",package_label:quantity+" g",image_url:"",category:"Kylling og fjærkre"});
  assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"chickenstrips"});
  const photo={...p,image_url:"https://example.org/good.jpg"};
  assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
  for(const patch of [{id:"other"},{variant_description:"Ferdigstekt"},{variant_description:"Marinert"},{name:"Kycklingfilé tunnskivad"},{barcode:"other"},{quantity:200},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{pack_count:2}]) assert.notEqual(illustrationFor({...p,...patch}),"chickenstrips");
 }
 assert.equal(illustrationImage("chickenstrips"),"/illustrations/kyllingstrimler.webp");
 const image=readFileSync(new URL("../public/illustrations/kyllingstrimler.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,1776);
});

test("reviewed Guldfågeln thin-sliced chicken has its own fallback and preserves existing photos",async()=>{
 const {illustrationImage}=await import("../src/lib/illustrationImages.js");
 const p=Object.freeze({id:"6add04183bc06e0c9aca4f1f",country:"SE",name:"Kycklingfilé tunnskivad",brand:"Guldfågeln",barcode:"2307111100000",quantity:700,unit:"g",package_label:"700 g",image_url:""});
 assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"slicedchicken"});
 const photo={...p,image_url:"https://example.org/good.jpg"};
 assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
 for(const patch of [{name:"Kycklingfilé strimlad"},{quantity:500},{barcode:"other"},{variant_description:"Stekt"},{variant_description:"Marinerad"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{pack_count:2},{id:"other"}]) assert.notEqual(illustrationFor({...p,...patch}),"slicedchicken");
 assert.equal(illustrationImage("slicedchicken"),"/illustrations/tynnskivet-kylling.webp");
 const image=readFileSync(new URL("../public/illustrations/tynnskivet-kylling.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.equal(image.length,1390);
});

test("reviewed Löfbergs Kharisma ground coffee uses existing coffee fallback",()=>{
 const p=Object.freeze({id:"6b129cb5db099757738796bf",country:"NO",name:"Kharisma filtermalt",brand:"Löfbergs",category:"coffee",quantity:450,unit:"g",package_label:"450 g, mørkbrent",image_url:""});
 assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"coffee"});
 const photo={...p,image_url:"https://example.org/good.jpg"};
 assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
 for(const patch of [{id:"other"},{name:"Kharisma hele bønner"},{brand:"Other"},{quantity:400},{category:"other"},{package_label:"400 g"},{is_sample:true},{is_demo:true},{is_variant_group:true},{package_uncertain:true},{pack_count:2}]) assert.notEqual(illustrationFor({...p,...patch}),"coffee");
});

test("reviewed Norwegian Ytterøy sliced breast shares the existing Swedish sliced chicken illustration",()=>{
 const p=Object.freeze({id:"6b1301d8e096435911146519",name:"Kyllingfilet skivet naturell",brand:"Ytterøy",country:"NO",category:"Dagligvare",quantity:500,unit:"g",package_label:"500 g",pack_count:1,barcode:"",variant_description:"",image_url:""});
 assert.deepEqual(productImageChoice(p),{kind:"illustration",type:"slicedchicken"});
 const photo={...p,image_url:"https://example.org/actual.jpg"};
 assert.deepEqual(productImageChoice(photo),{kind:"photo",url:photo.image_url});
 assert.deepEqual(productImageChoice(photo,photo.image_url),{kind:"illustration",type:"slicedchicken"});
 for(const patch of [{id:"other"},{name:"Kyllingfilet strimlet naturell"},{brand:"Other"},{country:"SE"},{quantity:700},{package_label:"700 g"},{pack_count:2},{barcode:"other"},{variant_description:"Stekt"},{variant_description:"Marinert"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true}]) assert.notEqual(illustrationFor({...p,...patch}),"slicedchicken",JSON.stringify(patch));
 assert.equal(p.image_url,"");
});
