import test from "node:test";
import assert from "node:assert/strict";
import { DRINK_IDS, DRINK_GROUPS, DRINK_DISPLAY_GROUPS, HELD_DRINK_GROUPS, reviewedDrink, reviewedContainer, drinkGroup } from "../src/lib/drinkGroups.js";
const now=new Date("2026-12-10T20:00:00Z"), rate={rate:95.81,rate_date:"2026-12-07"};
const no={id:"6b1301cd2a5d16d0b3f89c34",country:"NO",name:"Pepsi Max 4 x 1,5 l",brand:"Pepsi",quantity:6,unit:"l",pack_count:1};
const se={id:"6b163df272ae8f61a58947e6",country:"SE",name:"Pepsi Max",brand:"",quantity:12,unit:"l",variant_description:"8x1,5 liter"};
const z={id:"6add04310d48451d913300af",country:"SE",name:"Coca-Cola Zero",brand:"Coca-Cola",quantity:1500,unit:"ml",barcode:"5000112689792"};
const orig={id:"6ade5f4368f17840d106c251",country:"NO",name:"Coca-cola",brand:"Coca-cola",quantity:6,unit:"l",barcode:"7090000248093",pack_count:4,variant_description:"Kjøp Coca-cola. 1,5lx4 flaske hos MENY - 109,00 kr | MENY"};
const obs=(p,price,patch={})=>({id:"price-"+p.id,product_id:p.id,store_id:"store-"+p.country,store_country:p.country,currency:p.country==="NO"?"NOK":"SEK",price,price_type:"regular",price_basis:"package",is_current:true,confirmed_at:"2026-12-10T05:00:00Z",deposit_extra:true,...patch});
const noObs=obs(no,94.9,{id:"6b19c298ae52078ba52503ea",store_id:"6adcd4d57ea641c2daf52b2c",source:"oda",channel:"online",confirmed_at:"2026-12-09T21:05:28.305Z",source_url:"https://oda.com/no/products/12592-pepsi-pepsi-max-4-x-15l/",conditions:"Pant 12,00 kr kommer i tillegg og er ikke med i prisen eller literprisen."});
const seObs=obs(se,79.95,{price_type:"offer",valid_until:"2026-12-20"});
test("51 distinct identities keep original, zero and other flavours separate",()=>{
 assert.equal(DRINK_IDS.length,51);assert.equal(new Set(DRINK_IDS).size,51);
 assert.ok(reviewedDrink("zero",z));assert.equal(reviewedDrink("original",z),null);
 assert.ok(reviewedDrink("original",orig));
 for(const patch of [{name:"Pepsi Max Lime"},{quantity:1.5},{is_variant_group:true},{variant_description:"Pepsi Max/Zingo"},{package_uncertain:true}])assert.equal(reviewedDrink("pepsi",{...se,...patch}),null);
});
test("Pepsi Max 6 vs 12 litres, before separate deposit, uses actual package volume",()=>{
 const g=drinkGroup("pepsi",[no,se],[noObs,seObs],rate,now);
 assert.equal(g.unit,"l");assert.ok(Math.abs(g.no.unitPrice-94.9/6)<1e-9);
 assert.ok(Math.abs(g.se.unitPrice-79.95/12)<1e-9);
 assert.equal(g.percent,60);assert.match(g.no.depositLabel,/12 NOK/);
 assert.match(g.se.depositLabel,/beløp ikke oppgitt/);
});
test("unknown deposit basis suppresses percentage but keeps recorded price",()=>{
 const g=drinkGroup("pepsi",[no,se],[noObs,{...seObs,deposit_extra:null}],rate,now);
 assert.equal(g.percent,null);assert.ok(g.se);assert.match(g.missingReason,/pantgrunnlag/);
});
test("expired or conditional prices and altered informational notes never win",()=>{
 for(const patch of [{valid_until:"2026-12-09"},{min_packages:2},{max_packages:3},{price_type:"multiprice",price_basis:"bundle"},{membership_required:true},{conditions:"Medlem"},{confirmed_at:"2026-12-11T05:00:00Z"}])assert.equal(drinkGroup("pepsi",[se],[{...seObs,...patch}],rate,now).se,null);
 assert.equal(drinkGroup("pepsi",[no],[{...noObs,price:1}],rate,now).no,null);
});
test("ml is converted to litres and missing exchange rate suppresses savings",()=>{
 const g=drinkGroup("zero",[z],[obs(z,22.5)],null,now);assert.equal(g.se.unitPrice,15);assert.equal(g.seNok,null);assert.equal(g.percent,null);
});

