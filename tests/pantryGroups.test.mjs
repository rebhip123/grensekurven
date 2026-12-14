import test from "node:test";
import assert from "node:assert/strict";
import { PANTRY_IDS, reviewedPantry, pantryGroup } from "../src/lib/pantryGroups.js";
import { MEAT_IDS } from "../src/lib/meatGroups.js";
const now=new Date("2026-12-10T20:00:00Z");
const rate={rate:95.81,rate_date:"2026-12-07"};
const no={id:"6b129cb5db099757738796be",country:"NO",name:"Mellanrost filtermalt",brand:"Löfbergs",quantity:450,unit:"g"};
const se={id:"6b17310bfd48f4950a991bcf",country:"SE",name:"Bryggkaffe Mellanrost",brand:"Löfbergs",quantity:450,unit:"g",variant_description:"450 g, mellanrost, bryggkaffe"};
const dark={...se,id:"6b17310bfd48f4950a991bce",name:"Bryggkaffe Kharisma",variant_description:"450 g, mörkrost, bryggkaffe"};
const fetaNO={id:"6ae3416c92f7b4d0f7cffa5a",country:"NO",name:"Fetaost Gresk",brand:"Jacobs utvalgte",quantity:150,unit:"g",barcode:"7035620059087",pack_count:1,variant_description:"Kjøp Fetaost Gresk. Pdo 150g Jacobs Utvalgte hos MENY - 65,50 kr | MENY"};
const fetaSE={id:"6add8d7bacf929552cd7f154",country:"SE",name:"Fetaost",brand:"Olympus",quantity:100,unit:"g",barcode:"5202178005060"};
const obs=(p,price,patch={})=>({id:p.id+"-obs",product_id:p.id,store_id:"store-"+p.country,store_country:p.country,currency:p.country==="NO"?"NOK":"SEK",price,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:"2026-12-07T22:20:02.753Z",...patch});
test("fifty-one pantry identities are unique, separate from meat, and roast is visible",()=>{
 assert.equal(PANTRY_IDS.length,51);
 assert.equal(new Set([...PANTRY_IDS,...MEAT_IDS]).size,77);
 assert.match(reviewedPantry("coffee",dark).detail,/Mørkbrent/);
 for(const patch of [{name:"Kaffekapslar"},{name:"Kaffebönor"},{quantity:500},{is_variant_group:true},{variant_description:"450 g, hela bönor"}])assert.equal(reviewedPantry("coffee",{...se,...patch}),null);
 assert.equal(reviewedPantry("coffee",fetaSE),null);
});
test("coffee compares single-package regular prices and excludes limits and multibuy",()=>{
 const g=pantryGroup("coffee",[no,se,dark],[obs(no,118.9),obs(se,73.95),obs(dark,73.95),obs(no,95.12,{id:"no-offer",price_type:"offer",valid_until:"2026-12-19",max_packages:10,conditions:"Maks 10 per kunde"}),obs(se,139,{id:"bundle",price_basis:"bundle",price_type:"multiprice",min_packages:2})],rate,now);
 assert.equal(g.percent,40);
 assert.equal(g.alternatives.NO.length,1);
 assert.equal(g.alternatives.SE.length,2);
});
test("feta excludes salad cheese and compares package sizes correctly",()=>{
 const g=pantryGroup("feta",[fetaNO,fetaSE],[obs(fetaNO,65.5),obs(fetaSE,16.04)],rate,now);
 assert.ok(Math.abs(g.no.kg-436.6666666666667)<1e-8);
 assert.ok(Math.abs(g.se.kg-160.4)<1e-8);
 assert.equal(g.percent,65);
 assert.equal(reviewedPantry("feta",{...fetaSE,name:"Salladsost"}),null);
 assert.ok(reviewedPantry("feta",{...fetaNO,variant_description:fetaNO.variant_description.replace("65,50","69,90")}));
});

