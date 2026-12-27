// CI-only fixture. This replaces the SDK ONLY in the disposable runner checkout.
import { MINCE_IDS } from "../lib/minceGroup.js";
import { MEAT_IDS } from "../lib/meatGroups.js";
import { PANTRY_IDS } from "../lib/pantryGroups.js";
import { DRINK_IDS } from "../lib/drinkGroups.js";
import { COFFEE_CAMPAIGN_ID } from "../lib/coffeeCampaign.js";
import { SIMILAR_IDS } from "../lib/similarUseGroups.js";
import { COLA_OFFER_ID } from "../lib/colaLocalOffer.js";
const reviewedIds=new Set([...MINCE_IDS,...MEAT_IDS,...PANTRY_IDS,...DRINK_IDS,COFFEE_CAMPAIGN_ID,...SIMILAR_IDS,COLA_OFFER_ID]);

const user = { id: "mobile-fixture-user", role: "user", email: "fixture@example.invalid" };
const today = new Date().toLocaleDateString("en-CA", {timeZone:"Europe/Oslo"});
const rate = { id:"fx", currency:"SEK", rate:95.1, rate_date:today, source:"norges-bank" };
const mk = (id,country,name,quantity,unit,category,brand) => ({id,country,name,quantity,unit,category,brand,package_label:quantity+" "+unit,pack_count:1,source:country==="NO"?"meny":"mathem"});
const products = [
 mk("coffee-no","NO","Espresso Roast",10,"stk","Drikke","Starbucks"),
 mk("coffee-se10","SE","Espresso Roast",10,"stk","Drikke","Starbucks"),
 mk("coffee-se36","SE","Espresso Roast",36,"stk","Drikke","Starbucks"),
 mk("oats-no","NO","Havregryn",1000,"g","Tørrvarer","Testmerke"),
 mk("oats-se","SE","Havregryn",1000,"g","Tørrvarer","Testmerke"),
 mk("cheese-no","NO","Mozzarella",500,"g","Meieri & egg","Testmerke"),
 mk("cheese-se","SE","Mozzarella",500,"g","Meieri & egg","Testmerke"),
];
const amounts=[63.9,54.42,146.7,30,20,89.9,47.95];
const prices=products.map((p,i)=>({id:"price-"+p.id,product_id:p.id,store_id:"fixture-"+p.country,store_name:p.country==="SE"?"Mathem":"MENY",store_country:p.country,currency:p.country==="SE"?"SEK":"NOK",source:p.source,channel:"online",location_verified:false,price:amounts[i],price_basis:"package",price_type:"regular",is_current:true,confirmed_at:new Date().toISOString()}));
const matches=[["coffee-no","coffee-se10"],["coffee-no","coffee-se36"],["oats-no","oats-se"],["cheese-no","cheese-se"]].map(([no_product_id,se_product_id],i)=>({id:"match-"+i,no_product_id,se_product_id,status:"approved",match_method:"manual",confidence:0.95}));
const fuelRow=(id,country,fuel,price,extra={})=>({id,country,fuel,price,currency:country==="SE"?"SEK":"NOK",is_average:true,station_or_area:country==="SE"?"Sverige":"Norge",source:"Testkilde",price_date:new Date().toISOString(),...extra});
const fuelRows=[
 fuelRow("fixture-fuel-se","SE","bensin95",18),
 fuelRow("fixture-fuel-no","NO","bensin95",24),
 fuelRow("fixture-bensin-se","SE","bensin95",18,{is_average:false,station_or_area:"OKQ8 Nordby",source:"Brukerrapportert – godkjent for visning",price_date:new Date(Date.now()-2*3600000).toISOString()}),
 fuelRow("fixture-bensin-no","NO","bensin95",24,{is_average:false,station_or_area:"Circle K Halden",source:"Brukerrapportert – godkjent for visning",price_date:new Date(Date.now()-3*3600000).toISOString()}),
 fuelRow("fixture-bensin-old","SE","bensin95",16.5,{is_average:false,station_or_area:"Gammel bensin Strömstad",source:"Brukerrapportert – godkjent for visning",price_date:new Date(Date.now()-50*3600000).toISOString()}),
 fuelRow("fixture-diesel-se","SE","diesel",19,{is_average:false,station_or_area:"Teststasjon Strömstad",source:"Brukerrapportert – godkjent for visning",price_date:new Date(Date.now()-49*3600000).toISOString()}),
 fuelRow("fixture-diesel-no","NO","diesel",22),
];
const staticRows={Products:products,PriceObservations:prices,ProductMatches:matches,ExchangeRates:[rate],FuelPrices:fuelRows,ShoppingLists:[{id:"fixture-list",name:"Min handleliste",created_by_id:user.id}]};
const listKey="grensekurven-ci-fixture-items";
const guest=()=>sessionStorage.getItem("grensekurven-ci-guest")==="1";
const forbidden=()=>Object.assign(Error("Fixture guest has no private access"),{status:401});
const assertPrivateAccess=(name)=>{
 if(guest() && ["ShoppingLists","ShoppingListItems"].includes(name)){
  sessionStorage.setItem("grensekurven-ci-private-attempt","1");
  throw forbidden();
 }
};
const rowsFor=name=>{
 assertPrivateAccess(name);
 return name==="ShoppingListItems"?JSON.parse(localStorage.getItem(listKey)||"[]"):(staticRows[name]||[]);
};
const accepts=(row,query={})=>Object.entries(query).every(([key,value])=>key==="$or"?value.some(q=>accepts(row,q)):value&&typeof value==="object"&&"$in" in value?value.$in.includes(row[key]):row[key]===value);
const save=rows=>localStorage.setItem(listKey,JSON.stringify(rows));
const entities=new Proxy({}, {get(_,name){return {
 async filter(query,opts={}){
 if(name==="ExchangeRates" && sessionStorage.getItem("grensekurven-ci-detail-no-rate")==="1")throw Error("Simulated unavailable exchange rate");
 if(name==="FuelPrices" && sessionStorage.getItem("grensekurven-ci-fuel-fail")==="1"){
  sessionStorage.removeItem("grensekurven-ci-fuel-fail");throw Error("Simulated fuel read failure");
 }
 if(name==="ExchangeRates" && sessionStorage.getItem("grensekurven-ci-fuel-no-rate")==="1")return {items:[]};
 // Opt-in campaign fixtures: only the home offer query sees these rows.
 // Other smoke scenarios keep their exact existing catalogue and prices.
 if(name==="PriceObservations" && query?.store_country==="SE" && query?.price_type?.$in?.includes("offer") && sessionStorage.getItem("grensekurven-ci-offers")==="1"){
  if(sessionStorage.getItem("grensekurven-ci-offer-fail")==="1"){
   sessionStorage.removeItem("grensekurven-ci-offer-fail");
   throw Error("Simulated offer read failure");
  }
  const until=offset=>new Date(Date.now()+offset*86400000).toLocaleDateString("en-CA",{timeZone:"Europe/Stockholm"});
  const local=(id,product_id,store_id,store_name,extra={})=>({id,product_id,store_id,store_name,store_country:"SE",currency:"SEK",source:"store_offers",channel:"store",location_verified:true,price:39.95,price_basis:"package",price_type:"offer",min_packages:1,is_current:true,confirmed_at:new Date().toISOString(),valid_until:until(2),...extra});
  return {items:[
   local("fixture-offer-oats","oats-se","fixture-nordby","Nordby testbutikk"),
   local("fixture-offer-cheese","cheese-se","fixture-svinesund","Svinesund testbutikk",{price:99,price_basis:"bundle",price_type:"multiprice",min_packages:3}),
   local("fixture-offer-expired","coffee-se10","fixture-nordby","Nordby testbutikk",{valid_until:until(-2)}),
   ...(sessionStorage.getItem("grensekurven-ci-offer-density")==="1"?Array.from({length:7},(_,i)=>local("fixture-density-"+i,i%2===0?"coffee-se10":"oats-se",i<3?"fixture-nordby-maxi":"fixture-nordby",i<3?"MaxiMat Nordby testbutikk":"Nordby testbutikk",{price:20+i})):[])
  ].filter(row=>accepts(row,query)),has_more:false,next_cursor:null};
 }
 if(guest()&&name==="ExchangeRates"&&sessionStorage.getItem("grensekurven-ci-no-prices")==="1")throw Error("Simulated price connection failure");const rows=rowsFor(name).filter(row=>accepts(row,query));
 // The real loader demands every reviewed ID. These inert placeholders exist
 // only for exact reviewed-ID requests, never catalogue search or price data.
 if(name==="Products" && Array.isArray(query?.id?.$in)){
  const found=new Set(rows.map(row=>row.id));
  for(const id of new Set(query.id.$in))if(reviewedIds.has(id)&&!found.has(id))
   rows.push({id,name:"CI placeholder",country:"SE",is_sample:true});
 }
 const start=Number(opts.cursor||0),limit=opts.limit||100;return {items:structuredClone(rows.slice(start,start+limit)),has_more:start+limit<rows.length,next_cursor:start+limit<rows.length?String(start+limit):null}},
 async list(opts){return this.filter({},opts)},
 async get(id){const row=rowsFor(name).find(r=>r.id===id);if(!row)throw Error("Fixture product missing: "+id);return structuredClone(row)},
 async create(fields){if(name!=="ShoppingListItems")throw Error("Unexpected fixture write: "+name);const rows=rowsFor(name),row={...fields,id:crypto.randomUUID(),created_by_id:user.id};rows.push(row);save(rows);return row},
 async update(id,fields){if(name!=="ShoppingListItems")throw Error("Unexpected fixture write: "+name);const rows=rowsFor(name),row=rows.find(r=>r.id===id);if(!row)throw Error("Missing fixture item");Object.assign(row,fields);save(rows);return row},
 async delete(id){if(name!=="ShoppingListItems")throw Error("Unexpected fixture write: "+name);save(rowsFor(name).filter(r=>r.id!==id))}
}}});
export const base44={entities,app:{getPublicSettings:async()=>({id:"fixture",public_settings:{}})},auth:{
 me:async()=>{if(guest())throw forbidden();return user},
 isAuthenticated:async()=>!guest(),
 redirectToLogin:(path)=>{
  if(!guest())throw Error("Unexpected login redirect");
  location.href="/login?from_url="+encodeURIComponent(new URL(path,location.origin).href);
 }
},functions:{async invoke(name,params){if(name!=="searchProducts")throw Error("Unexpected fixture function: "+name);const query=(params.q||"").toLowerCase();
if(sessionStorage.getItem("grensekurven-ci-reviewed-search")==="1" && query==="nötfärs" && params.country==="SE"){
 const reviewed=[
  {...mk("6b027754a7fa3e51522231f8","SE","Nötfärs 12% Sverige",800,"g","Kött","Garant"),barcode:"7340083498893"},
  {...mk("6af93cb41ba29b59790f283e","SE","Nötfärs 12% Sverige",300,"g","Kött","Garant"),barcode:"7340045504143"}
 ];
 const reviewedPrices=reviewed.map((p,i)=>({id:"reviewed-price-"+i,product_id:p.id,store_id:"fixture-SE",store_name:"Mathem",store_country:"SE",currency:"SEK",source:"mathem",channel:"online",price:i===0?80:45,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:new Date().toISOString()}));
 return {data:{items:reviewed,total:2,priced_total:2,has_more:false,catalogue_revision:"catalogue-v3",rate,observations:reviewedPrices,matches:[],related_products:[],related_observations:[],stores:[]}};
}
if(sessionStorage.getItem("grensekurven-ci-reviewed-search")==="1" && query==="apelsinjuice" && params.country==="SE"){
 const items=[{"id":"6add044aa1bbb99de4fbcefd","country":"SE","name":"Apelsinjuice","brand":"Innocent","quantity":330,"unit":"ml","barcode":"5038862017022","pack_count":"","variant_description":"","source":"primat","source_product_id":"2974801","source_url":"","is_demo":false,"is_sample":false,"package_uncertain":false,"is_variant_group":false,"sold_by_weight":false,"category":"Drikke","package_label":"330 ml"},{"id":"6add044aa1bbb99de4fbcefb","country":"SE","name":"Apelsinjuice","brand":"Fontana","quantity":1000,"unit":"ml","barcode":"5290074002221","pack_count":"","variant_description":"","source":"primat","source_product_id":"2080451","source_url":"","is_demo":false,"is_sample":false,"package_uncertain":false,"is_variant_group":false,"sold_by_weight":false,"category":"Drikke","package_label":"1000 ml"},{"id":"6add044aa1bbb99de4fbcefe","country":"SE","name":"Apelsinjuice","brand":"Bravo","quantity":2000,"unit":"ml","barcode":"7310867561006","pack_count":null,"variant_description":null,"source":"primat","source_product_id":"1364740","source_url":null,"is_demo":false,"is_sample":false,"package_uncertain":false,"is_variant_group":false,"sold_by_weight":false,"category":"Drikke","package_label":"2000 ml"}];
 const observations=items.map((p,i)=>({id:"orange-fixture-"+p.id,product_id:p.id,store_id:"fixture-SE",store_name:"Testbutikk",store_country:"SE",currency:"SEK",source:"mathem",channel:"online",price:[12,22,50][i],price_basis:"package",price_type:"regular",is_current:true,confirmed_at:new Date().toISOString()}));
 return {data:{items,total:items.length,priced_total:items.length,has_more:false,catalogue_revision:"catalogue-v3",rate,observations,matches:[],related_products:[],related_observations:[],stores:[]}};
}
if(sessionStorage.getItem("grensekurven-ci-reviewed-search")==="1" && query==="soyasaus" && params.country==="SE"){
 const items=[{"id":"6b1d426a7856512b7757d9cd","country":"SE","name":"Soyasaus","brand":"Kikkoman","category":"Middagstilbehør","quantity":150,"unit":"ml","barcode":null,"pack_count":1,"variant_description":"Kikkoman Soja, naturligt bryggd, 150 ml. Vatten, sojabönor, vete, salt. 16,9 g salt per 100 g. Tillverkad i Nederländerna.","source":"mathem","source_product_id":"8765","source_url":"https://www.mathem.se/se/products/8765-kikkoman-soja/","is_demo":false,"is_sample":false,"package_uncertain":false,"is_variant_group":null,"sold_by_weight":null,"package_label":"150 ml"},{"id":"6b1d426ac4e22342fb1ad277","country":"SE","name":"Soyasaus","brand":"Kikkoman","category":"Middagstilbehør","quantity":1,"unit":"l","barcode":null,"pack_count":1,"variant_description":"Kikkoman Japansk Soja, naturligt bryggd, 1 l. Vatten, sojabönor, vete, salt. 16,9 g salt per 100 g. Tillverkad i Nederländerna.","source":"mathem","source_product_id":"3916","source_url":"https://www.mathem.se/se/products/3916-kikkoman-japansk-soja/","is_demo":false,"is_sample":false,"package_uncertain":false,"is_variant_group":null,"sold_by_weight":null,"package_label":"1 l"}];
 const observations=items.map(p=>({id:"soy-fixture-"+p.id,product_id:p.id,store_id:"fixture-SE",store_name:"Mathem",store_country:"SE",currency:"SEK",source:"mathem",channel:"online",price:p.quantity===1?99:21,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:new Date().toISOString()}));
 return {data:{items,total:items.length,priced_total:items.length,has_more:false,catalogue_revision:"catalogue-v3",rate,observations,matches:[],related_products:[],related_observations:[],stores:[]}};
}
if(sessionStorage.getItem("grensekurven-ci-reviewed-search")==="1" && ["kaffekapslar","potetgrateng"].includes(query) && params.country==="SE"){
 const all=query==="kaffekapslar"?[{"id":"6ae122a065e1c2602a6b1f8f","country":"NO","name":"Starbucks","brand":"Starbucks","quantity":10,"unit":"stk","barcode":"8445291366329","pack_count":10,"variant_description":"Kjøp Starbucks. Espresso Roast 10x55g hos MENY - 63,90 kr | MENY","source":"meny","source_product_id":"8445291366329","source_url":"https://meny.no/varer/drikke/kaffe/kaffekapsler/starbucks-8445291366329","category":"Drikke","package_label":"10 stk"},{"id":"6aeabd0d9b7104496fa15aeb","country":"SE","name":"Espresso Roast Kaffekapslar","brand":"Starbucks","quantity":36,"unit":"st","barcode":"8445291367647","pack_count":null,"variant_description":null,"source":"primat","source_product_id":"101841014_ST","source_url":null,"category":"Dryck > Kaffe > Kapslar","package_label":"36 st"},{"id":"6b1d08fc3106bdd0f8fa7a33","country":"SE","name":"Espresso Roast Kaffekapslar","brand":"Starbucks","quantity":10,"unit":"stk","barcode":null,"pack_count":10,"variant_description":"Espresso Roast Kaffekapslar 10 st, STARBUCKS","source":"mathem","source_product_id":"67709","source_url":"https://www.mathem.se/se/products/67709-starbucks-espresso-roast-kaffekapslar/","category":"Drikke","package_label":"10 stk"}]:[{"id":"6addf2a3d060b75c12a50724","country":"SE","name":"Potetgrateng","brand":"Längta","quantity":2,"unit":"kg","barcode":null,"pack_count":null,"variant_description":"Längta, 2 kg","source":"store_offers","source_product_id":"nordby-supermarket:potetgrateng:längta, 2 kg","source_url":"https://www.nordbysupermarket.se/ukens-tilbud","category":"pantry","package_label":"2 kg"},{"id":"6addf2a56417dd3d0c799482","country":"SE","name":"Potetgrateng","brand":"Längta","quantity":800,"unit":"g","barcode":null,"pack_count":null,"variant_description":"Längta, 800 g","source":"store_offers","source_product_id":"maximat-nordby:potetgrateng:längta, 800 g","source_url":"https://www.maximatnordby.se/ukens-tilbud","category":"pantry","package_label":"800 g"}];
 const items=all.filter(p=>p.country==="SE"),related=all.filter(p=>p.country==="NO");
 const rows=all.map(p=>({id:"extra-price-"+p.id,product_id:p.id,store_id:"fixture-"+p.country,store_name:p.country==="SE"?"Mathem":"MENY",store_country:p.country,currency:p.country==="SE"?"SEK":"NOK",source:p.country==="SE"?"mathem":"meny",channel:"online",price:p.country==="NO"?63.9:p.quantity===36?146.7:54.42,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:new Date(Date.now()-(query==="potetgrateng"?70*86400000:0)).toISOString()}));
 const fixtureMatches=related.length?[{id:"extra-match",no_product_id:related[0].id,se_product_id:items.find(p=>p.quantity===10).id,status:"approved"}]:[];
 return {data:{items,total:items.length,priced_total:query==="potetgrateng"?0:items.length,has_more:false,catalogue_revision:"catalogue-v3",rate,observations:rows.filter(o=>o.store_country==="SE"),matches:fixtureMatches,related_products:related,related_observations:rows.filter(o=>o.store_country==="NO"),stores:[]}};
}
const found=products.filter(p=>p.country===params.country&&(!params.category||p.category===params.category)&&[p.name,p.brand].join(" ").toLowerCase().includes(query));const items=found.slice(params.offset||0,(params.offset||0)+(params.limit||24));return {data:{items,total:found.length,priced_total:found.length,has_more:false,catalogue_revision:"catalogue-v3",rate,observations:prices.filter(o=>items.some(p=>p.id===o.product_id)),matches,related_products:products.filter(p=>!items.includes(p)),related_observations:prices.filter(o=>!items.some(p=>p.id===o.product_id)),stores:[]}}}}};
