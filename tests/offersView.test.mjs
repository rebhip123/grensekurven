import test from "node:test";
import assert from "node:assert/strict";
import { campaignStatus, isUsablePrice, priceInfo, reservePrice } from "../src/lib/pricing.js";
import {
  OFFERS_MAX,
  OFFERS_PER_STORE,
  offerCardView,
  offerExpiry,
  offerStoreOptions,
  readStoreParam,
  selectOffers,
  AREA_OFFER_PAGE_SIZE,
  selectAreaOffers,
} from "../src/lib/offersView.js";

// Fast klokke i alle datotestene: 1. november 2026, kl. 12 i Stockholm.
const NOW = new Date("2026-11-01T11:00:00Z");
const CONFIRMED = "2026-11-01T05:00:00Z";
const RATE = { currency: "SEK", rate: 95, rate_date: "2026-10-31" };

let seq = 0;
const obs = (over = {}) => {
  seq += 1;
  return {
    id: `o${seq}`,
    product_id: `p${seq}`,
    store_id: "s-nordby",
    store_name: "MaxiMat Nordby",
    store_chain: "maximat",
    store_country: "SE",
    price_type: "offer",
    price: 39.95,
    currency: "SEK",
    price_basis: "package",
    min_packages: 1,
    valid_until: "2026-11-05",
    confirmed_at: CONFIRMED,
    is_current: true,
    location_verified: true,
    channel: "store",
    source: "store_offers",
    ...over,
  };
};

test("butikkfilteret ser hele det gyldige utvalget før visningsgrensene", () => {
  const observations = [];
  for (const store of [
    ["s-a", "Butikk A"],
    ["s-b", "Butikk B"],
    ["s-c", "Butikk C"],
    ["s-d", "Butikk D"],
  ]) {
    for (let i = 0; i < 3; i += 1)
      observations.push(obs({ store_id: store[0], store_name: store[1] }));
  }
  const all = selectOffers({ observations, now: NOW });
  assert.equal(all.items.length, OFFERS_MAX);
  assert.equal(all.total, 12);
  const perStore = {};
  for (const item of all.items)
    perStore[item.obs.store_id] = (perStore[item.obs.store_id] || 0) + 1;
  assert.ok(Object.values(perStore).every((n) => n <= OFFERS_PER_STORE));
  // Butikk D ligger sist i rådata og er ikke blant de seks første kortene.
  assert.equal(perStore["s-d"], undefined);

  const onlyD = selectOffers({ observations, storeId: "s-d", now: NOW });
  assert.equal(onlyD.selectedStoreId, "s-d");
  assert.equal(onlyD.total, 3);
  assert.equal(onlyD.shown, 3);
  assert.ok(onlyD.items.every((item) => item.obs.store_id === "s-d"));
});

test("to butikker i samme kjede er to valg, og likt navn skilles", () => {
  const observations = [
    obs({ store_id: "s-1", store_name: "MaxiMat Nordby", store_chain: "maximat" }),
    obs({ store_id: "s-2", store_name: "MaxiMat Svinesund", store_chain: "maximat" }),
    obs({ store_id: "s-3", store_name: "Coop", store_chain: "coop" }),
    obs({ store_id: "s-4", store_name: "Coop", store_chain: "coop" }),
  ];
  const stores = offerStoreOptions(observations);
  assert.equal(stores.length, 4);
  assert.equal(new Set(stores.map((s) => s.id)).size, 4);
  assert.equal(new Set(stores.map((s) => s.label)).size, 4);
  const maximat = stores.filter((s) => s.label.startsWith("MaxiMat"));
  assert.deepEqual(maximat.map((s) => s.label), ["MaxiMat Nordby", "MaxiMat Svinesund"]);
});