const jarNO={id:"6b129f4ebea9e04792c1a940",country:"NO",name:"Jarlsberg",brand:"TINE",quantity:700,unit:"g",pack_count:1,sold_by_weight:false,variant_description:"Hel bit, 700 g"};
const jarSE={id:"6b03c95443a0f2fbf0762c34",country:"SE",name:"Jarlsberg",brand:"Tine",quantity:1,unit:"kg",sold_by_weight:true,variant_description:"Tine, hel bit (ca. 830 g)"};
const jarOffer={price_basis:"unit",unit_price_unit:"kg",price_type:"offer",valid_until:"2026-12-13",confirmed_at:"2026-12-10T05:01:25.745Z"};
test("Jarlsberg compares actual package price and explicit loose-weight kg price",()=>{
 const g=pantryGroup("jarlsberg",[jarNO,jarSE],[obs(jarNO,133.5),obs(jarSE,89.95,jarOffer)],rate,now);
 assert.ok(Math.abs(g.no.kg-190.71428571428572)<1e-8);
 assert.equal(g.se.kg,89.95);
 assert.equal(g.percent,55);
 assert.equal(g.se.variableWeight,true);
});
test("loose-weight price must explicitly be per kg and current; sliced is excluded",()=>{
 for(const patch of [{price_basis:"package"},{unit_price_unit:"g"},{unit_price_unit:null},{valid_until:"2026-12-06"},{conditions:"Medlem"},{confirmed_at:"2026-12-11T00:00:00Z"}]){
  assert.equal(pantryGroup("jarlsberg",[jarSE],[obs(jarSE,1,{...jarOffer,...patch})],rate,now).se,null);
 }
 for(const patch of [{sold_by_weight:false},{variant_description:"Skivet, 600 g"},{brand:"Skivet"},{quantity:0.83},{package_uncertain:true}]){
  assert.equal(reviewedPantry("jarlsberg",{...jarSE,...patch}),null);
 }
});

const oatsNO={id:"6ae3416c92f7b4d0f7cffa5b",country:"NO",name:"Havregryn",brand:"Urkraft",quantity:1.2,unit:"kg",barcode:"7020655841165",pack_count:1,variant_description:"Kjøp Havregryn. Lettkokte 1,2kg Urkraft hos MENY - 29,90 kr | MENY"};
const oatsSE={id:"6add044aa1bbb99de4fbcebe",country:"SE",name:"Havregryn",brand:"GARANT",quantity:1500,unit:"g",barcode:"7311043026838"};
const oatsPrice={"id":"6b19c3cb94552536f907376e","product_id":"6add044aa1bbb99de4fbcebe","store_id":"6b12c90ced0dfd03307d522e","store_country":"SE","source":"mathem","channel":"online","source_url":"https://www.mathem.se/se/products/47859-garant-havregryn/","price_type":"regular","price_basis":"package","confirmed_at":"2026-12-09T21:10:32.089Z","price":20.77,"currency":"SEK","conditions":"Ordinær nettpris hos Mathem, 1,5 kg. Ikke en fysisk grensebutikkpris.","is_current":true};
test("oats accepts only the reviewed informational source note, computes same kg basis",()=>{
 const g=pantryGroup("oats",[oatsNO,oatsSE],[obs(oatsNO,24.9),oatsPrice],rate,now);
 assert.ok(Math.abs(g.no.kg-20.75)<1e-8);
 assert.ok(Math.abs(g.se.kg-20.77/1.5)<1e-8);
 assert.equal(g.percent,36);
 assert.match(reviewedPantry("oats",oatsNO).detail,/Lettkokte/);
});
test("informational-note exception cannot authorize changed source or purchase requirements",()=>{
 for(const patch of [{id:"other"},{conditions:oatsPrice.conditions+" Maks 2"},{source:"store_offers"},{store_id:"other"},{channel:"physical"},{source_url:"https://example.invalid"},{price:1},{confirmed_at:"2026-12-10T19:00:00Z"},{membership_required:true},{max_packages:3},{min_packages:2},{price_type:"offer",valid_until:"2026-12-13"}]){
  const g=pantryGroup("oats",[oatsSE],[{...oatsPrice,...patch}],rate,now);
  assert.equal(g.se,null,JSON.stringify(patch));
 }
 assert.equal(reviewedPantry("oats",{...oatsSE,name:"Havregryn Fiber"}),null);
 assert.equal(reviewedPantry("oats",{...oatsSE,name:"Havregryn Eko"}),null);
});