const spriteNO={id:"6b171bf02881bfb1f4ba6529",country:"NO",name:"Sprite",brand:"Sprite",quantity:1.5,unit:"l",pack_count:1,variant_description:"1,5 l, Sprite – sitrusbrus"};
const spriteSE={id:"6b17178c80b9185499566f32",country:"SE",name:"Sprite",brand:"Sprite",quantity:1.5,unit:"l",pack_count:1,variant_description:"Kolsyrad läsk med sitron og lime, 1,5 l flaske"};
const spriteNoPrice=obs(spriteNO,41.5,{id:"6b171bf0f4b88c1cb34a05cb",store_id:"6adcd4d57ea641c2daf52b2c",source:"oda",channel:"online",confirmed_at:"2026-12-07T20:49:52.448Z",source_url:"https://oda.com/no/products/484-sprite-sprite/",conditions:"Nettpris hos Oda. Pant 3,00 NOK kommer i tillegg. Lokal lagerstatus er ikke verifisert."});
const spriteSePrice=obs(spriteSE,22.5,{id:"6b17178c93cb62e51fac6010",store_id:"6b12c90ced0dfd03307d522e",source:"mathem",channel:"online",confirmed_at:"2026-12-07T20:31:06.856Z",source_url:"https://www.mathem.se/se/products/4954-sprite-sprite/",conditions:"Pant 3,00 SEK per enhet – kommer i tillegg"});
const spriteBundle={...spriteSePrice,id:"6b17178cc2055c4fcd53787f",price:35,price_type:"multiprice",price_basis:"bundle",min_packages:2,valid_until:"2026-12-12",conditions:"Välj & blanda – gäller flera varianter. 2 för 35 kr t.o.m. 12.12.2026 eller så länge lagret räcker. Pant 3,00 SEK per flaska kommer i tillegg. Gäller ikke som ubetinget stykkpris."};
test("Sprite retains ordinary price and 48 percent saving when separate mixed offer exists",()=>{
 const g=drinkGroup("sprite",[spriteNO,spriteSE],[spriteNoPrice,spriteSePrice,spriteBundle],rate,now);
 assert.equal(g.se.unitPrice,15);assert.equal(g.percent,48);
 assert.equal(g.bundleOffers.length,1);assert.equal(g.bundleOffers[0].total,35);assert.equal(g.bundleOffers[0].pant,6);assert.equal(g.bundleOffers[0].litres,3);
 assert.ok(Math.abs(g.bundleOffers[0].unitPrice-35/3)<1e-9);
});
test("mixed campaign is excluded after expiry, any source change or competing current bundle",()=>{
 for(const patch of [{valid_until:"2026-12-11"},{min_packages:1},{membership_required:true},{max_packages:1},{price:34},{conditions:"Medlem"},{deposit_extra:false},{product_id:"other"},{source_url:"other"},{channel:"store"},{is_current:false}])
  assert.equal(drinkGroup("sprite",[spriteSE],[{...spriteBundle,...patch}],rate,now).bundleOffers.length,0);
 assert.equal(drinkGroup("sprite",[spriteSE],[spriteBundle],rate,new Date("2026-12-13T12:00:00Z")).bundleOffers.length,0);
 assert.equal(drinkGroup("sprite",[spriteSE],[spriteBundle,{...spriteBundle,id:"other"}],rate,now).bundleOffers.length,0);
 assert.equal(drinkGroup("sprite",[spriteSE],[spriteBundle],rate,now).se,null);
});
test("Fanta Exotic Zero is separate from ordinary Fanta Exotic and different package volumes",()=>{
 const n={id:"6b171f45da6fee35093112f2",country:"NO",name:"Fanta Exotic Zero Sugar",brand:"Fanta",quantity:0.5,unit:"l",pack_count:1,variant_description:"0,5 l, Fanta – sukkerfri Exotic med tropisk fruktsmak"};
 const s={id:"6b17178c80b9185499566f31",country:"SE",name:"Fanta Zero Sugar Exotic",brand:"Fanta",quantity:1.5,unit:"l",pack_count:1,variant_description:"Sockerfri kolsyrad läsk med tropisk fruktsmak, 1,5 l flaska"};
 const g=drinkGroup("exoticZero",[n,s],[obs(n,30.5),obs(s,22.5)],rate,now);
 assert.equal(g.no.unitPrice,61);assert.equal(g.se.unitPrice,15);assert.equal(g.percent,76);
 assert.equal(reviewedDrink("exoticZero",{...s,name:"Fanta Exotic"}),null);
 assert.equal(reviewedDrink("sprite",s),null);
});

