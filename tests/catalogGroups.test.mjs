import test from "node:test";
import assert from "node:assert/strict";
import { catalogGroups } from "../src/lib/catalogGroups.js";
import { extraCatalogIdentity, EXTRA_CATALOG_GROUPS } from "../src/lib/extraCatalogGroups.js";
import { groupQuickAdd } from "../src/lib/groupQuickAdd.js";

const now=new Date("2026-12-16T12:00:00Z");
const rate={rate:95.6,rate_date:"2026-12-16",source:"norges-bank"};
const make=(id,quantity,barcode,extra={})=>({product:{id,country:"SE",name:"Nötfärs 12% Sverige",brand:"Garant",quantity,unit:"g",barcode,...extra}});
const large=make("6b027754a7fa3e51522231f8",800,"7340083498893");
const small=make("6af93cb41ba29b59790f283e",300,"7340045504143");
const unrelated=make("unreviewed",500,"unreviewed");
const obs=(vm,id,price,store_id="store-a",extra={})=>({id,product_id:vm.product.id,store_id,store_country:"SE",currency:"SEK",price,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:"2026-12-16T10:00:00Z",...extra});
const prices=[obs(small,"a",45),obs(large,"b",80)];
test("reviewed matching groups select cheapest per kg, keep all visible rows and original order",()=>{
 const groups=catalogGroups([unrelated,small,large],prices,rate,"SE","",now);
 assert.equal(groups.length,2);
 assert.equal(groups[0].items[0].product.id,unrelated.product.id);
 const group=groups[1];
 assert.equal(group.kind,"reviewed");
 assert.equal(group.title,"Kjøttdeig av storfe");
 assert.equal(group.winner.product.id,large.product.id);
 assert.equal(group.winner.kg,100);
 assert.deepEqual(group.items.map(v=>v.product.id),[small.product.id,large.product.id]);
 assert.equal(groupQuickAdd(group.winner,now)?.productId,large.product.id);
});
test("selected store, purchase conditions, stale prices and changed identity are respected",()=>{
 const differentStore=obs(small,"cheap-other",3,"store-b");
 const sameNamed=[obs(large,"first",80,"store-a",{store_name:"Kjede"}),obs(small,"second",15,"store-b",{store_name:"Kjede"}),obs(small,"different",1,"store-c",{store_name:"Annen"})];
 assert.equal(catalogGroups([small,large],sameNamed,rate,"SE",{id:"store-a",name:"Kjede"},now)[0].winner.obs.id,"second");
 assert.equal(catalogGroups([small,large],[...prices,differentStore],rate,"SE","store-a",now)[0].winner.product.id,large.product.id);
 for(const extra of [{membership_required:true},{conditions:"Kun kupong"},{min_packages:2},{confirmed_at:"2026-11-01T00:00:00Z"},{is_demo:true}]){
  const group=catalogGroups([small,large],[obs(small,"conditional",1,"store-a",extra),prices[1]],rate,"SE","store-a",now)[0];
  assert.equal(group.winner.product.id,large.product.id);
  assert.equal(group.items.length,2);
 }
 const changed={product:{...small.product,quantity:500}};
 for (const rows of [[changed,large],[unrelated,large]]){
  assert.equal(catalogGroups(rows,prices,rate,"SE","",now).every(g=>g.kind==="item"),true);
 }
 const missing=catalogGroups([small,large],[],rate,"SE","",now);
 assert.equal(missing.length,1);
 assert.equal(missing[0].winner,null);
 assert.equal(missing[0].items.length,2);
 assert.equal(groupQuickAdd(missing[0].winner,now),null);
 assert.equal(catalogGroups([small],prices,rate,"SE","",now).length,1);
});