test("Philadelphia Original compares the same 200 g product, excludes light or flavoured variants",()=>{
 const n={id:"6b17310bfd48f4950a991bcc",country:"NO",name:"Philadelphia Original",brand:"Philadelphia",quantity:200,unit:"g",variant_description:"Original, 200 g, Philadelphia"};
 const s={id:"6b17310bfd48f4950a991bd0",country:"SE",name:"Färskost Original 21%",brand:"Philadelphia",quantity:200,unit:"g",variant_description:"200 g, färskost 21 %, Philadelphia"};
 const g=pantryGroup("philadelphia",[n,s],[obs(n,36.5),obs(s,20.95)],rate,now);
 assert.equal(g.no.kg,182.5);assert.ok(Math.abs(g.se.kg-104.75)<1e-9);assert.equal(g.percent,45);
 assert.equal(reviewedPantry("philadelphia",{...s,name:"Färskost Light"}),null);
 assert.equal(reviewedPantry("philadelphia",{...n,variant_description:"Vitløk, 200 g, Philadelphia"}),null);
});
test("Norwegian Kharisma is included without admitting different coffee variants",()=>{
 const n={id:"6b129cb5db099757738796bf",country:"NO",name:"Kharisma filtermalt",brand:"Löfbergs",quantity:450,unit:"g"};
 const g=pantryGroup("coffee",[n,dark],[obs(n,124),obs(dark,73.95)],rate,now);
 assert.equal(g.percent,43);assert.match(reviewedPantry("coffee",n).detail,/Mørkbrent/);
 assert.equal(reviewedPantry("coffee",{...n,name:"Kharisma hele bønner"}),null);
});

test("unverified turkey cut cannot enter pantry comparison even with corrected prices",()=>{
 const n={id:"6b129f4ebea9e04792c1a945",country:"NO",name:"Frossent kalkunfilet i form",brand:"Stange",quantity:700,unit:"g",pack_count:1,sold_by_weight:true,variant_description:"Kalkunbryst uten ben og med skinn, fryst, ca. 700 g, variabel vekt"};
 const s={id:"6b0d03b49da4133af3668189",country:"SE",name:"Kalkunstek med skinn",brand:"Granhøj",quantity:1,unit:"kg",sold_by_weight:true,variant_description:"Granhøj, benfri, fryst"};
 const g=pantryGroup("turkey",[n,s],[obs(n,433.57,{price_basis:"unit",unit_price_unit:"kg"}),obs(s,99.95,{price_basis:"unit",unit_price_unit:"kg"})],rate,now);
 assert.equal(g.no,null);assert.equal(g.se,null);assert.equal(g.percent,null);
 assert.ok(!PANTRY_IDS.includes(n.id)&&!PANTRY_IDS.includes(s.id));
});

