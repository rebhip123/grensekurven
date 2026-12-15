import test from "node:test";
import assert from "node:assert/strict";
import { load } from "cheerio";
import {
  parseSwedishOffers,
  SWEDISH_OFFER_SOURCES,
  campaignEnd,
} from "../base44/shared/swedishOfferParsing.js";
import { syncSwedishOffers } from "../base44/shared/swedishOffers.js";
import { page, offerCard, memoryClient } from "./helpers.mjs";
const now = new Date("2026-10-25T12:00:00Z"),
  source = SWEDISH_OFFER_SOURCES[0];
test("parses split-price HTML and real package units without guessing a GTIN", () => {
  const result = parseSwedishOffers(page(), source, load, now);
  assert.equal(result.offers[0].price, 59.95);
  assert.equal(result.offers[0].quantity, 900);
  assert.equal(result.offers[0].barcode, undefined);
  assert.equal(result.valid_until, "2026-10-25");
});
test("preserves tray quantity, bundle, deposit, app and household conditions", () => {
  const html = page([
    offerCard({
      name: "Testdrikke / variant",
      description: "20 x 0,33 liter, 5 brett for",
      price: 399,
      suffix: "+ PANT",
    }),
    offerCard({
      description: "Testmerke, 1 kg (maks 2 stk)",
      badge: "UKENS APPDEAL Spesialtilbud for app-brukere",
    }),
  ]);
  const [multi, member] = parseSwedishOffers(html, source, load, now).offers;
  assert.equal(multi.min_packages, 5);
  assert.equal(multi.price_basis, "bundle");
  assert.ok(Math.abs(multi.quantity - 6.6) < 1e-9);
  assert.equal(multi.deposit_extra, true);
  assert.equal(multi.is_variant_group, true);
  assert.equal(member.membership_required, true);
  assert.equal(member.max_packages, 2);
});
test("range sizes remain unknown; prices per hectogram are normalized to kg", () => {
  const [range, weighted] = parseSwedishOffers(
    page([
      offerCard({ description: "550-570 g, fryst, 3 for" }),
      offerCard({
        description: "Testmerke, fersk",
        price: 19.95,
        suffix: "PR HG",
      }),
    ]),
    source,
    load,
    now,
  ).offers;
  assert.equal(range.quantity, null);
  assert.equal(range.is_variant_group, true);
  assert.equal(weighted.quantity, 1);
  assert.equal(weighted.unit, "kg");
  assert.equal(weighted.sold_by_weight, true);
  assert.equal(weighted.price, 199.5);
  assert.match(weighted.conditions, /SEK\/hg/);
});
test("unknown validity and changed price markup fail visibly instead of fabricating a price", () => {
  assert.throws(
    () =>
      parseSwedishOffers("<main>" + offerCard() + "</main>", source, load, now),
    /perioden/,
  );
  assert.throws(
    () =>
      parseSwedishOffers(
        page(["<article><h3>Test</h3><span>123</span></article>"]),
        source,
        load,
        now,
      ),
    /gjenkjennelige/,
  );
  assert.equal(
    campaignEnd(
      "Tilbudene gjelder t.o.m. søndag 31. desember",
      new Date("2027-01-01"),
    ),
    "2026-12-31",
  );
});
test("repeat imports update natural keys without duplicate products, stores or observations", async () => {
  const db = memoryClient();
  const options = {
    load,
    now,
    sourceIds: [source.id],
    fetcher: async () => new Response(page()),
  };
  const first = await syncSwedishOffers(db, options);
  const second = await syncSwedishOffers(db, options);
  assert.equal(first.summary.products_created, 1);
  assert.equal(second.summary.products_created, 0);
  assert.equal(second.summary.observations_created, 0);
  assert.equal(db.data.Products.length, 1);
  assert.equal(db.data.Stores.length, 1);
  assert.equal(db.data.PriceObservations.length, 1);
  assert.equal(db.data.PriceObservations[0].unit_price, 66.61);
  assert.equal(db.data.ProductMatches, undefined);
});
test("source failures preserve previous data and report errors; expired offers are not imported", async () => {
  const db = memoryClient();
  const first = {
    load,
    now,
    sourceIds: [source.id],
    fetcher: async () => new Response(page()),
  };
  await syncSwedishOffers(db, first);
  const failed = await syncSwedishOffers(db, {
    ...first,
    fetcher: async () => new Response("Unavailable", { status: 503 }),
  });
  assert.equal(failed.summary.status, "error");
  assert.equal(db.data.PriceObservations.length, 1);
  const old = await syncSwedishOffers(memoryClient(), {
    ...first,
    fetcher: async () => new Response(page([offerCard()], "24. oktober 2026")),
  });
  assert.equal(old.summary.products_fetched, 0);
  assert.equal(old.summary.sources[0].expired, 1);
  assert.equal(old.summary.status, "error");
  assert.match(old.summary.errors[0], /Ingen gjeldende tilbud/);
});

