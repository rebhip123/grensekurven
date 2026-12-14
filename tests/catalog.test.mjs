import test from "node:test";
import assert from "node:assert/strict";
import { readCatalog } from "../base44/shared/catalog.js";
import { memoryClient } from "./helpers.mjs";
const now = new Date("2026-10-25T12:00:00Z");
const products = [
  { id: "milk", name: "Mjölk", brand: "Test", country: "SE" },
  { id: "cola", name: "Test Cola", country: "SE" },
  { id: "no", name: "Melk", country: "NO" },
  { id: "old", name: "Utgått ost", country: "SE" },
];
const observation = {
  store_country: "SE",
  is_current: true,
  price: 20,
  confirmed_at: now.toISOString(),
  store_id: "shop",
  store_name: "Testbutikk",
};
const initial = {
  Products: products,
  PriceObservations: products.map((p) => ({
    ...observation,
    id: `obs-${p.id}`,
    product_id: p.id,
    store_country: p.country,
    ...(p.id === "old" ? { valid_until: "2026-10-24" } : {}),
  })),
  ProductMatches: [
    { no_product_id: "no", se_product_id: "milk", status: "pending" },
  ],
  ExchangeRates: [{ currency: "SEK", rate: 94, rate_date: "2026-10-23" }],
};
test("browsing returns Swedish products even with no approved comparisons and paginates SDK reads", async () => {
  const result = await readCatalog(memoryClient(initial, 1), {}, now);
  assert.deepEqual(result.items.map((p) => p.id).sort(), ["cola", "milk", "old"]);
  assert.equal(result.priced_total, 2);
  assert.equal(result.observations.some(o=>o.product_id==="old"),false);
  assert.equal(result.matches.length, 0);
  assert.equal(result.rate.rate, 94);
});
test("Norwegian search synonyms, categories and country filters apply independently", async () => {
  const db = memoryClient(initial);
  assert.deepEqual(
    (await readCatalog(db, { q: "melk" }, now)).items.map((p) => p.id),
    ["milk"],
  );
  assert.deepEqual(
    (await readCatalog(db, { category: "drinks" }, now)).items.map((p) => p.id),
    ["cola"],
  );
  assert.deepEqual(
    (await readCatalog(db, { country: "NO" }, now)).items.map((p) => p.id),
    ["no"],
  );
  assert.equal((await readCatalog(db, { q: ".*" }, now)).items.length, 0);
});
test("only approved counterparts and their current observations are returned", async () => {
  const db = memoryClient({
    ...initial,
    ProductMatches: [
      { no_product_id: "no", se_product_id: "milk", status: "approved" },
    ],
  });
  const result = await readCatalog(db, { q: "melk" }, now);
  assert.equal(result.related_products[0].id, "no");
  assert.equal(result.related_observations[0].product_id, "no");
});
test("pagination does not present a partial catalogue as the complete selection", async () => {
  const result = await readCatalog(memoryClient(initial), { limit: 1 }, now);
  assert.equal(result.total, 3);
  assert.equal(result.has_more, true);
  assert.equal(result.items.length, 1);
});

test("baby category and explicit searches find products without current prices; old prices never returned",async()=>{
 const baby={id:"pampers",name:"Pampers Premium Protection str. 1",country:"NO",barcode:"8700216664899",quantity:44,unit:"stk"};
 const libero={id:"libero",name:"Libero Touch str. 5",country:"NO"};
 const db=memoryClient({...initial,Products:[...products,baby,libero,{...baby,id:"demo",is_demo:true},{...baby,id:"sample",is_sample:true}],PriceObservations:[...initial.PriceObservations,{...observation,id:"expired-pampers",product_id:baby.id,store_country:"NO",confirmed_at:"2026-09-01T12:00:00Z"}]});
 for(const q of ["Pampers","8700216664899"]){
  const r=await readCatalog(db,{country:"NO",q},now);
  assert.deepEqual(r.items.map(p=>p.id),["pampers"]);
  assert.equal(r.observations.length,0);
 }
 const r=await readCatalog(db,{country:"NO",category:"baby"},now);
 assert.equal(r.catalogue_revision,"catalogue-v3");
 assert.deepEqual(r.items.map(p=>p.id).sort(),["libero","pampers"]);
 assert.equal(r.observations.length,0);
 assert.equal((await readCatalog(db,{country:"NO",category:"baby",store_id:"shop"},now)).items.length,0);
 assert.deepEqual((await readCatalog(db,{country:"NO"},now)).items.map(p=>p.id).sort(),["libero","no","pampers"]);
 assert.deepEqual((await readCatalog(db,{country:"NO",store_id:"shop"},now)).items.map(p=>p.id),["no"]);
});

test("all categories retain unpriced products after priced rows; store filter excludes them",async()=>{
 const db=memoryClient(initial);
 const all=await readCatalog(db,{},now);
 assert.equal(all.items.at(-1).id,"old");
 const dairy=await readCatalog(db,{category:"dairy"},now);
 assert.deepEqual(dairy.items.map(p=>p.id),["milk","old"]);
 assert.equal(dairy.priced_total,1);
 assert.equal(dairy.observations.some(o=>o.product_id==="old"),false);
 const shop=await readCatalog(db,{category:"dairy",store_id:"shop"},now);
 assert.deepEqual(shop.items.map(p=>p.id),["milk"]);
});

test("Norwegian grocery terms find precise Swedish names without widening to unrelated products", async () => {
 const rows = [
  ["diced", "Tärnat bacon"], ["diced2", "Bacontärningar"], ["sliced", "Skivat bacon"],
  ["cream", "Vispgrädde 40%"], ["cooking", "Matlagningsgrädde 15%"], ["sour", "Crème fraîche"],
  ["meatballs", "Köttbullar"], ["mince", "Nötfärs"],
  ["flour", "Vetemjöl"], ["rye", "Rågmjöl"],
  ["mash", "Potatismos"], ["potatoes", "Potatis"],
  ["chicken", "Kycklingfilé"], ["diapers", "Blöjor"],
 ].map(([id,name])=>({id,name,country:"SE"}));
 const db=memoryClient({Products:rows, PriceObservations:[], ProductMatches:[], ExchangeRates:[]});
 for(const [q,expected] of [
  ["baconterninger",["diced","diced2"]],
  ["kremfløte",["cream"]],
  ["matfløte",["cooking"]],
  ["kjøttboller",["meatballs"]],
  ["hvetemel",["flour"]],
  ["potetmos",["mash"]],
  ["kjøttdeig",["mince"]],
  ["kyllingfilet",["chicken"]],
  ["bleier",["diapers"]],
  ["kremfløte 40",["cream"]],
  ["kremfløte 15",[]],
  ["baconterninger skivet",[]],
 ]){
  const result=await readCatalog(db,{q,country:"SE"},now);
  assert.deepEqual(result.items.map(p=>p.id).sort(),expected.sort(),q);
  assert.equal(result.matches.length,0);
  assert.equal(result.observations.length,0);
 }
 assert.equal((await readCatalog(db,{q:"kremfløte",country:"NO"},now)).total,0);
 assert.equal((await readCatalog(db,{q:"kremfløte",category:"meat"},now)).total,0);
});