test("December 11 reported Mathem oats prices rank existing alternatives correctly",()=>{
 const axa={id:"6add044aa1bbb99de4fbceb9",country:"SE",name:"Havregryn",brand:"AXA",quantity:1500,unit:"g",barcode:"7310130321085"};
 const gyll={id:"6add044aa1bbb99de4fbceb8",country:"SE",name:"Havregryn",brand:"Gyllenhammars",quantity:1000,unit:"g",barcode:"7310130321283"};
 const confirmed_at="2026-12-11T17:06:49Z";
 const common={store_id:"6b12c90ced0dfd03307d522e",source:"mathem",channel:"online",location_verified:false,confirmed_at,is_demo:false,membership_required:false,deposit_extra:false};
 const n=obs(oatsNO,24.9,{id:"6b12f9b079bf77e545cd6379",store_id:"6adcd4d57ea641c2daf52b2c",source:"oda",confirmed_at});
 const a=obs(axa,22.5,{...common,id:"6b1c383748471f0253d0bebf"});
 const g=obs(gyll,25.08,{...common,id:"6b1c383748471f0253d0bec0"});
 const time=new Date("2026-12-11T18:00:00Z");
 const result=pantryGroup("oats",[oatsNO,oatsSE,axa,gyll],[n,oatsPrice,a,g],rate,time);
 assert.deepEqual(result.alternatives.SE.map(x=>x.product.id),[oatsSE.id,axa.id,gyll.id]);
 assert.equal(result.percent,36);
 assert.ok(Math.abs(result.seNok-20.77/1.5*.9581)<1e-8);
 assert.ok(g.price*.9581>result.no.kg);
 assert.ok(result.alternatives.SE.every(x=>x.obs.channel==="online"));
 const withoutGarant=pantryGroup("oats",[oatsNO,axa,gyll],[n,a,g],rate,time);
 assert.equal(withoutGarant.se.product.id,axa.id);
 assert.equal(withoutGarant.percent,31);
 assert.equal(pantryGroup("oats",[oatsNO,gyll],[n,g],rate,time).percent,-16);
 assert.equal(pantryGroup("oats",[oatsNO,axa],[n,{...a,conditions:"Medlemspris"}],rate,time).se,null);
});

test("imported Delivida mozzarella compares reviewed 500 g products and excludes fresh or blended cheese",()=>{
 const n={id:"6b1c20e577d87aa7c2e7b08a",country:"NO",name:"Revet Mozzarella",brand:"Delivida",quantity:500,unit:"g",package_label:"500 g",pack_count:1,source:"oda",source_product_id:"69650",source_url:"https://oda.com/no/products/69650-delivida-revet-mozzarella/",dedup_key:"oda:69650",sold_by_weight:false,is_demo:false};
 const s={...n,id:"6b1c20e6e3ffa2eec376ca7e",country:"SE",name:"Mozzarella Riven Ost",source:"mathem",source_product_id:"69744",source_url:"https://www.mathem.se/se/products/69744-delivida-mozzarella-riven-ost/",dedup_key:"mathem:69744"};
 const clock=new Date("2026-12-11T18:30:00Z");
 const common={confirmed_at:"2026-12-11T15:53:32Z",channel:"online",location_verified:false,is_demo:false,deposit_extra:false,membership_required:false};
 const noObs=obs(n,89.9,{...common,id:"6b1c20e6341d79a9b08e5c71",source:"oda",store_id:"6adcd4d57ea641c2daf52b2c"});
 const seObs=obs(s,47.95,{...common,id:"6b1c20e6dd5dc9627ce966a4",source:"mathem",store_id:"6b12c90ced0dfd03307d522e"});
 const g=pantryGroup("mozzarella",[n,s],[noObs,seObs],rate,clock);
 assert.equal(g.no.kg,179.8);assert.equal(g.se.kg,95.9);
 assert.ok(Math.abs(g.seNok-91.88179)<1e-8);assert.equal(g.percent,49);
 for(const patch of [{name:"Mozzarella i lake"},{name:"Pizzaost 4 oster"},{quantity:250},{package_label:"250 g"},{source_product_id:"other"},{source_url:"https://example.invalid"},{dedup_key:"other"},{source:"manual"},{id:"other"},{is_variant_group:true},{is_demo:true}])assert.equal(reviewedPantry("mozzarella",{...s,...patch}),null);
 assert.equal(reviewedPantry("mozzarella",{...s,id:"6adedeba2012d3943144a03d"}),null);
 assert.equal(pantryGroup("mozzarella",[n,s],[noObs,{...seObs,membership_required:true}],rate,clock).se,null);
});