test("butikkvalget leses fra URL og beholdes ved retur fra en vare", () => {
  assert.equal(readStoreParam("?butikk=s-2"), "s-2");
  assert.equal(readStoreParam("?butikk="), null);
  assert.equal(readStoreParam(""), null);
  const params = new URLSearchParams("butikk=s-2");
  assert.equal(readStoreParam(params), "s-2");
  const observations = [
    obs({ store_id: "s-1", store_name: "MaxiMat Nordby" }),
    obs({ store_id: "s-2", store_name: "MaxiMat Svinesund" }),
  ];
  const view = selectOffers({ observations, storeId: readStoreParam(params), now: NOW });
  assert.equal(view.selectedStoreId, "s-2");
  assert.equal(view.selectedStoreLabel, "MaxiMat Svinesund");
  assert.ok(view.items.every((item) => item.obs.store_id === "s-2"));
  // Ukjent butikk i en gammel lenke faller tilbake til alle butikker.
  assert.equal(selectOffers({ observations, storeId: "s-borte", now: NOW }).selectedStoreId, null);
});

test("utløper i dag bare når sluttdatoen er i dag i Sverige og tilbudet er aktivt", () => {
  const today = offerExpiry(obs({ valid_until: "2026-11-01" }), NOW);
  assert.equal(today.expiresToday, true);
  assert.equal(today.label, "Utløper i dag");
  assert.equal(today.dateText, "Til og med 1. nov. 2026");

  const tomorrow = offerExpiry(obs({ valid_until: "2026-11-02" }), NOW);
  assert.equal(tomorrow.expiresToday, false);
  assert.equal(tomorrow.label, null);
  assert.equal(tomorrow.dateText, "Til og med 2. nov. 2026");

  const yesterday = offerExpiry(obs({ valid_until: "2026-10-31" }), NOW);
  assert.equal(yesterday.status, "expired");
  assert.equal(yesterday.expiresToday, false);
  assert.equal(yesterday.label, null);
});

test("svensk døgnskifte avgjør om tilbudet fortsatt gjelder", () => {
  const offer = obs({ valid_until: "2026-11-01" });
  // 23:30 i Stockholm på sluttdagen: fortsatt aktivt, utløper i dag.
  const late = new Date("2026-11-01T22:30:00Z");
  assert.equal(offerExpiry(offer, late).expiresToday, true);
  assert.equal(selectOffers({ observations: [offer], now: late }).items.length, 1);
  // 00:30 i Stockholm dagen etter: utløpt, og vises ikke lenger.
  const afterMidnight = new Date("2026-11-01T23:30:00Z");
  assert.equal(offerExpiry(offer, afterMidnight).status, "expired");
  assert.equal(offerExpiry(offer, afterMidnight).expiresToday, false);
  assert.equal(selectOffers({ observations: [offer], now: afterMidnight }).items.length, 0);
});

test("ugyldig eller manglende sluttdato gir ingen utløpsmerking og ingen visning", () => {
  const invalid = obs({ valid_until: "2026-13-40" });
  const missing = obs({ valid_until: null });
  for (const offer of [invalid, missing]) {
    const expiry = offerExpiry(offer, NOW);
    assert.equal(expiry.expiresToday, false);
    assert.equal(expiry.label, null);
  }
  assert.equal(offerExpiry(invalid, NOW).dateText, "Sluttdato er ugyldig");
  assert.equal(offerExpiry(missing, NOW).dateText, "Sluttdato mangler");
  assert.equal(selectOffers({ observations: [invalid], now: NOW }).items.length, 0);
});

test("faneaktivering etter utløp revurderer rådataene uten ny henting", () => {
  const observations = [obs({ valid_until: "2026-11-01" })];
  const before = selectOffers({ observations, rate: RATE, now: NOW });
  assert.equal(before.items.length, 1);
  assert.equal(before.items[0].view.expiry.expiresToday, true);

  const after = selectOffers({ observations, rate: RATE, now: new Date("2026-11-02T09:00:00Z") });
  assert.equal(after.items.length, 0);
  // Butikken står fortsatt i listen, så valgt butikk får en tydelig tomtilstand.
  assert.equal(after.stores.length, 1);
});