const capsuleProducts=[
  {
    "id": "6ae122a065e1c2602a6b1f8f",
    "country": "NO",
    "name": "Starbucks",
    "brand": "Starbucks",
    "quantity": 10,
    "unit": "stk",
    "barcode": "8445291366329",
    "pack_count": 10,
    "variant_description": "Kjøp Starbucks. Espresso Roast 10x55g hos MENY - 63,90 kr | MENY",
    "source": "meny",
    "source_product_id": "8445291366329",
    "source_url": "https://meny.no/varer/drikke/kaffe/kaffekapsler/starbucks-8445291366329",
    "category": "Drikke",
    "package_label": "10 stk"
  },
  {
    "id": "6aeabd0d9b7104496fa15aeb",
    "country": "SE",
    "name": "Espresso Roast Kaffekapslar",
    "brand": "Starbucks",
    "quantity": 36,
    "unit": "st",
    "barcode": "8445291367647",
    "pack_count": null,
    "variant_description": null,
    "source": "primat",
    "source_product_id": "101841014_ST",
    "source_url": null,
    "category": "Dryck > Kaffe > Kapslar",
    "package_label": "36 st"
  },
  {
    "id": "6b1d08fc3106bdd0f8fa7a33",
    "country": "SE",
    "name": "Espresso Roast Kaffekapslar",
    "brand": "Starbucks",
    "quantity": 10,
    "unit": "stk",
    "barcode": null,
    "pack_count": 10,
    "variant_description": "Espresso Roast Kaffekapslar 10 st, STARBUCKS",
    "source": "mathem",
    "source_product_id": "67709",
    "source_url": "https://www.mathem.se/se/products/67709-starbucks-espresso-roast-kaffekapslar/",
    "category": "Drikke",
    "package_label": "10 stk"
  }
];
const potatoes=[
  {
    "id": "6addf2a3d060b75c12a50724",
    "country": "SE",
    "name": "Potetgrateng",
    "brand": "Längta",
    "quantity": 2,
    "unit": "kg",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Längta, 2 kg",
    "source": "store_offers",
    "source_product_id": "nordby-supermarket:potetgrateng:längta, 2 kg",
    "source_url": "https://www.nordbysupermarket.se/ukens-tilbud",
    "category": "pantry",
    "package_label": "2 kg"
  },
  {
    "id": "6addf2a56417dd3d0c799482",
    "country": "SE",
    "name": "Potetgrateng",
    "brand": "Längta",
    "quantity": 800,
    "unit": "g",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Längta, 800 g",
    "source": "store_offers",
    "source_product_id": "maximat-nordby:potetgrateng:längta, 800 g",
    "source_url": "https://www.maximatnordby.se/ukens-tilbud",
    "category": "pantry",
    "package_label": "800 g"
  },
  {
    "id": "6af15458e97fffe652df51fd",
    "country": "SE",
    "name": "Potetgrateng",
    "brand": "Längta",
    "quantity": 2,
    "unit": "kg",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Längta, 2 kg (maks 2 stk)",
    "source": "store_offers",
    "source_product_id": "maximat-svinesund:potetgrateng:längta, 2 kg (maks 2 stk)",
    "source_url": "https://www.maximatsvinesund.se/ukens-tilbud",
    "category": "pantry",
    "package_label": "2 kg"
  }
];
test("reviewed capsule packs rank by capsule, not by package; only approved reference prices compete",()=>{
 const se=capsuleProducts.filter(p=>p.country==="SE").map(product=>({product}));
 const no=capsuleProducts.find(p=>p.country==="NO");
 const small=se.find(v=>v.product.quantity===10),large=se.find(v=>v.product.quantity===36);
 const priceRows=[obs(small,"capsule-small",54.42),obs(large,"capsule-large",146.70)];
 const related={products:[no],observations:[obs({product:no},"norway",63.9,"no-shop",{store_country:"NO",currency:"NOK"})],matches:[{status:"approved",no_product_id:no.id,se_product_id:small.product.id}]};
 const [g]=catalogGroups(se,priceRows,rate,"SE","store-a",now,related);
 assert.equal(g.unit,"stk");assert.equal(g.winner.product.id,large.product.id);
 assert.ok(Math.abs(g.winner.unitPrice-146.7/36)<1e-9);
 assert.equal(g.reference.product.id,no.id);assert.equal(g.reference.unitPrice,6.39);
 assert.equal(catalogGroups(se,priceRows,rate,"SE","",now,{...related,matches:[]})[0].reference,null);
 const changed={product:{...small.product,name:"Blonde Espresso Roast Kaffekapslar"}};
 assert.equal(catalogGroups([changed,large],priceRows,rate,"SE","",now).every(g=>g.kind==="item"),true);
 const unknown={product:{...small.product,id:"new-unreviewed-id"}};
 assert.equal(catalogGroups([unknown,large],priceRows,rate,"SE","",now).every(g=>g.kind==="item"),true);
});
test("reviewed duplicates retain all rows even when prices expire, and limited product snapshots cannot win",()=>{
 const rows=potatoes.map(product=>({product}));
 assert.equal(EXTRA_CATALOG_GROUPS.length,48);
 assert.ok(rows.every(v=>extraCatalogIdentity("potatoGratin",v.product)));
 const allStale=rows.map((v,i)=>obs(v,"stale-"+i,10,"shop",{confirmed_at:"2026-11-01T00:00:00Z"}));
 const [g]=catalogGroups(rows,allStale,rate,"SE","",now);
 assert.equal(g.title,"Potetgrateng");assert.equal(g.winner,null);
 assert.equal(g.items.length,3);
 const fresh=[obs(rows[0],"normal",40),obs(rows[2],"limited",1)];
 const [withPrice]=catalogGroups(rows,fresh,rate,"SE","",now);
 assert.equal(withPrice.winner.product.id,rows[0].product.id);
 assert.equal(withPrice.items.length,3);
});