const tonicNO={id:"6b171cb0e717a1a288447814",country:"NO",name:"Schweppes Tonic Zero",brand:"Schweppes",quantity:1,unit:"l",pack_count:1,variant_description:"1 l, Schweppes – sukkerfri tonic med kinin"};
const tonicSE={id:"6b17178c80b9185499566f34",country:"SE",name:"Schweppes Indian Tonic Zero",brand:"Schweppes",quantity:1.5,unit:"l",pack_count:1,variant_description:"Sockerfri tonic med kinin, 1,5 l flaske"};
const tonicNoObs=obs(tonicNO,44.5,{id:"6b171cb02cd3fd248ccfcc24",store_id:"6adcd4d57ea641c2daf52b2c",source:"oda",channel:"online",confirmed_at:"2026-12-07T20:53:04.010Z",source_url:"https://oda.com/no/products/25361-schweppes-tonic-zero/",conditions:"Nettpris hos Oda. Pant 3,00 NOK kommer i tillegg. Lokal lagerstatus er ikke verifisert."});
const tonicSeObs=obs(tonicSE,26.5,{id:"6b17178c93cb62e51fac6012",store_id:"6b12c90ced0dfd03307d522e",source:"mathem",channel:"online",confirmed_at:"2026-12-07T20:31:06.856Z",source_url:"https://www.mathem.se/se/products/64129-schweppes-indian-tonic-zero/",conditions:"Pant 3,00 SEK per enhet – kommer i tillegg"});
test("Tonic Zero uses exact source notes, different volumes and known separate pant",()=>{
 const g=drinkGroup("tonicZero",[tonicNO,tonicSE],[tonicNoObs,tonicSeObs],rate,now);
 assert.equal(g.no.unitPrice,44.5);assert.ok(Math.abs(g.se.unitPrice-26.5/1.5)<1e-9);assert.equal(g.percent,62);
 assert.match(g.no.depositLabel,/3 NOK/);assert.match(g.se.depositLabel,/3 SEK/);
 assert.equal(reviewedDrink("tonicZero",{...tonicSE,name:"Schweppes Ginger Ale"}),null);
});
test("Monster Ultra White review hold prevents ranking but preserves identity",()=>{
 const n={id:"6b1336e0cbf9dd2f7dad6885",country:"NO",name:"Monster Ultra White",brand:"Monster",quantity:2,unit:"l",pack_count:4};
 const s={id:"6b17077191d9941196faf018",country:"SE",name:"Monster Ultra White",brand:"Monster",quantity:2,unit:"l",pack_count:4,variant_description:"Energidryck Ultra Zero 4x500ml, 2000 ml – Mathem"};
 const single={...s,id:"6b17077191d9941196faf016",quantity:0.5,pack_count:1,variant_description:"Energidryck Ultra Zero, 500 ml – Mathem"};
 const sePrice=obs(s,64.5,{id:"6b1707716b1e6097c1e83640",store_id:"6b12c90ced0dfd03307d522e",source:"mathem",channel:"online",confirmed_at:"2026-12-07T19:22:25.316Z",source_url:"https://www.mathem.se/se/products/11143-monster-energy-energidryck-ultra-zero-4x500ml/",conditions:"Pant 4,00 SEK for firepakningen – kommer i tillegg"});
 const g=drinkGroup("monsterWhite",[n,s,single],[obs(n,79.9,{deposit_extra:null}),sePrice,obs(single,21.5)],rate,now);
 assert.equal(g.no,null);assert.equal(g.se,null);assert.equal(g.percent,null);assert.deepEqual(g.alternatives,{NO:[],SE:[]});assert.match(g.missingReason,/tilbakekallingskontroll/);assert.ok(reviewedDrink("monsterWhite",s));
 assert.equal(reviewedDrink("monsterOriginal",s),null);
 assert.equal(reviewedDrink("monsterWhite",{...s,name:"Monster Energy Zero Sugar"}),null);
});
test("Monster Original review hold prevents ranking despite valid price",()=>{
 const n={id:"6b1336dddc1eefa8470fb089",country:"NO",name:"Monster Energy",brand:"Monster",quantity:0.5,unit:"l",pack_count:1};
 const s={id:"6b17077191d9941196faf017",country:"SE",name:"Monster Energy",brand:"Monster",quantity:0.5,unit:"l",pack_count:1,variant_description:"Energidryck Green, 500 ml – Mathem"};
 const g=drinkGroup("monsterOriginal",[n,s],[obs(n,30.5,{deposit_extra:null}),obs(s,21.5)],rate,now);
 assert.equal(g.no,null);assert.equal(g.se,null);assert.equal(g.percent,null);assert.ok(reviewedDrink("monsterOriginal",s));assert.ok(DRINK_IDS.includes(s.id));
 assert.equal(reviewedDrink("monsterWhite",s),null);
});