test("pakke, kg, liter og flerkjøp vises med riktig grunnlag", () => {
  const g5 = { name: "Testkjøttdeig", quantity: 500, unit: "g", package_label: "500 g" };
  const pack = offerCardView(obs({ price: 39.95 }), g5, RATE, NOW);
  assert.equal(pack.priceHeadline, "39,95 SEK");
  assert.equal(pack.pricePerPackage, null);
  assert.match(pack.nokLine, /^≈ [\d\s]+,\d\d NOK$/);

  const weighted = offerCardView(
    obs({ price: 19.95, price_basis: "unit", unit_price_unit: "kg" }),
    { name: "Testbiff", sold_by_weight: true, quantity: 1, unit: "kg" },
    RATE,
    NOW,
  );
  assert.equal(weighted.priceHeadline, "19,95 SEK/kg");
  assert.equal(weighted.nokLine.endsWith("NOK/kg"), true);

  const litres = offerCardView(
    obs({ price: 24.95 }),
    { name: "Testmelk", quantity: 1.5, unit: "l", package_label: "1,5 l" },
    RATE,
    NOW,
  );
  assert.equal(litres.priceHeadline, "24,95 SEK");
  assert.equal(litres.packageLabel, "1,5 l");
});

test("en rå flerkjøpspris er totalen og merkes aldri per pakke", () => {
  const bundle = offerCardView(
    obs({ price: 60, price_basis: "bundle", min_packages: 3 }),
    { name: "Testbrus", quantity: 6.6, unit: "l", package_label: "3 × 2,2 l" },
    RATE,
    NOW,
  );
  assert.equal(bundle.priceHeadline, "3 for 60,00 SEK");
  assert.doesNotMatch(bundle.priceHeadline, /per pakke/);
  assert.equal(bundle.pricePerPackage, "20,00 SEK per pakke");
  // Omregningen gjelder totalen, ikke én pakke.
  assert.equal(bundle.nokLine.startsWith("≈ "), true);
  assert.equal(bundle.nokLine.endsWith("NOK"), true);
  for (const condition of bundle.conditions)
    assert.doesNotMatch(condition, /^3 for 60,00 SEK per pakke/);
});

test("medlemskap, minstekjøp, maksimum og pant vises som vilkår", () => {
  const view = offerCardView(
    obs({
      price: 60,
      price_basis: "bundle",
      min_packages: 3,
      membership_required: true,
      max_packages: 2,
      deposit_extra: true,
    }),
    { name: "Testdrikke" },
    RATE,
    NOW,
  );
  const text = view.conditions.join(" | ");
  assert.match(text, /medlemskap/i);
  assert.match(text, /Kjøp 3 pakker for 60,00 SEK/);
  assert.match(text, /Maks 2 pakker per husholdning/);
  assert.match(text, /Pant kommer i tillegg/);
});

test("veiledende pris og kurs merkes, og gyldig kurs gir omregning", () => {
  const guided = offerCardView(
    obs({ confirmed_at: "2026-10-20T05:00:00Z" }),
    { name: "Testvare", quantity: 500, unit: "g" },
    RATE,
    NOW,
  );
  assert.equal(guided.statusLabel, "Veiledende pris");
  assert.match(guided.nokLine, /NOK/);

  const guidedRate = offerCardView(
    obs(),
    { name: "Testvare", quantity: 500, unit: "g" },
    { currency: "SEK", rate: 95, rate_date: "2026-10-18" },
    NOW,
  );
  assert.match(guidedRate.rateNote, /kurs/i);

  // En kurs som ikke kan brukes gir ingen NOK-verdi.
  const blocked = offerCardView(
    obs(),
    { name: "Testvare", quantity: 500, unit: "g" },
    { currency: "SEK", rate: 95, rate_date: "2026-08-01" },
    NOW,
  );
  assert.equal(blocked.nokLine, null);
});