test("preserves Norwegian pk household limits and multi-flavour offer groups", () => {
  const result = parseSwedishOffers(page([
    offerCard({name:"Kaffe",description:"Testmerke, filtermalt, ulike smaker, 450 g",badge:"Maks 6 pk pr husholdning"}),
    offerCard({name:"Sild i glass",description:"Testmerke, 250 g, flere smaker, 3 for",price:49.95}),
    offerCard({name:"Pepsi Max",description:"24 x 0,33 liter, 2 for",price:199.95}),
  ]),source,load,now);
  assert.equal(result.offers[0].max_packages,6);
  assert.equal(result.offers[0].is_variant_group,true);
  assert.equal(result.offers[1].is_variant_group,true);
  assert.equal(result.offers[1].min_packages,3);
  assert.equal(result.offers[2].max_packages,null);
  assert.equal(result.offers[2].min_packages,2);
});
test("unknown or contradictory purchase limits skip the card",()=>{
  const result=parseSwedishOffers(page([
    offerCard({badge:"Maks 6 ukjent"}),
    offerCard({badge:"Maks 6 pk",description:"Testmerke, 500 g, maks 2 stk"}),
    offerCard({badge:"Maks 2 stk",description:"Testmerke, 500 g, 3 for"}),
    offerCard({badge:"Maks 0 pk"}),
    offerCard(),
  ]),source,load,now);
  assert.equal(result.offers.length,1);
  assert.equal(result.warnings.length,4);
});

test("identical repeated offer cards produce only one price row",async()=>{
  const db=memoryClient();
  const card=offerCard();
  const result=await syncSwedishOffers(db,{load,now,sourceIds:[source.id],
    fetcher:async()=>new Response(page([card,card]))});
  assert.equal(result.summary.status,"ok");
  assert.equal(result.summary.sources[0].duplicate_cards,1);
  assert.equal(result.summary.sources[0].expired,0);
  assert.equal(db.data.Products.length,1);
  assert.equal(db.data.PriceObservations.length,1);
});
test("conflicting price or purchase conditions preserve existing product and price rows",async()=>{
  const db=memoryClient();
  const options={load,now,sourceIds:[source.id]};
  await syncSwedishOffers(db,{...options,fetcher:async()=>new Response(page())});
  const before=structuredClone({Products:db.data.Products,Stores:db.data.Stores,PriceObservations:db.data.PriceObservations});
  for(const card of [offerCard({price:29.95}),offerCard({badge:"Maks 6 pk"})]){
    const result=await syncSwedishOffers(db,{...options,fetcher:async()=>new Response(page([offerCard(),card]))});
    assert.equal(result.summary.status,"error");
    assert.match(result.summary.errors[0],/Motstridende tilbud/);
    assert.deepEqual({Products:db.data.Products,Stores:db.data.Stores,PriceObservations:db.data.PriceObservations},before);
  }
});

test("every explicit purchase limit must be understood, while Pepsi Max is a product name",()=>{
 const result=parseSwedishOffers(page([
  offerCard({name:"Pepsi Max",description:"24 x 0,33 liter"}),
  offerCard({name:"Pepsi Max",description:"24 x 0,33 liter",badge:"Max 3 brett"}),
  offerCard({badge:"Max 6 köp"}),
  offerCard({badge:"Max 6 pk, max 2 köp"}),
  offerCard({badge:"Maks 6 pk, maks 2 ukjent"}),
  offerCard({badge:"Maks. 6 pk pr husholdning"}),
  offerCard({badge:"Max 2 paket"}),
 ]),source,load,now);
 assert.equal(result.offers.length,4);
 assert.deepEqual(result.offers.map(o=>o.max_packages),[null,3,6,2]);
 assert.equal(result.warnings.length,3);
});
test("weekly coffee rollover reuses one product and records the new explicit limit",async()=>{
 const db=memoryClient();
 const card=badge=>offerCard({name:"Kaffe",description:"Löfbergs, filtermalt, ulike smaker, 450 g",price:49.95,badge});
 const opts={load,sourceIds:[source.id]};
 const first=await syncSwedishOffers(db,{...opts,now:new Date("2026-12-11T06:00:00Z"),fetcher:async()=>new Response(page([card("Maks 6 pk pr husholdning")],"13. desember 2026"))});
 assert.equal(first.summary.status,"ok");
 const second=await syncSwedishOffers(db,{...opts,now:new Date("2026-12-15T06:00:00Z"),fetcher:async()=>new Response(page([card("Maks 4 pk pr husholdning")],"20. desember 2026"))});
 assert.equal(second.summary.status,"ok");
 assert.equal(db.data.Products.length,1);
 assert.equal(db.data.PriceObservations.length,2);
 assert.deepEqual(db.data.PriceObservations.map(o=>[o.valid_until,o.max_packages]),[["2026-12-13",6],["2026-12-20",4]]);
 assert.equal(second.summary.products_created,0);
 const third=await syncSwedishOffers(db,{...opts,now:new Date("2026-12-15T07:00:00Z"),fetcher:async()=>new Response(page([card("Maks 4 pk pr husholdning")],"20. desember 2026"))});
 assert.equal(third.summary.observations_created,0);
 assert.equal(db.data.PriceObservations.length,2);
});