const additionalSnapshots=[
  {
    "id": "6b1d426a2c37d940f43e25a9",
    "country": "NO",
    "name": "Soyasaus",
    "brand": "Kikkoman",
    "category": "Middagstilbehør",
    "quantity": 1,
    "unit": "l",
    "barcode": null,
    "pack_count": 1,
    "variant_description": "Kikkoman Soyasaus, naturlig brygget, 1 l. Vann, soyabønner, hvete, salt. 16,9 g salt per 100 g. Produsert i Nederland.",
    "source": "oda",
    "source_product_id": "12964",
    "source_url": "https://oda.com/no/products/12964-kikkoman-soyasaus/",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": false,
    "is_variant_group": null,
    "sold_by_weight": null
  },
  {
    "id": "6b1d426a34717b96b3ea4d72",
    "country": "NO",
    "name": "Soyasaus",
    "brand": "Kikkoman",
    "category": "Middagstilbehør",
    "quantity": 150,
    "unit": "ml",
    "barcode": null,
    "pack_count": 1,
    "variant_description": "Kikkoman Soyasaus, naturlig brygget, 150 ml. Vann, soyabønner, hvete, salt. 16,9 g salt per 100 g. Produsert i Nederland.",
    "source": "oda",
    "source_product_id": "548",
    "source_url": "https://oda.com/no/products/548-kikkoman-soyasaus/",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": false,
    "is_variant_group": null,
    "sold_by_weight": null
  },
  {
    "id": "6b1d426a7856512b7757d9cd",
    "country": "SE",
    "name": "Soyasaus",
    "brand": "Kikkoman",
    "category": "Middagstilbehør",
    "quantity": 150,
    "unit": "ml",
    "barcode": null,
    "pack_count": 1,
    "variant_description": "Kikkoman Soja, naturligt bryggd, 150 ml. Vatten, sojabönor, vete, salt. 16,9 g salt per 100 g. Tillverkad i Nederländerna.",
    "source": "mathem",
    "source_product_id": "8765",
    "source_url": "https://www.mathem.se/se/products/8765-kikkoman-soja/",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": false,
    "is_variant_group": null,
    "sold_by_weight": null
  },
  {
    "id": "6b1d426ac4e22342fb1ad277",
    "country": "SE",
    "name": "Soyasaus",
    "brand": "Kikkoman",
    "category": "Middagstilbehør",
    "quantity": 1,
    "unit": "l",
    "barcode": null,
    "pack_count": 1,
    "variant_description": "Kikkoman Japansk Soja, naturligt bryggd, 1 l. Vatten, sojabönor, vete, salt. 16,9 g salt per 100 g. Tillverkad i Nederländerna.",
    "source": "mathem",
    "source_product_id": "3916",
    "source_url": "https://www.mathem.se/se/products/3916-kikkoman-japansk-soja/",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": false,
    "is_variant_group": null,
    "sold_by_weight": null
  },
  {
    "id": "6addf2a70bac1ab660d132ca",
    "country": "SE",
    "name": "Serranoskinke",
    "brand": "Porxas",
    "category": "other",
    "quantity": 400,
    "unit": "g",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Porxas, 400 g",
    "source": "store_offers",
    "source_product_id": "maximat-svinesund:serranoskinke:porxas, 400 g",
    "source_url": "https://www.maximatsvinesund.se/ukens-tilbud",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": null,
    "is_variant_group": false,
    "sold_by_weight": false
  },
  {
    "id": "6adedeb8fdd13aa8acf4243f",
    "country": "SE",
    "name": "Serranoskinke",
    "brand": "Porxas",
    "category": "other",
    "quantity": 400,
    "unit": "g",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Porxas, 400 g",
    "source": "store_offers",
    "source_product_id": "nordby-supermarket:serranoskinke:porxas, 400 g",
    "source_url": "https://www.nordbysupermarket.se/ukens-tilbud",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": null,
    "is_variant_group": false,
    "sold_by_weight": false
  },
  {
    "id": "6af15455262933aa958af549",
    "country": "SE",
    "name": "Serranoskinke",
    "brand": "Porxas",
    "category": "other",
    "quantity": 400,
    "unit": "g",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Porxas, 400 g (maks 2 stk)",
    "source": "store_offers",
    "source_product_id": "nordby-supermarket:serranoskinke:porxas, 400 g (maks 2 stk)",
    "source_url": "https://www.nordbysupermarket.se/ukens-tilbud",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": null,
    "is_variant_group": false,
    "sold_by_weight": false
  },
  {
    "id": "6adedeba2012d3943144a03b",
    "country": "SE",
    "name": "Serranoskinke",
    "brand": "Espuña",
    "category": "other",
    "quantity": 250,
    "unit": "g",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Espuña, 250 g",
    "source": "store_offers",
    "source_product_id": "maximat-nordby:serranoskinke:espuña, 250 g",
    "source_url": "https://www.maximatnordby.se/ukens-tilbud",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": null,
    "is_variant_group": false,
    "sold_by_weight": false
  },
  {
    "id": "6af154576e8a94c2739bbe1c",
    "country": "SE",
    "name": "Serranoskinke",
    "brand": "Espuña",
    "category": "other",
    "quantity": 250,
    "unit": "g",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Espuña, 250 g (maks 2 stk)",
    "source": "store_offers",
    "source_product_id": "maximat-nordby:serranoskinke:espuña, 250 g (maks 2 stk)",
    "source_url": "https://www.maximatnordby.se/ukens-tilbud",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": null,
    "is_variant_group": false,
    "sold_by_weight": false
  },
  {
    "id": "6addf2a3d060b75c12a5072b",
    "country": "SE",
    "name": "Tyrkisk yoghurt",
    "brand": "Salakis",
    "category": "dairy",
    "quantity": 1,
    "unit": "kg",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Salakis, Naturell 10%, 1 kg (maks 2 stk)",
    "source": "store_offers",
    "source_product_id": "nordby-supermarket:tyrkisk yoghurt:salakis, naturell 10%, 1 kg (maks 2 stk)",
    "source_url": "https://www.nordbysupermarket.se/ukens-tilbud",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": null,
    "is_variant_group": false,
    "sold_by_weight": false
  },
  {
    "id": "6ae819d936e32d785efb1fba",
    "country": "SE",
    "name": "Tyrkisk Yoghurt",
    "brand": "Salakis",
    "category": "dairy",
    "quantity": 1,
    "unit": "kg",
    "barcode": null,
    "pack_count": null,
    "variant_description": "Salakis, Naturell 10%, 1 kg (maks 2 stk)",
    "source": "store_offers",
    "source_product_id": "maximat-svinesund:tyrkisk yoghurt:salakis, naturell 10%, 1 kg (maks 2 stk)",
    "source_url": "https://www.maximatsvinesund.se/ukens-tilbud",
    "is_demo": false,
    "is_sample": false,
    "package_uncertain": null,
    "is_variant_group": false,
    "sold_by_weight": false
  }
];
const additional=(key)=>additionalSnapshots.filter(p=>extraCatalogIdentity(key,p)).map(product=>({product}));
test("reviewed Kikkoman bottles compare by litre, retain both packs and use approved references",()=>{
 const rows=additional("soyKikkoman");assert.equal(rows.length,4);
 const se=rows.filter(v=>v.product.country==="SE"),no=rows.filter(v=>v.product.country==="NO");
 const small=se.find(v=>v.product.quantity===150),large=se.find(v=>v.product.quantity===1);
 const prices=[obs(small,"soy-small",21),obs(large,"soy-large",99)];
 const [group]=catalogGroups(se,prices,rate,"SE","",now);
 assert.equal(group.unit,"l");assert.equal(group.winner.product.id,large.product.id);assert.equal(group.winner.unitPrice,99);
 assert.equal(group.items.length,2);
 assert.equal(catalogGroups(se,[...prices,obs(small,"wrong-unit",1,"other",{price_basis:"unit",unit_price_unit:"kg"})],rate,"SE","",now)[0].winner.obs.id,"soy-large");
 const n=no.find(v=>v.product.quantity===1);const related={products:[n.product],observations:[obs(n,"no-soy",129,"no-store",{store_country:"NO",currency:"NOK"})],matches:[{status:"approved",no_product_id:n.product.id,se_product_id:large.product.id}]};
 assert.equal(catalogGroups(se,prices,rate,"SE","",now,related)[0].reference.unitPrice,129);
 const changed={product:{...small.product,variant_description:"Saltredusert"}};assert.ok(catalogGroups([changed,large],prices,rate,"SE","",now).every(g=>g.kind==="item"));
});
test("serrano groups different reviewed brands, keeps every store record and excludes limited offers",()=>{
 const rows=additional("serrano");assert.equal(rows.length,5);
 const limited=rows.find(v=>/maks/i.test(v.product.variant_description));
 const normal=rows.find(v=>!(/maks/i.test(v.product.variant_description)));
 const [g]=catalogGroups(rows,[obs(normal,"normal",40),obs(limited,"limited",1)],rate,"SE","",now);
 assert.equal(g.items.length,5);assert.equal(g.winner.product.id,normal.product.id);
 const yogurt=additional("turkishYoghurt");assert.equal(yogurt.length,2);
 assert.equal(catalogGroups(yogurt,yogurt.map((v,i)=>obs(v,"y"+i,1)),rate,"SE","",now)[0].winner,null);
});