// --- Avgrensede regresjonstilfeller: valuta, flerkjøp, enhet og kontrolltid ---

test("bare dokumentert SEK regnes om til NOK", () => {
  const product = { name: "Testvare", quantity: 500, unit: "g" };

  // Norsk pris skal stå i NOK uten avledet NOK-linje.
  const nok = offerCardView(obs({ price: 100, currency: "NOK" }), product, RATE, NOW);
  assert.equal(nok.priceHeadline, "100,00 NOK");
  assert.equal(nok.nokLine, null);
  assert.equal(nok.rateNote, null);
  assert.doesNotMatch(JSON.stringify(nok), /95,00/);

  // Annen valuta vises i egen valuta, med merknad og uten omregning.
  const eur = offerCardView(obs({ price: 100, currency: "EUR" }), product, RATE, NOW);
  assert.equal(eur.priceHeadline, "100,00 EUR");
  assert.equal(eur.nokLine, null);
  assert.equal(eur.rateNote, "Vises i EUR – ikke omregnet til NOK");

  // Manglende valuta blir ikke SEK.
  const missing = offerCardView(obs({ price: 100, currency: null }), product, RATE, NOW);
  assert.equal(missing.priceHeadline, "100,00");
  assert.equal(missing.nokLine, null);
  assert.equal(missing.rateNote, "Valuta er ikke oppgitt – ikke omregnet");

  // Dokumentert SEK er den eneste veien til en NOK-linje.
  const sek = offerCardView(obs({ price: 100 }), product, RATE, NOW);
  assert.equal(sek.priceHeadline, "100,00 SEK");
  assert.equal(sek.nokLine, "≈ 95,00 NOK");
  assert.equal(sek.rateNote, null);

  // Samme regel gjennom selectOffers – tre butikker, så alle tre vises.
  const view = selectOffers({
    observations: [
      obs({ price: 100, currency: "NOK", store_id: "s-1", store_name: "Butikk 1" }),
      obs({ price: 100, currency: "EUR", store_id: "s-2", store_name: "Butikk 2" }),
      obs({ price: 100, currency: null, store_id: "s-3", store_name: "Butikk 3" }),
    ],
    rate: RATE,
    now: NOW,
  });
  assert.deepEqual(
    view.items.map((item) => item.view.nokLine),
    [null, null, null],
  );
  assert.deepEqual(
    view.items.map((item) => item.view.priceHeadline),
    ["100,00 NOK", "100,00 EUR", "100,00"],
  );
});

test("flerkjøpets NOK-linje gjelder hele totalen, ikke én pakke", () => {
  // Pris per pakke med minstekjøp: 3 × 20,00 = 60,00 SEK.
  const perPackage = selectOffers({
    observations: [obs({ price: 20, price_basis: "package", min_packages: 3 })],
    rate: RATE,
    now: NOW,
  }).items[0].view;
  assert.equal(perPackage.priceHeadline, "3 for 60,00 SEK");
  assert.equal(perPackage.pricePerPackage, "20,00 SEK per pakke");
  assert.equal(perPackage.nokLine, "≈ 57,00 NOK");

  // Rå flerkjøpspris: 60,00 SEK for tre pakker gir samme total.
  const rawBundle = selectOffers({
    observations: [obs({ price: 60, price_basis: "bundle", min_packages: 3 })],
    rate: RATE,
    now: NOW,
  }).items[0].view;
  assert.equal(rawBundle.priceHeadline, "3 for 60,00 SEK");
  assert.equal(rawBundle.pricePerPackage, "20,00 SEK per pakke");
  assert.equal(rawBundle.nokLine, "≈ 57,00 NOK");
  assert.equal(
    rawBundle.nokLine.replace(/^≈ | NOK$/g, ""),
    perPackage.nokLine.replace(/^≈ | NOK$/g, ""),
  );

  // Vilkårene beholder totalbeløpet uten «kr» foran valutakoden.
  assert.match(perPackage.conditions.join(" | "), /Kjøp 3 pakker for 60,00 SEK/);
  assert.doesNotMatch(perPackage.conditions.join(" | "), /kr SEK/);
});