test("three-store weekly renewal feeds home offers, retains history, reports stale source and expires at Swedish midnight",async()=>{
 const {loadHomeOffers}=await import("../src/lib/homeOffersData.js");
 const {selectOffers}=await import("../src/lib/offersView.js");
 const db=memoryClient({ExchangeRates:[{currency:"SEK",rate:95,rate_date:"2026-12-15"}]},1);
 const clock1=new Date("2026-12-11T06:00:00Z");
 const clock2=new Date("2026-12-15T06:00:00Z");
 const cards=[offerCard({name:"Kaffe",description:"Löfbergs, filtermalt, ulike smaker, 450 g",price:49.95,badge:"Maks 6 pk pr husholdning"}),offerCard({name:"Baconterninger",description:"Majesty, 500 g",price:39.95}),offerCard({name:"Pepsi Max",description:"8x1,5 liter",price:79.95,suffix:"+ PANT"})];
 const sourceIndex=url=>SWEDISH_OFFER_SOURCES.findIndex(s=>s.url===url);
 const first=await syncSwedishOffers(db,{load,now:clock1,fetcher:async url=>new Response(page([cards[sourceIndex(url)]],"13. desember 2026"))});
 assert.equal(first.summary.status,"ok");
 assert.equal(db.data.Products.length,3);
 assert.equal(db.data.PriceObservations.length,3);
 const originals=structuredClone(db.data.PriceObservations);
 const updatedCards=[offerCard({name:"Kaffe",description:"Löfbergs, filtermalt, ulike smaker, 450 g",price:49.95,badge:"Maks 4 pk pr husholdning"}),cards[1],cards[2]];
 const renew=async time=>syncSwedishOffers(db,{load,now:time,fetcher:async url=>{
  const i=sourceIndex(url);
  return new Response(page([updatedCards[i]],i===2?"13. desember 2026":"20. desember 2026"));
 }});
 const second=await renew(clock2);
 assert.equal(second.summary.status,"partial");
 assert.equal(second.summary.sources[2].status,"error");
 assert.equal(second.summary.products_created,0);
 assert.equal(db.data.Products.length,3);
 assert.equal(db.data.Stores.length,3);
 assert.equal(db.data.PriceObservations.length,5);
 for(const original of originals)assert.deepEqual(db.data.PriceObservations.find(o=>o.id===original.id),original);
 const data=await loadHomeOffers(db.entities,clock2);
 const show=selectOffers({...data,now:clock2,expandAll:true});
 assert.equal(show.items.length,2);
 assert.equal(show.items.find(i=>i.product.name==="Kaffe").obs.max_packages,4);
 assert.equal(show.items.find(i=>i.product.name==="Kaffe").view.priceHeadline,"49,95 SEK");
 assert.ok(show.items.every(i=>i.obs.valid_until==="2026-12-20"));
 assert.equal(show.items.some(i=>i.product.name==="Pepsi Max"),false);
 const third=await renew(new Date("2026-12-15T07:00:00Z"));
 assert.equal(third.summary.observations_created,0);
 assert.equal(db.data.PriceObservations.length,5);
 assert.equal(selectOffers({...data,now:new Date("2026-12-20T22:59:59Z"),expandAll:true}).items.length,2);
 assert.equal(selectOffers({...data,now:new Date("2026-12-20T23:00:00Z"),expandAll:true}).items.length,0);
 assert.equal(db.data.Products.length,3);
 assert.equal(db.data.PriceObservations.length,5);
 assert.equal(db.data.SyncLogs.at(-1).status,"partial");
});
