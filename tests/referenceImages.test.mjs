import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { referenceImageFor, compactPhotoSides } from "../src/lib/referenceImages.js";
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
    {package_uncertain:true},{pack_count:4},{sold_by_weight:true},{id:"unknown"},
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

test("compact cards prioritize exact photos, use references before illustration, and avoid duplicate images",()=>{
  const no={product:{id:"no",country:"NO"}};
  const se={product:pepsi};
  assert.deepEqual(compactPhotoSides(no,se),[se]);
  const exact={product:{...no.product,image_url:"https://example.org/a.jpg"}};
  assert.deepEqual(compactPhotoSides(exact,se),[exact]);
  const second={product:{...pepsi,image_url:"https://example.org/b.jpg"}};
  assert.deepEqual(compactPhotoSides(exact,second),[second]);
  const same={product:{...pepsi,image_url:exact.product.image_url}};
  assert.deepEqual(compactPhotoSides(exact,same),[same]);
  const absent={product:{id:"other",country:"SE"}};
  assert.deepEqual(compactPhotoSides(no,absent),[absent]);
  assert.deepEqual(compactPhotoSides(se,absent),[se]);
});

test("reviewed store-specific bacon and Melange references require the exact recorded package",()=>{
  const bacon={id:"6af15458e97fffe652df51f6",country:"SE",name:"Baconterninger",brand:"Majesty",quantity:500,unit:"g",package_label:"500 g",variant_description:"Majesty, 500 g"};
  assert.equal(referenceImageFor(bacon)?.label,"Majesty baconterninger 500 g");
  for (const patch of [{quantity:250},{name:"Bacon i skiver"},{barcode:"5707196060515"},{brand:"Other"},{image_url:"https://example.org/actual.jpg"},{is_variant_group:true}]) {
    assert.equal(referenceImageFor({...bacon,...patch}),null);
  }
  for (const id of ["6af15458e97fffe652df5201","6af154576e8a94c2739bbe22"]) {
    const melange={id,country:"SE",name:"Melange",brand:"",quantity:500,unit:"g",package_label:"500 g",variant_description:"500 g"};
    assert.match(referenceImageFor(melange)?.label,/norsk emballasje/);
    assert.equal(referenceImageFor({...melange,variant_description:"Lett"}),null);
    assert.equal(referenceImageFor({...melange,quantity:1000}),null);
  }
});

test("reviewed Original six-packs have an explicitly different ten-pack reference, never an exact photo",()=>{
  for(const [id,name,brand,barcode,package_label] of [
    ["6ae96ab9a2a212db20f07458","Coca-Cola Original","COCA-COLA","5000112697674","6 × 330 ml"],
    ["6add04310d48451d913300b1","6-pack","Coca-Cola","5449000259110","1980 ml"]
  ]){
    const p={id,country:"SE",name,brand,barcode,quantity:1980,unit:"ml",pack_count:6,package_label};
    const before=JSON.stringify(p);
    const ref=referenceImageFor(p);
    assert.match(ref.label,/10 × 330 ml \(ikke sekspakningen\)/);
    assert.equal(ref.license,"CC BY-SA 3.0");
    assert.equal(JSON.stringify(p),before);
    for(const patch of [{pack_count:10},{pack_count:null},{quantity:3300},{name:"Coca-Cola Zero"},{barcode:"5000112697643"},{image_url:"https://example.org/exact.jpg"},{is_variant_group:true},{package_uncertain:true}]){
      assert.equal(referenceImageFor({...p,...patch}),null);
    }
  }
});

test("single main photo prefers Prior, ignores only the reviewed Ingelsta URL and preserves data",()=>{
  const no={product:Object.freeze({id:"6ae2d397cf27009fc7bf960c",country:"NO",name:"Kalkunbacon",barcode:"7039610026233",image_url:"https://bilder.ngdata.no/7039610026233/meny/large.jpg"})};
  const se={product:Object.freeze({id:"6add04183bc06e0c9aca4f08",country:"SE",name:"Kalkonbacon",barcode:"7331044002839",image_url:"https://images.openfoodfacts.org/images/products/733/104/400/2839/front_es.5.400.jpg"})};
  assert.deepEqual(compactPhotoSides(no,se),[no]);
  const corrected={product:{...se.product,image_url:"https://example.org/corrected.jpg",image_license:"CC BY-SA 3.0",image_credit:"Author"}};
  assert.deepEqual(compactPhotoSides(no,corrected),[no]);
  assert.deepEqual(compactPhotoSides({product:{id:"no"}},corrected),[corrected]);
  assert.deepEqual(compactPhotoSides({product:{id:"no",image_url:"https://example.org/real.jpg"}},se).map(x=>x.product.id),["no"]);
  assert.match(se.product.image_url,/front_es/);
  assert.deepEqual(compactPhotoSides(null,null),[]);
});