const newClock=new Date("2026-12-14T16:00:00Z");
const newRate={rate:95.1,rate_date:"2026-12-11"};
const newObs=(p,price,patch={})=>obs(p,price,{confirmed_at:"2026-12-12T15:00:00Z",channel:"online",...patch});
test("Brie compares different brands and sizes on kg basis",()=>{
 const n={id:"6ae3416c92f7b4d0f7cffa59",country:"NO",name:"Brie",brand:"Dovre ysteri",quantity:150,unit:"g",barcode:"7038010020698",variant_description:"Kjøp Brie. 150g Dovre Ysteri hos MENY - 49,90 kr | MENY",pack_count:1};
 const s={id:"6b1d426bb55eb9e11b978ffb",country:"SE",name:"Brie Vitmögelost 30%",brand:"Garant",quantity:500,unit:"g",variant_description:"Fransk brie, 30 % fett, tillverkad i Frankrike. Ingredienser: pastöriserad mjölk, pastöriserad grädde, salt, syrningskultur, mikrobiellt ystenzym."};
 const g=pantryGroup("brie",[n,s],[newObs(n,49.9),newObs(s,58.5)],newRate,newClock);
 assert.equal(g.se.kg,117);assert.ok(Math.abs(g.no.kg-49.9/.15)<1e-8);
 assert.equal(g.percent,67);
 assert.equal(reviewedPantry("brie",{...s,name:"Camembert"}),null);
 assert.equal(pantryGroup("brie",[n,s],[newObs(n,49.9),newObs(s,1,{membership_required:true})],newRate,newClock).se,null);
});
test("Spaghetti compares lowest eligible Norwegian reference instead of expensive brand",()=>{
 const n={id:"6ade5d04eea9ca7edf2a6979",country:"NO",name:"Spaghetti",brand:"First price",quantity:1,unit:"kg",barcode:"7311041013519",pack_count:1,variant_description:"Kjøp Spaghetti. 1kg First Price hos MENY - 19,90 kr | MENY"};
 const expensive={...n,id:"6ade5d04eea9ca7edf2a6978",brand:"Barilla",barcode:"8076800105056",variant_description:"Kjøp Spaghetti. 1kg Barilla hos MENY - 34,90 kr | MENY"};
 const s={id:"6b1d4abcfbc0bf426bfb9737",country:"SE",name:"Spaghetti",brand:"Barilla",quantity:1800,unit:"g",pack_count:1,variant_description:"Barilla Spaghetti n.5, durumvetepasta i storpack 1,8 kg. Tillverkad i Italien."};
 const g=pantryGroup("spaghetti",[n,expensive,s],[newObs(n,19.9),newObs(expensive,30.5),newObs(s,30.5)],newRate,newClock);
 assert.equal(g.no.product.id,n.id);assert.ok(Math.abs(g.se.kg-30.5/1.8)<1e-8);
 assert.equal(g.percent,19);
 for(const variant of ["Fersk","Glutenfri","Fullkorn"])
  assert.equal(reviewedPantry("spaghetti",{...s,name:"Spaghetti "+variant}),null);
});
test("Fullkorn and peanut butter textures remain distinct",()=>{
 const whole={id:"6b1c7a6579aa55ae358a8b2d",country:"SE",name:"Spaghetti Fullkorn",brand:"Barilla",quantity:1000,unit:"g",pack_count:1,variant_description:"Spaghetti Fullkorn 1000 g, Barilla"};
 const smooth={id:"6adcd49ad03ba28fbf3783f8",country:"SE",name:"Jordnötssmör Creamy",brand:"Skippy",quantity:340,unit:"g",barcode:"0037600160421"};
 const crunchy={id:"6b1d4abb6cf6c0cda9e49ded",country:"SE",name:"Jordnötssmör Crunchy",brand:"Skippy",quantity:340,unit:"g",pack_count:1,variant_description:"Skippy Jordnötssmör Crunchy, 340 g. Jordnötter 91 %, socker, rapsolja, bomullsfröolja, salt. Tillverkad i Nederländerna."};
 assert.ok(reviewedPantry("wholegrainSpaghetti",whole));assert.equal(reviewedPantry("spaghetti",whole),null);
 assert.ok(reviewedPantry("peanutSmooth",smooth));assert.ok(reviewedPantry("peanutCrunchy",crunchy));
 assert.equal(reviewedPantry("peanutCrunchy",smooth),null);assert.equal(reviewedPantry("peanutSmooth",crunchy),null);
});

