import test from "node:test";
import assert from "node:assert/strict";
import { validateMenyUrls } from "../base44/shared/targetedMeny.ts";
import { syncMenyPrices } from "../base44/shared/norwegian.ts";
import { memoryClient } from "./helpers.mjs";
const url = (n) => `https://meny.no/varer/kjott/kjottdeig/test-${String(7000000000000 + n)}`;
test("målrettet utvalg validerer kilde og dedupliserer", () => {
  assert.deepEqual(validateMenyUrls([url(1), url(1)]), [url(1)]);
  for (const invalid of [["https://example.com/"], [url(1) + "?next=x"], ["https://meny.no.evil.com/varer/a-12345678"], Array(61).fill(url(1)), "oops"]) assert.throws(() => validateMenyUrls(invalid));
});
test("maks 20 sider, eksisterende ID og godkjenninger bevares, nye par pending", async () => {
  const db = memoryClient({Products: [{id: "existing-no",country: "NO",source:"meny",dedup_key:"meny:gtin:7000000000000",barcode:"7000000000000",name:"Før",quantity:500,unit:"g"}, {id:"swedish",country:"SE",source:"primat",barcode:"7000000000001",name:"Vare 1",quantity:500,unit:"g"}],ProductMatches:[{id:"keep-approved",no_product_id:"existing-no",se_product_id:"other",status:"approved"}],ShoppingListItems:[{id:"private",product_id:"existing-no",quantity:3,personal_no_price:99}]});
  const originalFetch = globalThis.fetch;
  let productRequests = 0;
  globalThis.fetch = async (input) => {
    const endpoint = String(input);
    if (endpoint.includes("norges-bank")) return new Response(JSON.stringify({data:{dataSets:[{series:{"0:0:0:0":{observations:{0:["94"]}}}}],structure:{dimensions:{observation:[{values:[{id:"2026-10-28"}]}]}}}}));
    assert.ok(!endpoint.includes("sitemap"), "målrettet import skal ikke hente ekstra sider");
    productRequests++;
    const gtin = endpoint.slice(-13);
    return new Response(`<title>Gå til hjemmesiden</title><title>Kjøp Vare. 500 g hos MENY</title><script type="application/ld+json">${JSON.stringify({"@type":"Product",name:"Vare",gtin13:gtin,offers:{price:20,priceCurrency:"NOK"},image:"https://example.com/existing-image.jpg"})}</script>`);
  };
  try {
    const result = await syncMenyPrices(db, {productUrls:Array.from({length:25},(_,n)=>url(n)),maxProducts:20});
    assert.equal(productRequests,20);
    assert.equal(result.summary.candidate_urls,20);
    assert.equal(result.summary.products_created,19);
    assert.equal(db.data.Products.find(p=>p.id==="existing-no").name,"Vare");
    assert.equal(db.data.Products.find(p=>p.id==="existing-no").quantity,500);
    assert.equal(db.data.Products.find(p=>p.id==="existing-no").image_url,"https://example.com/existing-image.jpg");
    assert.equal(db.data.Products.find(p=>p.id==="existing-no").variant_description,"Kjøp Vare. 500 g hos MENY");
    const oldObs = db.data.PriceObservations.find(o=>o.product_id==="existing-no");
    const oldId = oldObs.id;
    oldObs.raw = JSON.stringify({title:"Gammel tittel"});
    await syncMenyPrices(db, {productUrls:[url(0)],maxProducts:1});
    assert.equal(db.data.PriceObservations.find(o=>o.id===oldId).unit_price,40);
    assert.equal(JSON.parse(db.data.PriceObservations.find(o=>o.id===oldId).raw).title,"Kjøp Vare. 500 g hos MENY");
    assert.equal(db.data.ProductMatches.find(m=>m.id==="keep-approved").status,"approved");
    assert.ok(db.data.ProductMatches.filter(m=>m.id!=="keep-approved").every(m=>m.status==="pending"));
    assert.equal(db.data.ShoppingListItems[0].personal_no_price,99);
    assert.equal((db.data.SyncCheckpoints || []).length,0);
  } finally { globalThis.fetch = originalFetch; }
});