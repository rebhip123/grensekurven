import test from "node:test";
import assert from "node:assert/strict";
import { syncMenyPrices, parsePackage, planMenyProductRefresh } from "../base44/shared/norwegian.ts";
import { memoryClient } from "./helpers.mjs";

test("daglig kjøring bruker balansert utvalg på tvers av grupper", async () => {
  const db = memoryClient();
  const originalFetch = globalThis.fetch;
  const urls = [
    "https://meny.no/varer/meieri/ost/jarlsberg-1000000000001",
    "https://meny.no/varer/meieri/ost/norvegia-1000000000002",
    "https://meny.no/varer/kjott/bacon/bacon-1000000000003",
    "https://meny.no/varer/kolonial/havregryn/havregryn-1000000000004",
    "https://meny.no/varer/barn/morsmelkerstatning/mme-1000000000005",
    "https://meny.no/varer/drikke/brus/coca-cola-1000000000006",
  ];
  globalThis.fetch = async (input) => {
    const endpoint = String(input);
    if (endpoint.includes("norges-bank"))
      return new Response(
        JSON.stringify({
          data: {
            dataSets: [{ series: { "0:0:0:0": { observations: { 0: ["94"] } } } }],
            structure: {
              dimensions: { observation: [{ values: [{ id: "2026-10-23" }] }] },
            },
          },
        }),
      );
    if (endpoint.includes("/sitemap/"))
      return new Response(
        `<urlset>${urls.map((u) => `<url><loc>${u}</loc></url>`).join("")}</urlset>`,
      );
    const gtin = endpoint.slice(-13);
    return new Response(
      `<title>Testvare 500 g</title><script type="application/ld+json">${JSON.stringify({
        "@type": "Product",
        name: "Testvare 500 g",
        gtin13: gtin,
        offers: { price: 20, priceCurrency: "NOK" },
      })}</script>`,
    );
  };
  try {
    // Den daglige jobben sender fortsatt de faste søkeordene.
    const run = await syncMenyPrices(db, {
      keywords: ["melk", "brød", "egg", "cola", "kaffe"],
      maxProducts: 5,
    });
    assert.equal(run.summary.products_created, 5);
    const groups = new Set(
      db.data.Products.map((p) => p.source_url.split("/varer/")[1].split("/")[0]),
    );
    assert.ok(groups.size >= 4, `forventet spredning over grupper: ${[...groups]}`);
    assert.equal(run.summary.rotation.run, 0);
    const second = await syncMenyPrices(db, {
      keywords: ["melk", "brød", "egg", "cola", "kaffe"],
      maxProducts: 5,
    });
    // Ny kjøring fortsetter rotasjonen uten å lage dubletter.
    assert.equal(second.summary.rotation.run, 1);
    const keys = db.data.Products.map((p) => p.dedup_key);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(db.data.Products.length <= urls.length);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("MENY import works without a paid key, preserves GTIN and archives changed prices without duplicates", async () => {
  const db = memoryClient();
  const originalFetch = globalThis.fetch;
  const url = "https://meny.no/varer/ost/testost-0000000000001";
  let price = 49.9;
  globalThis.fetch = async (input) => {
    const endpoint = String(input);
    if (endpoint.includes("norges-bank"))
      return new Response(
        JSON.stringify({
          data: {
            dataSets: [
              { series: { "0:0:0:0": { observations: { 0: ["94"] } } } },
            ],
            structure: {
              dimensions: { observation: [{ values: [{ id: "2026-10-23" }] }] },
            },
          },
        }),
      );
    if (endpoint.includes("/sitemap/"))
      return new Response(`<urlset><url><loc>${url}</loc></url></urlset>`);
    assert.equal(endpoint, url);
    return new Response(
      `<title>Testost 900 g</title><script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "Testost 900 g", gtin13: "0000000000001", brand: { name: "Testmerke" }, offers: { price, priceCurrency: "NOK" } })}</script>`,
    );
  };
  try {
    const first = await syncMenyPrices(db, {
      keywords: ["testost"],
      maxProducts: 5,
    });
    const second = await syncMenyPrices(db, {
      keywords: ["testost"],
      maxProducts: 5,
    });
    assert.equal(first.summary.products_created, 1);
    assert.equal(second.summary.products_created, 0);
    assert.equal(db.data.Products[0].barcode, "0000000000001");
    assert.equal(db.data.Products[0].quantity, 900);
    assert.equal(db.data.PriceObservations.length, 1);
    assert.equal(db.data.PriceObservations[0].channel, "online");
    assert.equal(db.data.PriceObservations[0].source_url, url);
    assert.ok(db.data.PriceObservations[0].fetched_at);
    price = 54.9;
    await syncMenyPrices(db, { keywords: ["testost"], maxProducts: 5 });
    assert.equal(db.data.PriceObservations.length, 2);
    assert.equal(
      db.data.PriceObservations.filter((o) => o.is_current).length,
      1,
    );
    assert.equal(
      db.data.PriceObservations.find((o) => o.is_current).price,
      54.9,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("synkloggen dokumenterer pakningskonflikt uten å overskrive produktet", async () => {
  const db = memoryClient();
  const originalFetch = globalThis.fetch;
  const url = "https://meny.no/varer/ost/loggost-0000000000002";
  let name = "Loggost 900 g";
  globalThis.fetch = async (input) => {
    const endpoint = String(input);
    if (endpoint.includes("norges-bank"))
      return new Response(
        JSON.stringify({
          data: {
            dataSets: [
              { series: { "0:0:0:0": { observations: { 0: ["94"] } } } },
            ],
            structure: {
              dimensions: { observation: [{ values: [{ id: "2026-10-23" }] }] },
            },
          },
        }),
      );
    if (endpoint.includes("/sitemap/"))
      return new Response(`<urlset><url><loc>${url}</loc></url></urlset>`);
    return new Response(
      `<title>${name}</title><script type="application/ld+json">${JSON.stringify({ "@type": "Product", name, gtin13: "0000000000002", offers: { price: 30, priceCurrency: "NOK" } })}</script>`,
    );
  };
  try {
    await syncMenyPrices(db, { keywords: ["loggost"], maxProducts: 5 });
    name = "Loggost 1 kg";
    await syncMenyPrices(db, { keywords: ["loggost"], maxProducts: 5 });
    const logs = db.data.SyncLogs;
    assert.equal(logs.length, 2);
    assert.equal(logs[0].products_created, 1);
    assert.equal(logs[0].products_updated, 0);
    assert.equal(logs[1].products_created, 0);
    assert.equal(logs[1].products_updated, 0);
    assert.match(logs[1].errors, /ny mengde avviker/);
    assert.equal(db.data.Products[0].quantity, 900);
    assert.equal(db.data.Products[0].unit, "g");
    assert.equal(db.data.PriceObservations.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

const diaperUrl = (gtin) => "https://meny.no/varer/barneprodukter/bleier/bleier-" + gtin;
test("documented diaper sizes mean pieces, not child's kg or number of packages", () => {
  for (const [name,title,gtin,count] of [
    ["Pampers Bleier","New Baby Prem Pot S1 2-5kg 44stk","8700216664899",44],
    ["Libero Touch","Str.5 22stk","7322541070544",22],
    ["Libero Touch Bleier","Str. 5 9–14 kg 22 stk","7322541070544",22],
  ]) {
    assert.deepEqual(parsePackage(name,title,{url:diaperUrl(gtin)}), {
      quantity:count, unit:"stk", pack_count:1, package_label:count+" stk"
    });
  }
  for (const title of ["2-5 kg","22 stk / 44 stk","2 x 22 stk","2-pakk 22 stk","0 stk","1,5 stk","flerpakning 22 stk"]) {
    assert.equal(parsePackage("Bleier",title).package_uncertain,true,title);
  }
  assert.equal(parsePackage("Cola","6 stk 0,33 l").quantity,1.98);
  assert.equal(parsePackage("Kanelboller","6 stk 300 g").package_uncertain,true);
});
test("refresh planner preserves data and quarantines uncertainty or contradictions", () => {
  const row = Object.freeze({id:"no",source:"meny",country:"NO",barcode:"7322541070544",
    name:"Libero Touch",quantity:22,unit:"stk",pack_count:1,package_label:"Str.5 22 stk",
    package_uncertain:false,image_url:"https://example.test/old.jpg",image_credit:"old credit",
    image_source:"openfoodfacts",image_license:"CC BY-SA 3.0",variant_description:"approved variant",
    brand:"Libero",category:"Bleier"});
  const item = {gtin:row.barcode,name:"changed",title:"changed",brand:"changed",category:"changed",
    image:"https://example.test/new.jpg",...parsePackage("Bleier","22stk")};
  assert.deepEqual(planMenyProductRefresh(row,item),{patch:{},conflict:null});
  for (const changed of [{quantity:44},{pack_count:2},{unit:"kg"},{package_uncertain:true},
    {quantity:null,unit:null},{gtin:"other"}]) {
    const outcome=planMenyProductRefresh(row,{...item,...changed});
    assert.deepEqual(outcome.patch,{});
    assert.ok(outcome.conflict);
  }
  const missing={...row,quantity:null,unit:null,pack_count:null,package_label:null,package_uncertain:true};
  assert.deepEqual(planMenyProductRefresh(missing,item).patch,{
    quantity:22,unit:"stk",pack_count:1,package_label:"22 stk",package_uncertain:false
  });
  assert.deepEqual(planMenyProductRefresh({...row,quantity:22,pack_count:null,package_uncertain:true},item).patch,
    {pack_count:1,package_uncertain:false});
});
test("mocked repeat MENY sync preserves both repaired diaper rows and rejects bad subsequent package evidence",async()=>{
  const rows=[
    {id:"pampers",barcode:"8700216664899",name:"Pampers Premium Protection New Baby S1",quantity:44,unit:"stk",pack_count:1,package_label:"44 stk"},
    {id:"libero",barcode:"7322541070544",name:"Libero Touch str. 5",quantity:22,unit:"stk",pack_count:1,package_label:"Str.5 22 stk"},
  ].map(p=>({...p,source:"meny",country:"NO",dedup_key:"meny:gtin:"+p.barcode,
    package_uncertain:false,image_url:"https://example.test/"+p.id+".jpg",image_credit:"preserve",image_source:"openfoodfacts",
    image_license:"CC BY-SA 3.0",image_source_url:"https://example.test/source",brand:p.id,variant_description:"keep"}));
  const db=memoryClient({Products:rows,ProductMatches:[{id:"approved",no_product_id:"libero",se_product_id:"se",status:"approved"}]});
  const oldFetch=globalThis.fetch; let invalid=false;
  globalThis.fetch=async input=>{
    const url=String(input);
    if(url.includes("norges-bank")) return new Response(JSON.stringify({data:{dataSets:[{series:{"0:0:0:0":{observations:{0:["95.66"]}}}}],structure:{dimensions:{observation:[{values:[{id:"2026-12-04"}]}]}}}}));
    const p=rows.find(p=>url===diaperUrl(p.barcode)); assert.ok(p,url);
    const title=invalid?(p.id==="pampers"?"New Baby S1 2-5 kg":"Str.5 44stk"):(p.id==="pampers"?"New Baby Prem Pot S1 2-5kg 44stk":"Str.5 22stk");
    return new Response("<title>"+title+" hos MENY</title><script type=\"application/ld+json\">"+JSON.stringify({
      "@type":"Product",name:p.id==="pampers"?"Pampers Bleier":"Libero Touch",gtin13:p.barcode,
      image:"https://example.test/replacement.jpg",offers:{price:invalid?999:(p.id==="pampers"?89:86.9),priceCurrency:"NOK"}
    })+"</script>");
  };
  try {
    const options={productUrls:rows.map(p=>diaperUrl(p.barcode)),maxProducts:2};
    const first=await syncMenyPrices(db,options);
    assert.equal(first.summary.products_updated,0);
    assert.deepEqual(db.data.Products,rows);
    assert.equal(db.data.PriceObservations.length,2);
    assert.equal(db.data.PriceObservations.find(o=>o.product_id==="pampers").unit_price,2.02);
    assert.equal(db.data.PriceObservations.find(o=>o.product_id==="libero").unit_price,3.95);
    const before=structuredClone(db.data.PriceObservations);
    invalid=true;
    const second=await syncMenyPrices(db,options);
    assert.equal(second.summary.products_updated,0);
    assert.equal(second.summary.errors.filter(x=>x.includes("Pakningskontroll")).length,2);
    assert.deepEqual(db.data.Products,rows);
    assert.deepEqual(db.data.PriceObservations,before);
    assert.equal(db.data.ProductMatches[0].status,"approved");
  }finally{globalThis.fetch=oldFetch;}
});