test("reviewed Pepsi successor preserves old note rules and binds new evidence to exact price and timestamp",()=>{
 const clock=new Date("2026-12-11T14:00:00Z");
 // Source fields are from the owner-relayed Base44 write receipt, not a direct live connection.
 const newer={...noObs,id:"6b1bfe0139d44db71cf27b45",price:95.9,confirmed_at:"2026-12-11T13:43:26.828Z",price_date:"2026-12-11T13:43:26.828Z",fetched_at:"2026-12-11T13:43:26.828Z",store_name:"Oda",store_chain:"oda",unit_price:15.98,unit_price_unit:"l",min_packages:null,max_packages:null,membership_required:null,valid_from:null,valid_until:null,location_verified:null,is_demo:false};
 const proof={product_id:newer.product_id,store_id:newer.store_id,source_url:newer.source_url,confirmed_at:newer.confirmed_at,price:95.9,currency:"NOK",deposit_amount:12,deposit_extra:true,package_litres:6};
 newer.raw=JSON.stringify({reviewed_deposit_v1:proof});
 const g=drinkGroup("pepsi",[no,se],[{...noObs,is_current:false},newer,seObs],rate,clock);
 assert.equal(g.no.obs.id,newer.id);
 assert.deepEqual(g.no.checkout,{deposit:12,total:107.9,currency:"NOK"});
 assert.equal(drinkGroup("pepsi",[no],[newer],rate,new Date("2026-12-11T13:43:26.827Z")).no,null);
 assert.ok(Math.abs(g.no.unitPrice-95.9/6)<1e-9);
 assert.match(g.no.depositLabel,/12 NOK/);
 assert.equal(g.percent,60);
 for(const patch of [{id:"unreviewed-successor"},{raw:JSON.stringify({reviewed_deposit_v1:proof,other:true})},{raw:null},{raw:"bad"},{raw:JSON.stringify({reviewed_deposit_v1:{...proof,deposit_amount:1}})},{raw:JSON.stringify({reviewed_deposit_v1:{...proof,price:94.9}})},{confirmed_at:"2026-12-11T09:01:00Z"},{source:"manual"},{source_url:"other"},{id:noObs.id},{price:1},{conditions:newer.conditions+" Maks 3"},{membership_required:true},{max_packages:3},{valid_until:"2026-12-12"},{deposit_extra:false}]){
  assert.equal(drinkGroup("pepsi",[no],[{...newer,...patch}],rate,clock).no,null,JSON.stringify(patch));
 }
});

