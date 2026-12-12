import test from "node:test";
import assert from "node:assert/strict";
import { SOFT_DRINK_PACKS, softDrinkFilter } from "../src/lib/softDrinkPacks.js";
import { colaPack, colaOptions, colaGroups } from "../src/lib/colaPacks.js";
import { bestVisibleCola } from "../src/lib/mobileCards.js";
const now=Date.parse("2026-12-08T12:00:00Z");
const rate={rate:95.66,rate_date:"2026-12-04"};
const p=(id,barcode,name,brand,quantity,pack_count=1,country="SE")=>({id,barcode,name,brand,quantity,unit:"ml",pack_count,country});
const zingo=p("z","7310074009308","Läsk Apelsin","Zingo",6600,20);
const zero=p("zz","7310072000765","Apelsin Zero","Zingo",1980,6);
const sprite=p("s","05000112633795","Sprite Zero","Sprite",500,1,"NO");
const fanta=p("f","5000112690095","Fanta Zero Sugar Exotic","Fanta",1500);
const seven=p("7","7044610876375","7up Free","7UP",330,1,"NO");
const obs=(p,price,patch={})=>({id:p.id+"-obs",product_id:p.id,store_country:p.country,currency:p.country==="SE"?"SEK":"NOK",price,price_type:"regular",price_basis:"package",is_current:true,confirmed_at:"2026-12-07",...patch});
test("reviewed GTINs unique and mapped to correct variant and total volume",()=>{
 assert.equal(new Set(SOFT_DRINK_PACKS.map(x=>x.code)).size,SOFT_DRINK_PACKS.length);
 for(const item of [zingo,zero,sprite,fanta,seven]){
   const pack=colaPack(item);
   assert.ok(pack,item.id);assert.equal(pack.total,item.quantity);
   assert.ok(softDrinkFilter(pack.variant).barcode.$in.includes(item.barcode));
 }
 assert.equal(colaPack(zingo).variant,"Zingo Appelsin");
 assert.equal(colaPack(zero).variant,"Zingo Appelsin Zero");
 assert.equal(colaPack(sprite).variant,"Sprite Zero");
 assert.equal(colaPack(fanta).variant,"Fanta Exotic Zero");
});
test("never guesses a conflicting flavour, sugar category or package",()=>{
 for(const patch of [{name:"Zingo Jordgubb"},{name:"Zingo Apelsin Zero"},{variant_description:"Zero"},{quantity:330},{pack_count:1},{is_variant_group:true},{barcode:"unknown"},{brand:"Other"}])
   assert.equal(colaPack({...zingo,...patch}),null);
 assert.equal(colaPack({...sprite,name:"Sprite Chill Zero"}),null);
 assert.equal(colaPack({...seven,name:"7up Zero Pink Lemonade"}),null);
 assert.equal(colaPack({...fanta,name:"Fanta Exotic"}),null);
 const reduced=p("r","5000112650709","Fanta Appelsin Reduced Sugar","Fanta",500,1,"NO");
 assert.equal(colaPack(reduced).variant,"Fanta Appelsin (redusert sukker)");
 assert.equal(colaPack({...reduced,name:"Fanta Appelsin No Sugar Added"}),null);
});
test("separate groups and no promotion of expired or demo offers",()=>{
 const products=[zingo,zero,sprite,fanta,seven];
 const prices=products.map(p=>obs(p,50));
 assert.equal(colaGroups(products.map(product=>({product}))).length,5);
 const rows=colaOptions(products,prices,rate,"Zingo Appelsin","Alle",6600,now);
 assert.equal(rows.length,1);assert.equal(rows[0].product.id,zingo.id);assert.equal(rows[0].qty,1);
 assert.equal(bestVisibleCola(products.map((product,i)=>({product,display:prices[i]})),rate,"Zingo Appelsin","SE",now)?.product.id,zingo.id);
 for(const patch of [{is_demo:true},{membership_required:true},{price_type:"offer",valid_until:"2026-12-06"},{conditions:"Kupong"}])
  assert.equal(colaOptions([zingo],[obs(zingo,1,patch)],rate,"Zingo Appelsin","Alle",1,now).length,0);
});