test("dokumentert prisbasis vinner over varens veieindikasjon", () => {
  const weighed = { name: "Testbiff", sold_by_weight: true, quantity: 1, unit: "kg" };

  // Pakkepris er en pakkepris, ikke en kilopris.
  const packaged = offerCardView(
    obs({ price: 100, price_basis: "package" }),
    weighed,
    RATE,
    NOW,
  );
  assert.equal(packaged.priceHeadline, "100,00 SEK");
  assert.equal(packaged.nokLine, "≈ 95,00 NOK");

  // Dokumentert enhetspris beholder /kg.
  const perKg = offerCardView(
    obs({ price: 100, price_basis: "unit", unit_price_unit: "kg" }),
    weighed,
    RATE,
    NOW,
  );
  assert.equal(perKg.priceHeadline, "100,00 SEK/kg");
  assert.equal(perKg.nokLine, "≈ 95,00 NOK/kg");

  // Uten dokumentert basis gjelder varens veieindikasjon fortsatt.
  const weightOnly = offerCardView(
    obs({ price: 100, price_basis: null }),
    weighed,
    RATE,
    NOW,
  );
  assert.equal(weightOnly.priceHeadline, "100,00 SEK/kg");

  // Flerkjøp er en total og beholder aldri en enhetsmerking.
  const bundle = offerCardView(
    obs({ price: 60, price_basis: "bundle", min_packages: 3 }),
    weighed,
    RATE,
    NOW,
  );
  assert.equal(bundle.priceHeadline, "3 for 60,00 SEK");
  assert.equal(bundle.nokLine, "≈ 57,00 NOK");
});

test("samme kontrolltidspunkt styrer pris, kampanje og valutavurdering", () => {
  const late = new Date("2026-12-20T09:00:00Z");
  const freshThen = { confirmed_at: "2026-12-19T05:00:00Z", valid_until: "2026-12-31" };

  // Kursen er 50 dager gammel på kontrolltidspunktet: ingen NOK-verdi.
  const agedView = offerCardView(
    obs({ price: 40, ...freshThen }),
    { name: "Testvare" },
    { currency: "SEK", rate: 95, rate_date: "2026-10-31" },
    late,
  );
  assert.equal(agedView.priceHeadline, "40,00 SEK");
  assert.equal(agedView.nokLine, null);
  assert.equal(agedView.rateNote, null);
  // Samme tidspunkt avgjør ferskheten: prisen er kontrollert dagen før.
  assert.equal(agedView.statusLabel, null);

  // To dager gammel kurs på samme tidspunkt gir omregning – uavhengig av
  // hvilken dato testen kjøres på.
  const validView = offerCardView(
    obs({ price: 40, ...freshThen }),
    { name: "Testvare" },
    { currency: "SEK", rate: 95, rate_date: "2026-12-18" },
    late,
  );
  assert.equal(validView.nokLine, "≈ 38,00 NOK");

  const listed = selectOffers({
    observations: [obs({ price: 40, ...freshThen })],
    rate: { currency: "SEK", rate: 95, rate_date: "2026-10-31" },
    now: late,
  });
  assert.equal(listed.items.length, 1);
  assert.equal(listed.items[0].view.nokLine, null);
});