test("documented deposit yields checkout total, unknown amount remains unknown",()=>{
 const g=drinkGroup("pepsi",[no,se],[noObs,seObs],rate,now);
 assert.deepEqual(g.no.checkout,{deposit:12,total:106.9,currency:"NOK"});
 assert.equal(g.se.checkout,null);assert.equal(g.percent,60);
 const s=drinkGroup("sprite",[spriteNO,spriteSE],[spriteNoPrice,spriteSePrice,spriteBundle],rate,now);
 assert.deepEqual(s.no.checkout,{deposit:3,total:44.5,currency:"NOK"});
 assert.deepEqual(s.se.checkout,{deposit:3,total:25.5,currency:"SEK"});
 assert.equal(s.bundleOffers[0].total+s.bundleOffers[0].pant,41);
 const unknown=drinkGroup("pepsi",[se],[{...seObs,deposit_extra:false}],rate,now);
 assert.equal(unknown.se.checkout,null);
});

test("reviewed Pepsi labels show bottle count and total volume without changing product pack metadata",()=>{
 const g=drinkGroup("pepsi",[no,se],[noObs,seObs],rate,now);
 assert.equal(g.no.packageDisplay,"4 × 1,5 l (6 l)");
 assert.equal(g.se.packageDisplay,"8 × 1,5 l (12 l)");
 assert.equal(g.no.product.pack_count,1);assert.equal(g.se.product.pack_count,undefined);
 assert.equal(reviewedDrink("pepsi",{...no,quantity:1.5}),null);
 assert.equal(reviewedDrink("pepsi",{...se,variant_description:"4x1,5 liter"}),null);
});

test("held energy drink groups cannot appear in public group definitions",()=>{
 assert.equal(DRINK_GROUPS.length,7);assert.ok(DRINK_GROUPS.some(g=>g.key==="pepsiLime"));assert.deepEqual(HELD_DRINK_GROUPS,["monsterOriginal","monsterWhite"]);
 assert.ok(DRINK_GROUPS.every(g=>!HELD_DRINK_GROUPS.includes(g.key)));
 assert.equal(DRINK_IDS.length,51);
});

test("display separates reviewed cans and bottles without deleting legacy identities",()=>{
 for(const key of ["pepsi","original","zero"]){
  assert.ok(DRINK_DISPLAY_GROUPS.some(g=>g.key===key+"-cans"));
  assert.ok(DRINK_DISPLAY_GROUPS.some(g=>g.key===key+"-bottles"));
  assert.ok(!DRINK_DISPLAY_GROUPS.some(g=>g.key===key));
 }
 assert.ok(DRINK_DISPLAY_GROUPS.every(g=>!HELD_DRINK_GROUPS.includes(g.key)));
 assert.equal(reviewedContainer("pepsi",no),"bottles");
 assert.equal(reviewedContainer("pepsi",se),"bottles");
 assert.equal(reviewedContainer("pepsi",{...se,quantity:6}),null);
});
test("cheaper Norwegian can cannot win bottle comparison",()=>{
 const can={id:"6ae1829f5510754a93d43049",country:"NO",name:"Pepsi Max",brand:"Pepsi",quantity:3.3,unit:"l",barcode:"7044614876173",pack_count:10,variant_description:"Kjøp Pepsi Max. 0,33lx10 boks hos MENY - 109,00 kr | MENY"};
 assert.equal(reviewedContainer("pepsi",can),"cans");
 const observations=[noObs,seObs,obs(can,10)];
 const bottles=drinkGroup("pepsi-bottles",[no,se,can],observations,rate,now);
 assert.equal(bottles.no.product.id,no.id);
 assert.equal(bottles.se.product.id,se.id);
 assert.equal(bottles.alternatives.NO.length,1);
 const cans=drinkGroup("pepsi-cans",[no,se,can],observations,rate,now);
 assert.equal(cans.no.product.id,can.id);
 assert.equal(cans.se,null);
 assert.equal(cans.percent,null);
});
test("unknown Swedish packaging cannot silently win a split group",()=>{
 const unknown={id:"6add04310d48451d913300ad",country:"SE",name:"Coca-Cola Zero",brand:"COCA-COLA ZERO",quantity:1000,unit:"ml",barcode:"5000112689839"};
 assert.ok(reviewedDrink("zero",unknown));
 assert.equal(reviewedContainer("zero",unknown),null);
 for(const key of ["zero-bottles","zero-cans"])
  assert.equal(drinkGroup(key,[unknown],[obs(unknown,1)],rate,now).se,null);
});