test("ordinary feta compares budget brands from both countries",()=>{
 const n={id:"6b1d4abb34e6dbd6f7a6d0fd",country:"NO",name:"Fetaost",brand:"REMA 1000",quantity:200,unit:"g",pack_count:1,variant_description:"Gresk fetaost av pasteurisert sauemelk og geitemelk, 200 g. Fett 23 g per 100 g. Produsert i Hellas."};
 const s={id:"6b1d4abba5474cc1b121b723",country:"SE",name:"Fetaost 25%",brand:"Garant",quantity:150,unit:"g",pack_count:1,variant_description:"Grekisk fetaost av pastöriserad får- och getmjölk, 150 g. Namnet anger 25 % fett i torrsubstansen, næringsdeklarasjonen oppgir 23 g fett per 100 g. Tillverkad i Grekland."};
 const g=pantryGroup("feta",[n,s],[newObs(n,49.9),newObs(s,25.5)],newRate,newClock);
 assert.ok(Math.abs(g.no.kg-249.5)<1e-8);assert.equal(g.se.kg,170);assert.equal(g.percent,35);
 assert.equal(reviewedPantry("feta",{...s,name:"Salladsost"}),null);
});
test("lasagne sheets choose cheaper Norwegian alternative",()=>{
 const n={id:"6ade5d04eea9ca7edf2a697a",country:"NO",name:"Lasagneplater",brand:"Eldorado",quantity:500,unit:"g",pack_count:1,barcode:"7035620041624",variant_description:"Kjøp Lasagneplater. 500g Eldorado hos MENY - 33,90 kr | MENY"};
 const expensive={...n,id:"6ade5d04eea9ca7edf2a6973",name:"Lasagne Gul",brand:"Barilla",barcode:"8076809523738",variant_description:"Kjøp Lasagne Gul. 500g Barilla hos MENY - 46,90 kr | MENY"};
 const s={id:"6b1c7a6579aa55ae358a8b2e",country:"SE",name:"Lasagneplattor",brand:"Barilla",quantity:500,unit:"g",pack_count:1,variant_description:"Lasagneplattor 500 g, Barilla"};
 const g=pantryGroup("lasagne",[n,expensive,s],[newObs(n,33.9),newObs(expensive,46.9),newObs(s,29.5)],newRate,newClock);
 assert.equal(g.no.product.id,n.id);assert.equal(g.se.kg,59);assert.equal(g.percent,17);
 assert.equal(reviewedPantry("lasagne",{...s,name:"Lasagneplattor Glutenfri"}),null);
});
test("basil sauce compares reviewed packages but not other sauce flavours",()=>{
 const n={id:"6b12f9ae38054a59bfaad906",country:"NO",name:"Pastasaus basilikum",brand:"Barilla",quantity:400,unit:"g",pack_count:1,variant_description:"Basilico pastasaus, 400 g"};
 const s={id:"6add044aa1bbb99de4fbced4",country:"SE",name:"Pastasås Basilika",brand:"Barilla",quantity:400,unit:"g",barcode:"8076809513739"};
 const g=pantryGroup("basilSauce",[n,s],[newObs(n,26.5),newObs(s,19.95)],newRate,newClock);
 assert.equal(g.percent,28);assert.ok(Math.abs(g.se.kg-49.875)<1e-8);
 assert.equal(reviewedPantry("basilSauce",{...s,name:"Pastasås Classico"}),null);
 assert.equal(pantryGroup("basilSauce",[n,s],[newObs(n,26.5),newObs(s,1,{price_type:"offer",valid_until:"2026-12-13"})],newRate,newClock).se,null);
});