test("«vis alle» utvider utvalget til alle gyldige tilbud, medlem og flerkjøp inkludert", () => {
  // Fire butikker med tre gyldige tilbud hver: flere enn visningsgrensene.
  const list = [];
  for (const store of ["s-nordby", "s-maxi", "s-svinesund", "s-extra"]) {
    for (const type of ["offer", "member", "multiprice"]) {
      list.push(
        obs({
          store_id: store,
          store_name: store,
          price_type: type,
          membership_required: type === "member",
          min_packages: type === "multiprice" ? 2 : 1,
        }),
      );
    }
  }

  const limited = selectOffers({ observations: list, now: NOW });
  assert.equal(limited.shown, OFFERS_MAX);
  assert.equal(limited.total, 12);
  assert.equal(limited.hasMore, true);
  assert.equal(limited.expanded, false);

  const all = selectOffers({ observations: list, now: NOW, expandAll: true });
  assert.equal(all.shown, 12);
  assert.equal(all.hasMore, false);
  assert.equal(all.expanded, true);
  // Alle pristypene er med i utvalget, ikke bare ordinære tilbud.
  const types = new Set(all.items.map((item) => item.obs.price_type));
  assert.deepEqual([...types].sort(), ["member", "multiprice", "offer"]);
});

test("standalone offers show kg/l prices only for documented fixed packs", () => {
  const pack = { name: "Testkylling", quantity: 2, unit: "kg" };
  assert.equal(offerCardView(obs({ price: 169.95 }), pack, RATE, NOW).unitPriceLine, "84,98 SEK/kg");
  const drink = { name: "Testdrikke", quantity: 1500, unit: "ml" };
  assert.equal(offerCardView(obs({ price: 22.5 }), drink, RATE, NOW).unitPriceLine, "15,00 SEK/l");
  for (const flag of ["sold_by_weight", "package_uncertain", "is_variant_group", "is_demo", "is_sample"]) {
    assert.equal(offerCardView(obs(), { ...pack, [flag]: true }, RATE, NOW).unitPriceLine, null);
  }
  for (const patch of [{ price_basis: "unit" }, { price_basis: "bundle", min_packages: 2 }, { min_packages: 2 }, { currency: "NOK" }]) {
    assert.equal(offerCardView(obs(patch), pack, RATE, NOW).unitPriceLine, null);
  }
  assert.equal(offerCardView(obs(), { ...pack, quantity: 0 }, RATE, NOW).unitPriceLine, null);
});

test("expired offers marked current in December export cannot appear in weekly offers",()=>{
 // Synthetic rows reproduce the 62 date/type/source combinations counted
 // in the 14 December 2026 read-only export; no production rows copied.
 const date=new Date("2026-12-14T09:00:00Z");
 const groups=[
 ["2026-12-06","member","store_offers",3],
 ["2026-12-06","multiprice","store_offers",5],
 ["2026-12-06","offer","store_offers",25],
 ["2026-12-12","multiprice","mathem",3],
 ["2026-12-12","offer","oda",2],
 ["2026-12-13","member","store_offers",2],
 ["2026-12-13","multiprice","store_offers",3],
 ["2026-12-13","offer","oda",1],
 ["2026-12-13","offer","store_offers",18],
 ];
 const rows=groups.flatMap(([valid_until,price_type,source,count])=>Array.from({length:count},()=>Object.freeze(obs({valid_until,price_type,source,confirmed_at:"2026-12-14T08:00:00Z",membership_required:price_type==="member",min_packages:price_type==="multiprice"?2:1}))));
 assert.equal(rows.length,62);
 for(const row of rows){
  assert.equal(campaignStatus(row,date),"expired");
  assert.equal(isUsablePrice(row,date.getTime()),false);
  assert.equal(row.is_current,true);
 }
 assert.equal(selectOffers({observations:rows,now:date}).total,0);
 const current=obs({valid_until:"2026-12-14",confirmed_at:"2026-12-14T08:00:00Z"});
 assert.equal(selectOffers({observations:[...rows,current],now:date}).total,1);
});
test("expired but recently confirmed prices cannot win product or basket price selection",()=>{
 const now=Date.now();
 const expiredDate=new Date(now-2*86400000).toISOString();
 const freshTime=new Date(now-60000).toISOString();
 const current=obs({price:80,price_type:"regular",source:"mathem",valid_until:null,confirmed_at:freshTime});
 for(const type of ["offer","member","multiprice"]){
  const expired=Object.freeze(obs({price:1,price_type:type,valid_until:expiredDate,confirmed_at:freshTime,membership_required:type==="member",min_packages:type==="multiprice"?2:1}));
  for(const packages of [1,2,4]){
   assert.equal(priceInfo([expired],"SE",{packages}).obs,null);
   assert.equal(priceInfo([expired],"SE",{packages}).preview,null);
   assert.equal(priceInfo([expired,current],"SE",{packages}).obs.id,current.id);
  }
  assert.equal(reservePrice([expired],"SE"),null);
  assert.equal(expired.is_current,true);
 }
});