// Exact exported December 12 product and price snapshots.
test("Pepsi Max Lime bottles stay separate and retain known deposit",()=>{
 const products=[{"id":"6b1d66ca79b4b2d3fc2a08e2","country":"NO","name":"Pepsi Max Lime","brand":"Pepsi","quantity":1.5,"unit":"l","barcode":"","variant_description":"Sukkerfri cola med limesmak, 1,5 l. Ingredienser: kullsyreholdig vann, fargestoff (karamell E150d), syrer (fosforsyre, sitronsyre), aromaer (inkludert naturlig limearoma med andre naturlige aromaer, koffein), søtstoffer (aspartam, acesulfam K), surhetsregulerende middel (natriumsitrat). Pant 3 kr. Tappet av Ringnes AS i Norge.","pack_count":1},{"id":"6b1d66ca377408103180ddd2","country":"SE","name":"Pepsi Max Lime","brand":"Pepsi","quantity":1.5,"unit":"l","barcode":"","variant_description":"Sukkerfri cola med limesmak, 1,5 l. Ingredienser: kolsyrat vatten, färgämne (E150d), aromer (koffein, naturlig citron- och limearom med andra naturliga aromer), syror (citronsyra, fosforsyra), sötningsmedel (aspartam, acesulfam K), surhetsregulerande medel (natriumcitrater). Pant 3 kr. Tillverkad av Carlsberg Sverige AB i Sverige.","pack_count":1}];
 const prices=[{"id":"6b1d66cbd84c6cc9612d81f8","product_id":"6b1d66ca79b4b2d3fc2a08e2","store_id":"6adcd4d57ea641c2daf52b2c","source":"oda","confirmed_at":"2026-12-12T15:22:49.373Z","price":40.5,"currency":"NOK","source_url":"https://oda.com/no/products/28391-pepsi-pepsi-max-lime/","conditions":"Pant 3,00 kr kommer i tillegg.","deposit_extra":true,"store_country":"NO","channel":"online","price_type":"regular","price_basis":"package","is_current":true,"min_packages":1,"membership_required":false},{"id":"6b1d66cbe840b2badf13fb62","product_id":"6b1d66ca377408103180ddd2","store_id":"6b12c90ced0dfd03307d522e","source":"mathem","confirmed_at":"2026-12-12T15:22:49.373Z","price":17.95,"currency":"SEK","source_url":"https://www.mathem.se/se/products/4788-pepsi-pepsi-max-lime/","conditions":"Pant 3,00 kr kommer i tillegg. Mathem merker prisen som prismatch; én flaske kan kjøpes uten medlemskap eller mengdekrav.","deposit_extra":true,"store_country":"SE","channel":"online","price_type":"regular","price_basis":"package","is_current":true,"min_packages":1,"membership_required":false}];
 const date=new Date("2026-12-14T12:00:00Z");
 const g=drinkGroup("pepsiLime",products,prices,null,date);
 assert.equal(g.no.unitPrice,27);assert.ok(Math.abs(g.se.unitPrice-17.95/1.5)<1e-9);
 assert.equal(g.no.checkout.total,43.5);assert.equal(g.se.checkout.total,20.95);
 assert.equal(drinkGroup("pepsi",products,prices,null,date).no,null);
 assert.equal(drinkGroup("pepsiLime",products,[{...prices[1],membership_required:true}],null,date).se,null);
 assert.equal(drinkGroup("pepsiLime",products,[{...prices[1],conditions:"Medlem"}],null,date).se,null);
 assert.equal(drinkGroup("pepsiLime",products,prices,null,new Date("2026-12-22T12:00:00Z")).se,null);
});
