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
 assert.equal(EXTRA_CATALOG_GROUPS.length,17);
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