test("Möllarens 5 kg shares one user-submitted photo across the three reviewed store rows",()=>{
 for (const id of ["6af15458e97fffe652df51fe","6af154576e8a94c2739bbe1f","6af15455262933aa958af54c"]) {
   const p=Object.freeze({id,country:"SE",name:"Hvetemel",brand:"Möllarens",quantity:5,unit:"kg",package_label:"5 kg",variant_description:"Möllarens, 5 kg",sold_by_weight:false});
   const ref=referenceImageFor(p);
   assert.equal(ref.url,"/illustrations/mollarens-hvetemel.webp");
   assert.equal(ref.exactPackage,true);
   assert.equal(ref.credit,"Eget innsendt produktfoto");
   assert.equal(ref.licenseUrl,null);
   assert.equal(p.image_url,undefined);
   assert.deepEqual(compactPhotoSides({product:{id:"no"}},{product:p}),[{product:p}]);
   for (const patch of [{brand:"Other"},{quantity:2},{package_label:"2 kg"},{name:"Fullkornsmel"},{image_url:"https://example.org/good.jpg"},{barcode:"123"},{is_variant_group:true},{package_uncertain:true},{country:"NO"},{id:"unknown"}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
 const image=readFileSync(new URL("../public/illustrations/mollarens-hvetemel.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");
 assert.equal(image.subarray(8,12).toString(),"WEBP");
 assert.equal(image.length,2696);
});

test("Gyllenhammars own photo is restricted to reviewed ordinary 1 kg oats, not organic 500 g",()=>{
 const p=Object.freeze({id:"6add044aa1bbb99de4fbceb8",country:"SE",name:"Havregryn",brand:"Gyllenhammars",quantity:1000,unit:"g",package_label:"1kg",barcode:"7310130321283",image_url:"",variant_description:""});
 const ref=referenceImageFor(p);
 assert.equal(ref.url,"/illustrations/gyllenhammars-havregryn.webp");
 assert.equal(ref.exactPackage,true);
 assert.equal(ref.licenseUrl,null);
 assert.equal(p.image_url,"");
 assert.equal(ref.credit,"Eget innsendt produktfoto");
 assert.deepEqual(compactPhotoSides({product:{id:"no"}},{product:p}),[{product:p}]);
 // The reviewed 500 g variant now has a different, generic licensed reference.
 const organic=referenceImageFor({...p,...{id:"6add044aa1bbb99de4fbcebd",brand:"GYLLENHAMARS",quantity:500,package_label:"500 g",barcode:"7310130007453"}});
 assert.ok(organic,"reviewed 500 g variant has a generic reference");
 assert.notEqual(organic.url,ref.url,"never reuse the 1 kg branded photo");
 assert.notEqual(organic.exactPackage,true);
 assert.equal(organic.sourceLabel,"Wikimedia Commons");
 assert.equal(organic.license,"CC BY-SA 4.0");
 assert.equal(referenceImageFor({...p,...{id:"6add044aa1bbb99de4fbcebd",brand:"GYLLENHAMARS",quantity:500,package_label:"500 g",barcode:"7310130007453"},image_url:"https://example.org/organic.jpg"}),null);
 for(const patch of [{brand:"ICA"},{name:"Havregryn Eko"},{barcode:"7310130007453"},{quantity:500},{variant_description:"Ekologiska"},{image_url:"https://example.org/new.jpg"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{country:"NO"}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 const image=readFileSync(new URL("../public/illustrations/gyllenhammars-havregryn.webp",import.meta.url));
 assert.equal(image.subarray(0,4).toString(),"RIFF");
 assert.equal(image.subarray(8,12).toString(),"WEBP");
 assert.equal(image.length,3180);
});

test("reviewed Norwegian Skippy Creamy reuses Swedish licensed 340 g photo only if own image is empty",()=>{
 const p=Object.freeze({id:"6b1d4abab0a60fff2312f6b6",country:"NO",name:"Peanøttsmør Creamy",brand:"Skippy",quantity:340,unit:"g",package_label:"340 g",pack_count:1,variant_description:"Skippy Creamy peanøttsmør, 340 g. Peanøtter 90 %, sukker, rapsolje, bomullsfrøolje, salt. Produsert i Nederland.",image_url:"",is_demo:false,is_sample:false,package_uncertain:false});
 const ref=referenceImageFor(p);
 assert.equal(ref.id,"6adcd49ad03ba28fbf3783f8");
 assert.equal(ref.url,"https://images.openfoodfacts.org/images/products/003/760/016/0421/front_nb.19.400.jpg");
 assert.equal(ref.license,"CC BY-SA 3.0");
 assert.ok(ref.credit && ref.source && ref.licenseUrl);
 assert.ok(!ref.exactPackage);
 assert.equal(p.image_url,"");
 assert.deepEqual(compactPhotoSides({product:p},{product:{id:"other",country:"SE"}}),[{product:p}]);
 for(const patch of [{name:"Peanøttsmør Crunchy"},{country:"SE"},{quantity:350},{brand:"ICA"},{pack_count:2},{variant_description:"Other"},{image_url:"https://example.org/good.jpg"},{barcode:"123"},{package_uncertain:true},{is_variant_group:true},{is_demo:true},{is_sample:true},{id:"other"}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
});

test("Estrella 160 g shares a labelled 275 g reference without replacing any photo",()=>{
 const p=Object.freeze({id:"6add04310d48451d913300cf",country:"SE",name:"Grillchips",brand:"ESTRELLA",quantity:160,unit:"g",package_label:"160 g",barcode:"7310532305959",image_url:""});
 const ref=referenceImageFor(p);
 assert.equal(ref.label,"Estrella Grillchips 275 g (ikke 160 g)");
 assert.equal(ref.id,"6add04310d48451d913300d0");
 assert.equal(ref.license,"CC BY-SA 3.0");
 assert.ok(ref.source && ref.credit && ref.licenseUrl);
 assert.ok(!ref.exactPackage);
 assert.equal(p.image_url,"");
 for(const patch of [{name:"Dillchips"},{brand:"OLW"},{quantity:275},{barcode:"7310532106495"},{image_url:"https://example.org/good.jpg"},{package_uncertain:true},{is_demo:true},{is_variant_group:true},{is_sample:true},{country:"NO"},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null);
});

test("three reviewed Twist rows share a CC0 serving reference without replacing own photos",()=>{
 const rows=[
 {id:"6b1be3f4cce23353a45a4130",country:"NO",name:"Freia Twist",brand:"Freia",quantity:300,unit:"g",package_label:"300 g",variant_description:"Blandet sjokolade og karameller, 300 g",pack_count:1},
 ...["6b163df272ae8f61a58947e9","6b163deedafcbdf2cbc2162c"].map(id=>({id,country:"SE",name:"Twist",brand:"Marabou",quantity:490,unit:"g",package_label:"490 g",variant_description:"Marabou, 490 g"}))
 ];
 for(const row of rows){
  const p=Object.freeze({...row,image_url:""});
  const ref=referenceImageFor(p);
  assert.equal(ref.label,"Twist i skål (2017, ikke pakningsfoto)");
  assert.equal(ref.credit,"Foto: Kjetil Ree");
  assert.equal(ref.sourceLabel,"Wikimedia Commons");
  assert.equal(ref.license,"CC0 1.0");
  assert.equal(ref.licenseUrl,"https://creativecommons.org/publicdomain/zero/1.0/");
  assert.match(ref.url,/upload\.wikimedia\.org/);
  assert.ok(!ref.exactPackage);
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Twist Brødpinner"},{name:"Twist Marsipan"},{brand:"Other"},{quantity:144},{image_url:"https://example.org/good.jpg"},{id:"other"},{package_uncertain:true},{is_demo:true},{is_sample:true},{is_variant_group:true},{barcode:"123"},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("reviewed 12 percent beef products use same-brand labelled references only when their own photo is missing",()=>{
 for(const [id,name,brand,quantity,package_label,barcode,donor] of [
 ["6af93cb41ba29b59790f283e","Nötfärs 12% Sverige","Garant",300,"300 g","7340045504143","6af002e4938fc5b93f2134df"],
 ["6af002e4938fc5b93f2134de","Nötfärs 12% Sverige","Garant",1000,"1kg","2355022200005","6af002e4938fc5b93f2134df"],
 ["6add04183bc06e0c9aca4f03","Nötfärs 12%","Scan",500,"500 g","7300206530008","6af002e4938fc5b93f2134d8"]
 ]){
 const p=Object.freeze({id,name,brand,quantity,package_label,barcode,country:"SE",unit:"g",image_url:""});
 const ref=referenceImageFor(p);
 assert.equal(ref.id,donor);
 assert.equal(ref.license,"CC BY-SA 3.0");
 assert.ok(ref.credit && ref.source && ref.licenseUrl);
 assert.match(ref.label,/annen (størrelse|pakning)/);
 assert.ok(!ref.exactPackage);
 assert.equal(p.image_url,"");
 for(const patch of [{name:"Nötfärs 5%"},{name:"Blandfärs 20%"},{brand:"Other"},{quantity:200},{barcode:"other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{country:"NO"},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null);
 }
});

test("reviewed Soignon and ICA dessert references disclose size and variant differences and preserve own photos",()=>{
 for(const [id,name,brand,quantity,barcode,donor,label] of [
 ["6add04183bc06e0c9aca4f2c","Getost","Soignon",150,"3523230062633","6add04183bc06e0c9aca4f34","Soignon chèvre 300 g (annen størrelse og opprinnelse)"],
 ["6add04183bc06e0c9aca4f2f","Ostkaka Småländsk","ICA",300,"7318690520191","6add04183bc06e0c9aca4f29","ICA Ostkaka 600 g (annen størrelse og oppskrift)"]
 ]){
  const p=Object.freeze({id,name,brand,quantity,barcode,country:"SE",unit:"g",package_label:quantity+" g",image_url:""});
  const ref=referenceImageFor(p);
  assert.equal(ref.id,donor);
  assert.equal(ref.label,label);
  assert.equal(ref.license,"CC BY-SA 3.0");
  assert.ok(ref.source && ref.credit && ref.licenseUrl);
  assert.ok(!ref.exactPackage);
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Other"},{brand:"Other"},{quantity:200},{barcode:"other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{country:"NO"},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null);
 }
});

test("five reviewed Serrano rows share an attributed generic serving photograph only without own image",()=>{
 for(const [id,brand,quantity,variant_description] of [["6af154576e8a94c2739bbe1c","Espuña",250,"Espuña, 250 g (maks 2 stk)"],["6adedeba2012d3943144a03b","Espuña",250,"Espuña, 250 g"],["6af15455262933aa958af549","Porxas",400,"Porxas, 400 g (maks 2 stk)"],["6adedeb8fdd13aa8acf4243f","Porxas",400,"Porxas, 400 g"],["6addf2a70bac1ab660d132ca","Porxas",400,"Porxas, 400 g"]]){
  const p=Object.freeze({id,brand,quantity,variant_description,name:"Serranoskinke",country:"SE",unit:"g",package_label:quantity+" g",image_url:""});
  const ref=referenceImageFor(p);
  assert.equal(ref.label,"Serranoskinke i skiver (generelt serveringsfoto, ikke merke eller pakning)");
  assert.equal(ref.license,"CC BY-SA 4.0");
  assert.equal(ref.credit,"Foto: David Adam Kess, 10. juli 2016");
  assert.equal(ref.sourceLabel,"Wikimedia Commons");
  assert.equal(ref.url,"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/A_plate_of_Jam%C3%B3n_serrano%2C_Madrid%2C_Spain_Jam%C3%B3n_serrano_is_a_type_of_jam%C3%B3n_(dry-cured_Spanish_ham)%2C_which_is_generally_served_in_thin_slices.jpg/330px-A_plate_of_Jam%C3%B3n_serrano%2C_Madrid%2C_Spain_Jam%C3%B3n_serrano_is_a_type_of_jam%C3%B3n_(dry-cured_Spanish_ham)%2C_which_is_generally_served_in_thin_slices.jpg");
  assert.ok(!ref.exactPackage);
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Kokt skinke"},{name:"Parmaskinke"},{brand:"Other"},{quantity:80},{variant_description:"Other"},{country:"NO"},{id:"other"},{image_url:"https://example.org/good.jpg"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("reviewed Scan falukorv uses a labelled generic licensed photo only if its own photo is absent",()=>{
 const p=Object.freeze({id:"6addf2a3d060b75c12a50721",name:"Falukorv",brand:"Scan",country:"SE",quantity:800,unit:"g",package_label:"800 g",variant_description:"Scan, ring, 800 g",image_url:""});
 const ref=referenceImageFor(p);
 assert.equal(ref.label,"Falukorv, delt pølse (generelt varefoto, ikke Scan-pakningen)");
 assert.equal(ref.credit,"Foto: Mario Mlynek, 6. mars 2005");
 assert.equal(ref.license,"CC BY-SA 3.0");
 assert.equal(ref.sourceLabel,"Wikimedia Commons");
 assert.equal(ref.url,"https://thumb.wikimedia.org/wikipedia/commons/thumb/5/54/Falukorv.jpg/330px-Falukorv.jpg");
 assert.ok(!ref.exactPackage);
 assert.equal(p.image_url,"");
 for(const patch of [{name:"Grillkorv"},{name:"Kycklingfalukorv"},{brand:"Other"},{quantity:400},{variant_description:"Other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"NO"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2},{barcode:"other"}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
});

test("reviewed frozen fish fingers and regular fries get attributed serving photos only without own image",()=>{
 for(const [id,donor,name,brand,quantity,package_label,pack_count] of [["6add03cda702c50eac13d653","fishfingerServing","Fiskepinner 480 g","",480,"480 g",""],["6b1336da9e36b8b4b11a551d","friesServing","Pommes Express","R",450,"450 g",1],["6b1336d9ee40dc5c6b5321c6","friesServing","Pommes frites","Prima Lavpris",1200,"1,2 kg",1]]){
  const p=Object.freeze({id,name,brand,quantity,package_label,pack_count,country:"NO",unit:"g",image_url:""});
  const ref=referenceImageFor(p);
  const expected=donor==="fishfingerServing"?{"label":"Tilberedte fiskepinner (serveringsfoto, ikke pakningsfoto)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Fishfinger_classic_fried_2.jpg/330px-Fishfinger_classic_fried_2.jpg","source":"https://commons.wikimedia.org/wiki/File:Fishfinger_classic_fried_2.jpg","sourceLabel":"Wikimedia Commons","credit":"© Superbass / CC-BY-SA-4.0 (via Wikimedia Commons)","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"}:{"label":"Tilberedte pommes frites (serveringsfoto, ikke pakningsfoto)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Schale_mit_einer_Portion_Pommes_frites.JPG/330px-Schale_mit_einer_Portion_Pommes_frites.JPG","source":"https://commons.wikimedia.org/wiki/File:Schale_mit_einer_Portion_Pommes_frites.JPG","sourceLabel":"Wikimedia Commons","credit":"Foto: 4028mdk09, 25. september 2010","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"};
  assert.deepEqual(ref,expected);
  assert.match(ref.label,/Tilberedte.*serveringsfoto/);
  assert.ok(!ref.exactPackage);
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Opphøgde Potteter"},{name:"Fiskekaker"},{brand:"Other"},{quantity:200},{barcode:"other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"SE"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("reviewed lasagne plates and prepared lasagne have separate credited references, preserving photos",()=>{
 const donors={"lasagneSheets":{"label":"Tørre lasagneplater (generelt varefoto, ikke Barilla-pakningen)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Lasagne_Bl%C3%A4tter01.jpg/330px-Lasagne_Bl%C3%A4tter01.jpg","source":"https://commons.wikimedia.org/wiki/File:Lasagne_Bl%C3%A4tter01.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: MMFE (Marc Espen)","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},"lasagneServing":{"label":"Tilberedt lasagne (generelt serveringsfoto; oppskrift og pakning kan avvike)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Lasagne_piece.jpg/250px-Lasagne_piece.jpg","source":"https://commons.wikimedia.org/wiki/File:Lasagne_piece.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Donna Alvita","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"}};
 for(const [id,donor,name,brand,quantity,variant_description,barcode,pack_count] of [["6b1c7a6579aa55ae358a8b2e","lasagneSheets","Lasagneplattor","Barilla",500,"Lasagneplattor 500 g, Barilla","",1],["6add04183bc06e0c9aca4efc","lasagneServing","Köttfärslasagne","Nyhléns Hugosons",420,"","7393263084461",""]]){
  const p=Object.freeze({id,name,brand,quantity,variant_description,barcode,pack_count,country:"SE",unit:"g",package_label:quantity+" g",image_url:""});
  assert.deepEqual(referenceImageFor(p),donors[donor]);
  assert.deepEqual(compactPhotoSides({product:{id:"other"}},{product:p}),[{product:p}]);
  for(const patch of [{name:"Other"},{brand:"Other"},{quantity:200},{barcode:"other"},{variant_description:"Other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"NO"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
  assert.equal(p.image_url,"");
 }
});

test("Toro pancake mix receives an explicitly labelled serving reference only without own photo",()=>{
 const p=Object.freeze({id:"6ae819d3cb35504ae6bd196d",country:"SE",name:"Pannekaker",brand:"Toro",quantity:541,unit:"g",package_label:"541 g",variant_description:"Toro, familiepakning, 541 g",image_url:""});
 assert.deepEqual(referenceImageFor(p),{"label":"Tilberedte tynne pannekaker (serveringsfoto, ikke Toro-pakningen)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Thin_pancakes.jpg/330px-Thin_pancakes.jpg","source":"https://commons.wikimedia.org/wiki/File:Thin_pancakes.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Tiia Monto, 24. november 2012","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"});
 assert.equal(p.image_url,"");
 for(const patch of [{name:"Vafler"},{brand:"Other"},{quantity:200},{variant_description:"Other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"NO"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2},{barcode:"other"}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
});

test("four reviewed Ayran drinks receive an attributed serving reference only without own photo",()=>{
 for(const [id,name,brand,quantity,barcode] of [["6af2a57616d6aeaaa9465ab5","Yoghurtdryck Ayran 2%","Salakis",1000,"4099936005070"],["6af2a57616d6aeaaa9465ab4","Yoghurtdryck Ayran 2%","Salakis",500,"4099936005056"],["6add04183bc06e0c9aca4f45","Yoghurtdryck Ayran Turkisk","Larsa Foods",500,"7350056797700"],["6add04183bc06e0c9aca4f39","Turkisk Yoghurtdryck Ayran 2,4%","Larsa Foods",1000,"7350056796000"]]){
  const p=Object.freeze({id,name,brand,quantity,barcode,country:"SE",unit:"ml",package_label:quantity+" ml",image_url:""});
  assert.deepEqual(referenceImageFor(p),{"label":"Ayran i glass (generelt serveringsfoto, ikke pakningsfoto)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8e/Fresh_ayran.jpg/250px-Fresh_ayran.jpg","source":"https://commons.wikimedia.org/wiki/File:Fresh_ayran.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Mavigogun, 26. desember 2009","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"});
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Mangolassi"},{name:"Yoghurtkvarg"},{brand:"Other"},{quantity:250},{barcode:"other"},{variant_description:"Other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"NO"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("reviewed plain yogurt and mango banana drink receive distinct attributed references only without own photo",()=>{
 const donors={"plainYogurt":{"label":"Naturell yoghurt i skål (generelt varefoto, ikke pakning eller fettprosent)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Plain_Yogurt.jpg/330px-Plain_Yogurt.jpg","source":"https://commons.wikimedia.org/wiki/File:Plain_Yogurt.jpg","sourceLabel":"Wikimedia Commons","credit":"Alabama Extension / Janet Guynn","license":"CC0 1.0","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/"},"mangoBananaYogurt":{"label":"Mango- og bananyoghurtdrikk (serveringsfoto, oppskrift og pakning kan avvike)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Mango_Banana_Smoothie.jpg/250px-Mango_Banana_Smoothie.jpg","source":"https://commons.wikimedia.org/wiki/File:Mango_Banana_Smoothie.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Irma Sakul, 19. oktober 2022","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"}};
 for(const [id,donor,name,brand,quantity,unit,package_label,variant_description,barcode,country] of [["6ae819d936e32d785efb1fba","plainYogurt","Tyrkisk Yoghurt","Salakis",1,"kg","1 kg","Salakis, Naturell 10%, 1 kg (maks 2 stk)","","SE"],["6addf2a3d060b75c12a5072b","plainYogurt","Tyrkisk yoghurt","Salakis",1,"kg","1 kg","Salakis, Naturell 10%, 1 kg (maks 2 stk)","","SE"],["6add04183bc06e0c9aca4f3d","plainYogurt","Matyoghurten 10%","Norrmejerier",200,"g","200 g","","7310861012917","SE"],["6add03cda702c50eac13d63f","plainYogurt","Yoghurt naturell 150 g","",150,"g","150 g","","","NO"],["6add04183bc06e0c9aca4f42","mangoBananaYogurt","Yoghurtdryck mango banan laktosfri","Robby",200,"ml","200 ml","","4002971655407","SE"]]){
  const p=Object.freeze({id,name,brand,quantity,unit,package_label,variant_description,barcode,country,image_url:""});
  assert.deepEqual(referenceImageFor(p),donors[donor]);
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Other"},{brand:"Other"},{quantity:quantity+1},{unit:"other"},{package_label:"other"},{barcode:"other"},{variant_description:"Other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"other"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("reviewed ICA frozen puff pastry has a CC0 raw pastry reference only without own photo",()=>{
 const p=Object.freeze({id:"6adcd49ad03ba28fbf3783eb",country:"SE",name:"Smördeg Fryst",brand:"ICA",quantity:400,unit:"g",package_label:"400 g",barcode:"7318690094562",image_url:""});
 assert.deepEqual(referenceImageFor(p),{"label":"Rå butterdeig (generelt varefoto, ikke ICA-pakningen)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Pate_feuilletee.jpg/330px-Pate_feuilletee.jpg","source":"https://commons.wikimedia.org/wiki/File:Pate_feuilletee.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Popo le Chien, 8. februar 2015","license":"CC0 1.0","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/"});
 assert.equal(p.image_url,"");
 for(const patch of [{name:"Smördeg Glutenfri"},{name:"Smör"},{brand:"Other"},{quantity:250},{barcode:"other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"NO"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null);
});

test("reviewed Biggans parsley butters receive an attributed generic herb butter reference only without their own photo",()=>{
 for(const [id,name,quantity,barcode] of [["6adcd49ad03ba28fbf3783f6","Kryddsmör persilja",100,"0000073501756"],["6adcd49ad03ba28fbf3783ec","Persiljesmör",65,"0000073501657"]]){
  const p=Object.freeze({id,name,quantity,barcode,brand:"Biggans",country:"SE",unit:"g",package_label:quantity+" g",image_url:""});
  assert.deepEqual(referenceImageFor(p),{"label":"Urtesmør (generelt serveringsfoto, ikke Biggans-pakningen eller nøyaktig oppskrift)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Kr%C3%A4uterbutter_auf_einem_Salatblatt.jpg/330px-Kr%C3%A4uterbutter_auf_einem_Salatblatt.jpg","source":"https://commons.wikimedia.org/wiki/File:Kr%C3%A4uterbutter_auf_einem_Salatblatt.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: ChrisHH, 3. mai 2008","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"});
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Kryddsmör Tryffel"},{name:"Kryddsmör Black garlic"},{name:"Kryddsmör Chimichurri"},{brand:"Other"},{quantity:200},{barcode:"other"},{variant_description:"Other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"NO"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("reviewed dry muesli and Garant 800 g receive labelled references only when own photos are absent",()=>{
 const m=Object.freeze({id:"6add03cda702c50eac13d654",name:"Müsli 750 g",brand:"",country:"NO",quantity:750,unit:"g",package_label:"750 g",image_url:""});
 const g=Object.freeze({id:"6b027754a7fa3e51522231f8",name:"Nötfärs 12% Sverige",brand:"Garant",country:"SE",quantity:800,unit:"g",package_label:"800 g",barcode:"7340083498893",image_url:""});
 assert.deepEqual(referenceImageFor(m),{"label":"Tørr müsli (generelt varefoto, ingredienser og pakning kan avvike)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/%D0%9C%D1%8E%D1%81%D0%BB%D0%B8.jpg/330px-%D0%9C%D1%8E%D1%81%D0%BB%D0%B8.jpg","source":"https://commons.wikimedia.org/wiki/File:%D0%9C%D1%8E%D1%81%D0%BB%D0%B8.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: George Shuklin, 9. juni 2007","license":"Public domain (PD-self)","licenseUrl":"https://commons.wikimedia.org/wiki/File:%D0%9C%D1%8E%D1%81%D0%BB%D0%B8.jpg"});
 assert.equal(referenceImageFor(g)?.id,"6af002e4938fc5b93f2134df");
 assert.match(referenceImageFor(g)?.label,/500 g \(annen størrelse\)/);
 for(const p of [m,g]){
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Other"},{brand:"Other"},{quantity:200},{barcode:"other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"other"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("both reviewed 500 g oat rows receive a credited generic reference without overwriting existing photographs",()=>{
 for(const [id,name,brand,barcode,country] of [["6add03cda702c50eac13d647","Havregryn 500 g","","","NO"],["6add044aa1bbb99de4fbcebd","Havregryn","GYLLENHAMARS","7310130007453","SE"]]){
  const p=Object.freeze({id,name,brand,barcode,country,quantity:500,unit:"g",package_label:"500 g",image_url:""});
  assert.deepEqual(referenceImageFor(p),{"label":"Tørre havregryn i skål (generelt varefoto, ikke merke, økologisk status eller pakning)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Rolled_oats_in_bowl_2.jpg/330px-Rolled_oats_in_bowl_2.jpg","source":"https://commons.wikimedia.org/wiki/File:Rolled_oats_in_bowl_2.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Bodhi Peace, 2. mars 2018","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"});
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Havregryn Fiber"},{brand:"Other"},{quantity:1000},{barcode:"other"},{variant_description:"Other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"other"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("reviewed variable-weight whole turkeys share a credited raw turkey reference and preserve own photos",()=>{
 for(const [id,name,brand,quantity,unit,package_label,variant_description,pack_count,country] of [["6b129f4ebea9e04792c1a941","Frossen Hel Kalkun","Prior",5400,"g","ca. 5,4 kg","Hel kalkun med innmat, ca. 5,4 kg, variabel vekt",1,"NO"],["6b0d03b5ffa5c9afdef1e6be","Hel kalkun","Ingelsta Kalkon",1,"kg","Pris per kg · veievare","Ingelsta Kalkon, fryst","","SE"]]){
  const p=Object.freeze({id,name,brand,quantity,unit,package_label,variant_description,pack_count,country,sold_by_weight:true,image_url:""});
  assert.deepEqual(referenceImageFor(p),{"label":"Hel rå kalkun klar til steking (generelt varefoto, ikke pakningsfoto)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Heritage_turkey,_thanksgiving.jpg/330px-Heritage_turkey,_thanksgiving.jpg","source":"https://commons.wikimedia.org/wiki/File:Heritage_turkey,_thanksgiving.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: TurkZilla, 27. juni 2010","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/"});
  assert.equal(p.image_url,"");
  for(const patch of [{name:"Kalkunbryststek"},{name:"Stekt kalkun"},{brand:"Other"},{quantity:quantity+1},{unit:"other"},{package_label:"other"},{variant_description:"Other"},{barcode:"other"},{image_url:"https://example.org/good.jpg"},{id:"other"},{country:"other"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:false},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});

test("submitted HiPP stage 2 photo is restricted to reviewed Swedish 600 g powder without own photo",()=>{
 const p=Object.freeze({id:"6b12fe88225cb4fb8a65d04f",name:"Combiotik 2 Tillskottsnäring Pulver EKO",brand:"HiPP",country:"SE",quantity:600,unit:"g",package_label:"600 g",pack_count:1,image_url:""});
 assert.deepEqual(referenceImageFor(p),{"label":"HiPP Organic Combiotik 2, 600 g (innsendt pakningsfoto; strekkode ikke kontrollert)","url":"/illustrations/hipp-combiotik-2-600g.webp","source":null,"credit":"Eget innsendt produktfoto","license":"Bruksrett til offentlig visning må bekreftes","licenseUrl":null});
 for(const patch of [{name:"Combiotik 1 Modersmjölkersättning Pulver EKO"},{name:"Combiotik 2 Drickfärdig"},{quantity:500},{unit:"ml"},{country:"NO"},{barcode:"other"},{pack_count:6},{image_url:"https://example.org/good.jpg"},{id:"other"},{is_demo:true},{is_sample:true},{package_uncertain:true},{is_variant_group:true},{sold_by_weight:true}]) assert.equal(referenceImageFor({...p,...patch}),null);
});


test("both reviewed Pfanner 2 l iced teas share a labelled neutral photo without replacing actual photos",()=>{
 const rows=[{"id":"6b17178c80b9185499566f37","name":"Pfanner Iste Persika","brand":"Pfanner","country":"SE","quantity":2,"unit":"l","package_label":"2 l","variant_description":"Ferdigblandet iste av svart te med fersken, 2 l kartong","pack_count":1,"image_url":""},{"id":"6b17178c80b9185499566f36","name":"Pfanner Iste Citron & Lime","brand":"Pfanner","country":"SE","quantity":2,"unit":"l","package_label":"2 l","variant_description":"Ferdigblandet iste av svart te med sitron og lime, 2 l kartong","pack_count":1,"image_url":""}];
 const expected={"label":"Iste i glass (generelt serveringsfoto, ikke smak eller pakning)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Ice_tea_glass.jpg/330px-Ice_tea_glass.jpg","source":"https://commons.wikimedia.org/wiki/File:Ice_tea_glass.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Kanko, 10. juni 2005","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/"};
 for(const row of rows){
  const p=Object.freeze(row);
  assert.deepEqual(referenceImageFor(p),expected);
  assert.deepEqual(compactPhotoSides({product:{id:"other"}},{product:p}),[{product:p}]);
  assert.equal(p.image_url,"");
  assert.notEqual(referenceImageFor(p).exactPackage,true);
  for(const patch of [{name:"Pfanner juice"},{brand:"Other"},{quantity:0.33},{unit:"ml"},{package_label:"330 ml"},{variant_description:"Other"},{barcode:"other"},{image_url:"https://example.org/actual.jpg"},{id:"other"},{country:"NO"},{is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},{sold_by_weight:true},{pack_count:2}]) assert.equal(referenceImageFor({...p,...patch}),null,JSON.stringify(patch));
 }
});