test("plain chicken strips stay separate from whole or seasoned chicken, with all exact items preserved",()=>{
 const products=[
  {
    "id": "6b1301d50990aadd7e566442",
    "country": "NO",
    "name": "Kyllingfilet naturell strimlet",
    "brand": "Ytterøy",
    "quantity": 450,
    "unit": "g",
    "barcode": null,
    "variant_description": null,
    "pack_count": 1,
    "source": "oda",
    "source_product_id": null,
    "source_url": "https://oda.com/no/products/64316-ytteroy-kyllingfilet-naturell-strimlet-saktevoksen/"
  },
  {
    "id": "6ae3416c92f7b4d0f7cffa55",
    "country": "NO",
    "name": "Kyllingfilet",
    "brand": "Kyllinggården",
    "quantity": 600,
    "unit": "g",
    "barcode": "7035620069598",
    "variant_description": "Kjøp Kyllingfilet. Strimlet 600g Kyllinggården hos MENY - 119,00 kr | MENY",
    "pack_count": 1,
    "source": "meny",
    "source_product_id": "7035620069598",
    "source_url": "https://meny.no/varer/kylling-og-fjaerkre/kylling/kyllingfilet/kyllingfilet-7035620069598"
  },
  {
    "id": "6add04183bc06e0c9aca4f1b",
    "country": "SE",
    "name": "Kycklingfilé minutstrimlor",
    "brand": "Kronfågel",
    "quantity": 550,
    "unit": "g",
    "barcode": "7300328592007",
    "variant_description": null,
    "pack_count": null,
    "source": "primat",
    "source_product_id": "7300328592007",
    "source_url": null
  },
  {
    "id": "6add04183bc06e0c9aca4f1a",
    "country": "SE",
    "name": "Kycklingfilé Strimlad",
    "brand": "GARANT",
    "quantity": 300,
    "unit": "g",
    "barcode": "7340083452093",
    "variant_description": null,
    "pack_count": null,
    "source": "primat",
    "source_product_id": "101258401_ST",
    "source_url": null
  },
  {
    "id": "6add04183bc06e0c9aca4f24",
    "country": "SE",
    "name": "Kyckling Filé Fryst",
    "brand": "Eldorado",
    "quantity": 900,
    "unit": "g",
    "barcode": "7340083410956",
    "variant_description": null,
    "pack_count": null,
    "source": "primat",
    "source_product_id": "101266950_ST",
    "source_url": null
  },
  {
    "id": "6add04183bc06e0c9aca4f1d",
    "country": "SE",
    "name": "Kycklingfilé 2-delad Frysta",
    "brand": "Eldorado",
    "quantity": 800,
    "unit": "g",
    "barcode": "7340083488467",
    "variant_description": null,
    "pack_count": null,
    "source": "primat",
    "source_product_id": "101337918_ST",
    "source_url": null
  }
];
 const strips=products.filter(p=>extraCatalogIdentity("plainChickenStrips",p));
 const fillets=products.filter(p=>extraCatalogIdentity("chicken",p));
 assert.equal(strips.length,4);assert.equal(fillets.length,2);
 for(const country of ["NO","SE"]){
  const views=strips.filter(p=>p.country===country).map(product=>({product}));
  const prices=views.map((v,i)=>obs(v,"strip-"+i,50,"store-a",{store_country:country,currency:country==="NO"?"NOK":"SEK"}));
  const groups=catalogGroups(views,prices,rate,country,"",now);
  assert.equal(groups.length,1);assert.equal(groups[0].key,"plainChickenStrips");assert.equal(groups[0].items.length,2);
  assert.ok(groups[0].winner);assert.equal(catalogGroups(views,[],rate,country,"",now)[0].winner,null);
  assert.equal(extraCatalogIdentity("plainChickenStrips",{...views[0].product,variant_description:"Paneng Red Curry"}),null);
 }
 const views=fillets.map(product=>({product}));
 const group=catalogGroups(views,views.map((v,i)=>obs(v,"fillet-"+i,50)),rate,"SE","",now)[0];
 assert.equal(group.key,"chicken");assert.equal(group.items.length,2);
});