import { compactOfferConditions } from "../src/lib/offersView.js";
test("compact cards shorten simple limits but preserve other terms",()=>{
 const original=["Maks 6 pakker per husholdning","Maks 6 pakker per husholdning.","Krever butikkens app/medlemskap","Pant kommer i tillegg","Kjøp 2 pakker for 35,00 SEK","Maks 3 pakker per husholdning; gjelder kun utvalgte varianter."];
 const before=[...original];
 assert.deepEqual(compactOfferConditions(original),["Maks 6 pk. per husstand","App-/medlemstilbud","Pant kommer i tillegg","Kjøp 2 pakker for 35,00 SEK",original[5]]);
 assert.deepEqual(original,before);
 assert.deepEqual(compactOfferConditions([]),[]);
});


test("dedicated offers preserve area, active store filter, full counts and pagination",()=>{
 const main=Array.from({length:7},()=>obs({store_id:"a",store_name:"MaxiMat Nordby"}));
 const second=[obs({store_id:"b",store_name:"Nordby Supermarket"}),obs({store_id:"b",store_name:"Nordby Supermarket"})];
 const other=obs({store_id:"c",store_name:"MaxiMat Svinesund"});
 const expired=obs({store_id:"old",store_name:"Nordby gammel",valid_until:"2026-10-01"});
 const online=obs({store_id:"online",store_name:"Nordby nettbutikk",channel:"online"});
 const unknown=obs({store_id:"unknown",store_name:"Ukjent sted"});
 const observations=[...main,...second,other,expired,online,unknown];
 const data={observations,rate:RATE,now:NOW,areaId:"nordby"};
 const nordby=selectAreaOffers(data);
 assert.equal(nordby.total,9);
 assert.deepEqual(nordby.stores.map(s=>s.id),["a","b"]);
 assert.equal(nordby.items.length,AREA_OFFER_PAGE_SIZE);
 assert.equal(nordby.hasMore,true);
 assert.equal(selectAreaOffers({...data,expanded:true}).items.length,9);
 const one=selectAreaOffers({...data,storeId:"b"});
 assert.equal(one.total,2);
 assert.equal(one.selectedStoreId,"b");
 assert.ok(one.items.every(row=>row.obs.store_id==="b"));
 assert.equal(selectAreaOffers({...data,storeId:"c"}).selectedStoreId,null);
 const all=selectAreaOffers({...data,areaId:"all"});
 assert.equal(all.total,11);
 assert.equal(all.items.length,AREA_OFFER_PAGE_SIZE);
 assert.ok(all.items.some(row=>row.obs.store_id==="b"));
 assert.ok(all.items.some(row=>row.obs.store_id==="c"));
 assert.ok(all.items.some(row=>row.obs.store_id==="unknown"));
 assert.ok(!all.stores.some(s=>s.id==="old"||s.id==="online"));
 assert.equal(selectAreaOffers({...data,areaId:"all",expanded:true}).items.length,11);
});