test("coffee, cheese and juice groups preserve reviewed items and variant boundaries",()=>{
 const products=[
  {
    "id": "6ade5f5d0dd372777cb21ee2",
    "country": "NO",
    "name": "Mount Kenya",
    "brand": "Jacobs utvalgte",
    "quantity": 200,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336912",
    "variant_description": "Kjøp Mount Kenya. Filtermalt 200g Jacobs Utvalgte hos MENY - 109,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336912",
    "source_url": "https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/mount-kenya-7040913336912"
  },
  {
    "id": "6ade5f5d0dd372777cb21ee1",
    "country": "NO",
    "name": "Løfbergs Lila",
    "brand": "Löfbergs",
    "quantity": 450,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7310050001043",
    "variant_description": "Kjøp Løfbergs Lila. 450g Filtermalt hos MENY - 129,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7310050001043",
    "source_url": "https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/lofbergs-lila-7310050001043"
  },
  {
    "id": "6ade5f5d0dd372777cb21edb",
    "country": "NO",
    "name": "Blå Java",
    "brand": "Jacobs utvalgte",
    "quantity": 200,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336899",
    "variant_description": "Kjøp Blå Java. Filtermalt 200g Jacobs Utvalgte hos MENY - 119,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336899",
    "source_url": "https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/bla-java-7040913336899"
  },
  {
    "id": "6ade5f5d0dd372777cb21ed9",
    "country": "NO",
    "name": "Tropisk Aroma",
    "brand": "Jacobs utvalgte",
    "quantity": 200,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336882",
    "variant_description": "Kjøp Tropisk Aroma. Filtermalt 200g Jacobs Utvalgte hos MENY - 109,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336882",
    "source_url": "https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/tropisk-aroma-7040913336882"
  },
  {
    "id": "6ade5f5d0dd372777cb21ed8",
    "country": "NO",
    "name": "Guatemala",
    "brand": "Jacobs utvalgte",
    "quantity": 200,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336929",
    "variant_description": "Kjøp Guatemala. Filtermalt 200g Jacobs Utvalgte hos MENY - 119,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336929",
    "source_url": "https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/guatemala-7040913336929"
  },
  {
    "id": "6ade5f5d0dd372777cb21ed6",
    "country": "NO",
    "name": "Evergood Classic",
    "brand": "Evergood",
    "quantity": 500,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336752",
    "variant_description": "Kjøp Evergood Classic. Filtermalt 500g hos MENY - 129,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336752",
    "source_url": "https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/evergood-classic-7040913336752"
  },
  {
    "id": "6addd63f08825ef58d5e5ef1",
    "country": "NO",
    "name": "Evergood Classic",
    "brand": "Evergood",
    "quantity": 250,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336684",
    "variant_description": "Kjøp Evergood Classic. Filtermalt 250g hos MENY - 69,90 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336684",
    "source_url": "https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/evergood-classic-7040913336684"
  },
  {
    "id": "6addd63f08825ef58d5e5eee",
    "country": "NO",
    "name": "Evergood Dark",
    "brand": "Evergood",
    "quantity": 250,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336790",
    "variant_description": "Kjøp Evergood Dark. Roast Filtermalt 250g hos MENY - 74,90 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336790",
    "source_url": "https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/evergood-dark-7040913336790"
  },
  {
    "id": "6ade5f5d0dd372777cb21ee4",
    "country": "NO",
    "name": "Costa Rica Tres",
    "brand": "Jacobs utvalgte",
    "quantity": 500,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336974",
    "variant_description": "Kjøp Costa Rica Tres. Rios Hele Bønner 500g Jacobs hos MENY - 249,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336974",
    "source_url": "https://meny.no/varer/drikke/kaffe/hele-kaffebonner/costa-rica-tres-7040913336974"
  },
  {
    "id": "6ade5f5d0dd372777cb21ee3",
    "country": "NO",
    "name": "Blå Java",
    "brand": "Jacobs utvalgte",
    "quantity": 500,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336950",
    "variant_description": "Kjøp Blå Java. Hele Bønner 500g Jacobs Utvalgte hos MENY - 269,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336950",
    "source_url": "https://meny.no/varer/drikke/kaffe/hele-kaffebonner/bla-java-7040913336950"
  },
  {
    "id": "6ade5f5d0dd372777cb21ee0",
    "country": "NO",
    "name": "Espresso Italian",
    "brand": "Jacobs utvalgte",
    "quantity": 500,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913337001",
    "variant_description": "Kjøp Espresso Italian. Hele Bønner 500g Jacobs Utvalgte hos MENY - 269,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913337001",
    "source_url": "https://meny.no/varer/drikke/kaffe/hele-kaffebonner/espresso-italian-7040913337001"
  },
  {
    "id": "6ade5f5d0dd372777cb21eda",
    "country": "NO",
    "name": "Tropisk Aroma",
    "brand": "Jacobs utvalgte",
    "quantity": 500,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336943",
    "variant_description": "Kjøp Tropisk Aroma. Hele Bønner 500g Jacobs Utvalgte hos MENY - 269,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336943",
    "source_url": "https://meny.no/varer/drikke/kaffe/hele-kaffebonner/tropisk-aroma-7040913336943"
  },
  {
    "id": "6addf29866984aaed7dbaa10",
    "country": "NO",
    "name": "Evergood Classic",
    "brand": "Evergood",
    "quantity": 500,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336776",
    "variant_description": "Kjøp Evergood Classic. Hele Bønner 500g hos MENY - 129,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336776",
    "source_url": "https://meny.no/varer/drikke/kaffe/hele-kaffebonner/evergood-classic-7040913336776"
  },
  {
    "id": "6addd63f08825ef58d5e5ef6",
    "country": "NO",
    "name": "Evergood Dark",
    "brand": "Evergood",
    "quantity": 500,
    "unit": "g",
    "pack_count": 1,
    "barcode": "7040913336813",
    "variant_description": "Kjøp Evergood Dark. Roast Hele Bønner 500g hos MENY - 135,00 kr | MENY",
    "source": "meny",
    "source_product_id": "7040913336813",
    "source_url": "https://meny.no/varer/drikke/kaffe/hele-kaffebonner/evergood-dark-7040913336813"
  },
  {
    "id": "6adcd49ad03ba28fbf3783e2",
    "country": "SE",
    "name": "Kaffebönor Espresso Rossa",
    "brand": "Lavazza",
    "quantity": 500,
    "unit": "g",
    "pack_count": null,
    "barcode": "8000070036321",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "8000070036321",
    "source_url": null
  },
  {
    "id": "6adcd49ad03ba28fbf3783e1",
    "country": "SE",
    "name": "Kaffebönor Hazienda",
    "brand": "ZOÉGAS",
    "quantity": 450,
    "unit": "g",
    "pack_count": null,
    "barcode": "7310731101840",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "7310731101840",
    "source_url": null
  },
  {
    "id": "6b1336d79a17fe2d07b8a4ab",
    "country": "NO",
    "name": "Revet ost 4 oster",
    "brand": "TINE",
    "quantity": 250,
    "unit": "g",
    "pack_count": 1,
    "barcode": null,
    "variant_description": null,
    "source": "oda",
    "source_product_id": null,
    "source_url": "https://oda.com/no/products/8240-tine-revet-ost-4-oster/"
  },
  {
    "id": "6b1336d5aa64961364885662",
    "country": "NO",
    "name": "Revet ost Original",
    "brand": "TINE",
    "quantity": 300,
    "unit": "g",
    "pack_count": 1,
    "barcode": null,
    "variant_description": null,
    "source": "oda",
    "source_product_id": null,
    "source_url": "https://oda.com/no/products/161-tine-revet-ost-original/"
  },
  {
    "id": "6b1336d5a8aedcc6e4acfa00",
    "country": "NO",
    "name": "Ekte revet ost Økonomipakke",
    "brand": "TINE",
    "quantity": 370,
    "unit": "g",
    "pack_count": 1,
    "barcode": null,
    "variant_description": null,
    "source": "oda",
    "source_product_id": null,
    "source_url": "https://oda.com/no/products/63940-tine-ekte-revet-ost-okonomipakke/"
  },
  {
    "id": "6ade6eaee2397440f3bca7b0",
    "country": "SE",
    "name": "Salladsost",
    "brand": "Coop",
    "quantity": 200,
    "unit": "g",
    "pack_count": null,
    "barcode": "7340191149182",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "7340191149182",
    "source_url": null
  },
  {
    "id": "6ade6eaee2397440f3bca7af",
    "country": "SE",
    "name": "Salladsost",
    "brand": "Xtra",
    "quantity": 250,
    "unit": "g",
    "pack_count": null,
    "barcode": "7340191179417",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "7340191179417",
    "source_url": null
  },
  {
    "id": "6add044aa1bbb99de4fbcefe",
    "country": "SE",
    "name": "Apelsinjuice",
    "brand": "Bravo",
    "quantity": 2000,
    "unit": "ml",
    "pack_count": null,
    "barcode": "7310867561006",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "1364740",
    "source_url": null
  },
  {
    "id": "6add044aa1bbb99de4fbcefc",
    "country": "SE",
    "name": "Apelsinjuice",
    "brand": "Bravo",
    "quantity": 250,
    "unit": "ml",
    "pack_count": null,
    "barcode": "7310867000369",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "2168267",
    "source_url": null
  },
  {
    "id": "6add044aa1bbb99de4fbcefa",
    "country": "SE",
    "name": "Apelsinjuice",
    "brand": "Bravo",
    "quantity": 1000,
    "unit": "ml",
    "pack_count": null,
    "barcode": "7310867561402",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "1437715",
    "source_url": null
  },
  {
    "id": "6add044aa1bbb99de4fbcef9",
    "country": "SE",
    "name": "Äppeljuice",
    "brand": "Garant",
    "quantity": 1000,
    "unit": "ml",
    "pack_count": null,
    "barcode": "7311043007219",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "101543966_ST",
    "source_url": null
  },
  {
    "id": "6add044aa1bbb99de4fbcef8",
    "country": "SE",
    "name": "Äppeljuice",
    "brand": "Garant",
    "quantity": 1750,
    "unit": "ml",
    "pack_count": null,
    "barcode": "7340083456701",
    "variant_description": null,
    "source": "primat",
    "source_product_id": "101263332_ST",
    "source_url": null
  },
  {
    "id": "6b03c95694320956e95e9fdc",
    "country": "SE",
    "name": "Kolibrie",
    "brand": "Wernersson Ost",
    "quantity": 500,
    "unit": "g",
    "pack_count": null,
    "barcode": null,
    "variant_description": "Wernersson Ost, 500 g",
    "source": "store_offers",
    "source_product_id": "maximat-svinesund:kolibrie:wernersson ost, 500 g",
    "source_url": "https://www.maximatsvinesund.se/ukens-tilbud"
  }
];
 for(const [key,country,count] of [["coffee","NO",8],["coffeeBeans","NO",6],["coffeeBeans","SE",2],["gratedTine","NO",3],["saladCheese","SE",2],["bravoOrange","SE",3],["garantApple","SE",2]]){
  const views=products.filter(p=>p.country===country&&extraCatalogIdentity(key,p)).map(product=>({product}));
  assert.equal(views.length,count,key);
  const prices=views.map((v,i)=>obs(v,"source-"+i,50,"store-a",{store_country:country,currency:country==="NO"?"NOK":"SEK"}));
  const groups=catalogGroups(views,prices,rate,country,"",now);
  assert.equal(groups.length,1,key);assert.equal(groups[0].key,key);assert.equal(groups[0].items.length,count);assert.ok(groups[0].winner);
  assert.equal(catalogGroups(views,[],rate,country,"",now)[0].winner,null);
  assert.equal(extraCatalogIdentity(key,{...views[0].product,variant_description:"Annen variant"}),null);
 }
 const kolibrie=products.find(p=>p.name==="Kolibrie");assert.ok(extraCatalogIdentity("kolibrie",kolibrie));assert.equal(extraCatalogIdentity("brie",kolibrie),null);
 const coffee=products.filter(p=>p.country==="NO"&&["coffee","coffeeBeans"].some(k=>extraCatalogIdentity(k,p))).map(product=>({product}));
 assert.equal(catalogGroups(coffee,[],rate,"NO","",now).length,2);
});


// Reviewed catalogue export from 15 December: only the explicitly checked
// product identities can be folded together; the original rows remain available.
const expandedSpecs=[
  {key:"bravoOrange",unit:"l",rows:[
    ["6addd63f08825ef58d5e5ef3","NO","Appelsinjuice","Tine",1,"l","7038010058721",1,"","meny","7038010058721","https://meny.no/varer/drikke/juice/appelsinjuice-7038010058721"],
    ["6addd63f08825ef58d5e5eeb","NO","Appelsinjuice","Cevita",1,"l","7040518510533",1,"","meny","7040518510533","https://meny.no/varer/drikke/juice/appelsinjuice-7040518510533"],
    ["6addd63f08825ef58d5e5ee9","NO","Appelsinjuice","Cevita",1,"l","7040518510441",1,"","meny","7040518510441","https://meny.no/varer/drikke/juice/appelsinjuice-7040518510441"],
    ["6addd63f08825ef58d5e5ee7","NO","Appelsinjuice","Tine",1.75,"l","7038010043642",1,"","meny","7038010043642","https://meny.no/varer/drikke/juice/appelsinjuice-7038010043642"],
    ["6addd63f08825ef58d5e5ee6","NO","Appelsinjuice","Cevita",0.33,"l","7040518510434",1,"","meny","7040518510434","https://meny.no/varer/drikke/juice/appelsinjuice-7040518510434"],
    ["6addd4150af6d1b60f868ff7","NO","Appelsinjuice","Tine",1,"l","7038010007231",1,"","meny","7038010007231","https://meny.no/varer/drikke/juice/appelsinjuice-7038010007231"],
    ["6addd4150af6d1b60f868ff6","NO","Appelsinjuice","Tine",1,"l","7038010043635",1,"","meny","7038010043635","https://meny.no/varer/drikke/juice/appelsinjuice-7038010043635"],
    ["6addd4150af6d1b60f868ff3","NO","Appelsinjuice","Cevita",1,"l","7040518510427",1,"","meny","7040518510427","https://meny.no/varer/drikke/juice/appelsinjuice-7040518510427"],
    ["6add044aa1bbb99de4fbceff","SE","Apelsinjuice med Fruktkött","Garant",1000,"ml","7311043019014","","","primat","101730188_ST",""],
    ["6add044aa1bbb99de4fbcefd","SE","Apelsinjuice","Innocent",330,"ml","5038862017022","","","primat","2974801",""],
    ["6add044aa1bbb99de4fbcefb","SE","Apelsinjuice","Fontana",1000,"ml","5290074002221","","","primat","2080451",""],
    ["6add044aa1bbb99de4fbcef5","SE","Apelsinjuice Nypressad","Brämhults",850,"ml","7313619002697","","","primat","101888749_ST",""],
    ["6add044aa1bbb99de4fbcef3","SE","Apelsinjuice Nypressad","Brämhults",850,"ml","7313619001539","","","primat","101324030_ST",""],
    ["6add044aa1bbb99de4fbceef","SE","Apelsinjuice","Coop",1000,"ml","7340191176225","","","primat","7340191176225",""],
    ["6add044aa1bbb99de4fbceed","SE","Apelsinjuice","Coop",1000,"ml","7340191150843","","","primat","7340191150843",""]
  ]},
  {key:"lightMilk",unit:"l",rows:[
    ["6adcd456424bde2709f0f6c1","SE","Lättmjölk","Coop",1000,"ml","7300156596833","","","primat","7300156596833",""],
    ["6adcd4563092d106ddfea543","SE","Lättmjölk","Coop",1000,"ml","7300156578105","","","primat","7300156578105",""],
    ["6adcd4558c792b15c87034fc","SE","Lättmjölk","Coop",1000,"ml","7300156486301","","","primat","7300156486301",""]
  ]},
  {key:"middleMilk",unit:"l",rows:[
    ["6adcd44fe9d8c5a2c78bb36f","SE","Mellanmjölk","Coop",1000,"ml","7300156486318","","","primat","7300156486318",""],
    ["6adcd44eb034baca89d9f5c7","SE","Mellanmjölk","Coop",1000,"ml","7300156578129","","","primat","7300156578129",""],
    ["6adcd44daafd1f71e9b99623","SE","Mellanmjölk","COOP",1500,"ml","7300156578167","","","primat","7300156578167",""]
  ]},
  {key:"standardMilk",unit:"l",rows:[
    ["6adcd4515ffcbd4fadd3e230","SE","Standardmjölk","COOP",1500,"ml","7300156578211","","","primat","7300156578211",""],
    ["6adcd450600b58acff05e74c","SE","Standardmjölk","Coop",1000,"ml","7300156486325","","","primat","7300156486325",""],
    ["6adcd44f523a8aa6488dd7c0","SE","Standardmjölk","Coop",1000,"ml","7300156578143","","","primat","7300156578143",""]
  ]},
  {key:"coffeeFilter102",unit:"stk",rows:[
    ["6adcd49ad03ba28fbf3783da","SE","Kaffefilter 102","MELITTA",80,"st","4006508114863","","","primat","100220075_ST",""],
    ["6adcd45fb35b8ecfac06e0e5","SE","Kaffefilter 102","ELDORADO",200,"st","7311043006854","","","primat","101549929_ST",""],
    ["6adcd45ed7f30da5d9e517d3","SE","Kaffefilter 102","MELITTA",80,"st","4006508122400","","","primat","101381954_ST",""]
  ]},
  {key:"coffeeFilter1x4",unit:"stk",rows:[
    ["6adcd49ad03ba28fbf3783d9","SE","Kaffefilter 1X4","ELDORADO",200,"st","7311043006861","","","primat","101549925_ST",""],
    ["6adcd49ad03ba28fbf3783d8","SE","Kaffefilter 1X4","MELITTA",80,"st","4006508208821","","","primat","101218009_ST",""],
    ["6adcd49ad03ba28fbf3783d5","SE","Kaffefilter 1X4","MELITTA",80,"st","4006508122394","","","primat","100220093_ST",""],
    ["6adcd45fa929146f5c8c4926","SE","Kaffefilter 1X4","MELITTA",80,"st","4006508200450","","","primat","100220413_ST",""]
  ]},
  {key:"tineLatteProtein",unit:"l",rows:[
    ["6ade5f5d0dd372777cb21ee5","NO","Iskaffe Latte","Tine",1,"l","7038010073182",1,"Kjøp Iskaffe Latte. Protein uten 1l Tine hos MENY - 55,90 kr | MENY","meny","7038010073182","https://meny.no/varer/drikke/iskaffe/iskaffe-latte-7038010073182"],
    ["6addd63f08825ef58d5e5eda","NO","Iskaffe Latte","Tine",330,"ml","7038010072291",1,"Kjøp Iskaffe Latte. Protein uten 330ml Tine hos MENY - 22,90 kr | MENY","meny","7038010072291","https://meny.no/varer/drikke/iskaffe/iskaffe-latte-7038010072291"]
  ]},
  {key:"tineCappuccino",unit:"l",rows:[
    ["6ade5f5d0dd372777cb21edc","NO","Iskaffe Cappuccino","Tine",1,"l","7038010042454",1,"Kjøp Iskaffe Cappuccino. 1l Tine hos MENY - 48,90 kr | MENY","meny","7038010042454","https://meny.no/varer/drikke/iskaffe/iskaffe-cappuccino-7038010042454"],
    ["6addd4150af6d1b60f868ffd","NO","Iskaffe Cappuccino","Tine",330,"ml","7038010003813",1,"Kjøp Iskaffe Cappuccino. 330ml Tine hos MENY - 22,90 kr | MENY","meny","7038010003813","https://meny.no/varer/drikke/iskaffe/iskaffe-cappuccino-7038010003813"]
  ]},
  {key:"tineMochaUten",unit:"l",rows:[
    ["6ade5f5d0dd372777cb21ede","NO","Iskaffe Mocha","Tine",1,"l","7038010066115",1,"Kjøp Iskaffe Mocha. uten 1l Tine hos MENY - 48,90 kr | MENY","meny","7038010066115","https://meny.no/varer/drikke/iskaffe/iskaffe-mocha-7038010066115"],
    ["6addd4150af6d1b60f869005","NO","Iskaffe Mocha","Tine",330,"ml","7038010062988",1,"Kjøp Iskaffe Mocha. uten 330ml Tine hos MENY - 22,90 kr | MENY","meny","7038010062988","https://meny.no/varer/drikke/iskaffe/iskaffe-mocha-7038010062988"]
  ]},
  {key:"freiaMilkChocolate",unit:"kg",rows:[
    ["6b1336e6e642f7d4b4ca38fb","NO","Melkesjokolade","Freia",100,"g","",1,"","oda","","https://oda.com/no/products/66162-freia-melkesjokolade/"],
    ["6b1336e5649359ef88f5b3d3","NO","Melkesjokolade","Freia",200,"g","",1,"","oda","","https://oda.com/no/products/269-freia-melkesjokolade/"]
  ]},
  {key:"tulipBaconPack",unit:"kg",rows:[
    ["6ae819d3cb35504ae6bd1968","SE","Bacon","Tulip",625,"g","","","Tulip, 5 x 125 g","store_offers","nordby-supermarket:bacon:tulip, 5 x 125 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6adedebcee969ed94ad33063","SE","Bacon","Tulip",625,"g","","","Tulip, 5x125 g","store_offers","maximat-svinesund:bacon:tulip, 5x125 g","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]}
];
const snapshotProduct = r => Object.fromEntries(["id","country","name","brand","quantity","unit","barcode","pack_count","variant_description","source","source_product_id","source_url"].map((key,i)=>[key,r[i]]));
const expandedViews=expandedSpecs.flatMap(spec=>spec.rows.map(r=>({key:spec.key,unit:spec.unit,product:snapshotProduct(r)})));
test("41 additional existing items retain all IDs in reviewed catalogue groups",()=>{
 assert.equal(expandedViews.length,41);
 assert.equal(new Set(expandedViews.map(v=>v.product.id)).size,41);
 for(const spec of expandedSpecs){
  for(const item of expandedViews.filter(v=>v.key===spec.key)){
   assert.ok(extraCatalogIdentity(spec.key,item.product),item.product.id);
   assert.equal(extraCatalogIdentity(spec.key,{...item.product,id:"unknown"}),null);
   assert.equal(extraCatalogIdentity(spec.key,{...item.product,package_uncertain:true}),null);
   assert.equal(extraCatalogIdentity(spec.key,{...item.product,variant_description:"Annen variant"}),null);
   assert.equal(extraCatalogIdentity(spec.key,{...item.product,quantity:item.product.quantity+1}),null);
   assert.equal(expandedSpecs.filter(g=>extraCatalogIdentity(g.key,item.product)).length,1,"no overlap between reviewed groups");
  }
  for(const country of ["SE","NO"]){
   const views=expandedViews.filter(v=>v.key===spec.key&&v.product.country===country);
   if(!views.length)continue;
   assert.ok(views.length>=2);
   const currency=country==="SE"?"SEK":"NOK";
   const prices=views.map((v,i)=>obs(v,`additional-${i}`,i===0?1:1000,"shop",{currency,store_country:country}));
   const result=catalogGroups(views,prices,rate,country,"",now);
   assert.equal(result.length,1,spec.key);
   assert.equal(result[0].key,spec.key);
   assert.equal(result[0].unit,spec.unit);
   assert.deepEqual(result[0].items.map(v=>v.product.id),views.map(v=>v.product.id));
   assert.equal(result[0].winner.product.id,views[0].product.id);
   assert.equal(catalogGroups(views,[],rate,country,"",now)[0].winner,null);
   const conditional=prices.map(o=>({...o,membership_required:true}));
   assert.equal(catalogGroups(views,conditional,rate,country,"",now)[0].winner,null);
  }
 }
 for(const [country,keys] of [["SE",["lightMilk","middleMilk","standardMilk"]],["SE",["coffeeFilter102","coffeeFilter1x4"]],["NO",["tineLatteProtein","tineCappuccino","tineMochaUten"]]]){
  const views=expandedViews.filter(v=>v.product.country===country&&keys.includes(v.key));
  assert.deepEqual(catalogGroups(views,[],rate,country,"",now).map(g=>g.key),keys);
 }
});
test("existing Bravo packs and newly reviewed orange juices share one group, not apple juice",()=>{
 const bravo={id:"6add044aa1bbb99de4fbcefe",country:"SE",name:"Apelsinjuice",brand:"Bravo",quantity:2000,unit:"ml",barcode:"7310867561006",source:"primat",source_product_id:"1364740"};
 const apple={id:"6add044aa1bbb99de4fbcef9",country:"SE",name:"Äppeljuice",brand:"Garant",quantity:1000,unit:"ml",barcode:"7311043007219",source:"primat",source_product_id:"101543966_ST"};
 const views=[{product:bravo},...expandedViews.filter(v=>v.key==="bravoOrange"&&v.product.country==="SE"),{product:apple}];
 const groups=catalogGroups(views,[],rate,"SE","",now);
 assert.equal(groups.length,2);
 assert.equal(groups[0].title,"Appelsinjuice");
 assert.equal(groups[0].items.length,8);
 assert.equal(groups[1].items[0].product.id,apple.id);
});
