import test from "node:test";
import assert from "node:assert/strict";
import { colaGroups, colaLabel, rankedColaRows, bestPerLitre, colaDifference, colaOptions, colaPack } from "../src/lib/colaPacks.js";

const now = Date.parse("2026-12-08T12:00:00Z");
const rate = { rate: 95.66, rate_date: "2026-12-04" };
const p = { id: "p", country: "SE", barcode: "5000112697667", quantity: 6600, unit: "ml", pack_count: 20 };
const price = { product_id: "p", store_country: "SE", price: 85, currency: "SEK",
  is_current: true, price_basis: "package", price_type: "regular", confirmed_at: "2026-12-07" };
const run = (obs = {}, target = 3300, product = p, fx = rate, variant = "Original", kind = "Alle") =>
  colaOptions([product], [{ ...price, ...obs }], fx, variant, kind, target, now);

test("20 × 330 ml uses total volume once, ignoring imported unit price", () => {
  const [row] = run({ unit_price: 257.57 });
  assert.equal(row.volume, 6.6);
  assert.equal(row.perLitre.toFixed(2), "12.32");
  assert.equal(run({}, 6601)[0].qty, 2);
});
test("conflicting volumes, unknown codes and uncertain packs cannot win", () => {
  for (const patch of [{ quantity: 330 }, { pack_count: 1 }, { barcode: "unknown" },
    { package_uncertain: true }, { is_variant_group: true }, { is_demo: true }])
    assert.equal(colaPack({ ...p, ...patch }), null);
});
test("variant and packaging filters stay separate", () => {
  assert.equal(run({}, 3300, p, rate, "Zero").length, 0);
  assert.equal(run({}, 3300, p, rate, "Original", "Flaske").length, 0);
  const bottle = { ...p, barcode: "5000112689792", quantity: 1.5, unit: "l", pack_count: 1 };
  assert.equal(run({}, 3300, bottle, rate, "Zero", "Flaske")[0].qty, 3);
});
test("stale, future, membership, pant and expired prices excluded", () => {
  for (const patch of [{ confirmed_at: "2026-11-01" }, { valid_from: "2026-12-09" },
    { membership_required: true }, { price_type: "pant" }, { valid_until: "2026-12-07" },
    { is_current: false }, { is_demo: true }, { price_basis: "unit" }, { currency: "NOK" }])
    assert.equal(run(patch).length, 0);
  assert.equal(run({}, 3300, p, { rate: 95, rate_date: "2026-11-01" }).length, 0);
});
test("whole bundles only, respecting household cap", () => {
  const offer = { price_type: "multiprice", price_basis: "bundle", min_packages: 2,
    max_packages: 4, valid_until: "2026-12-08", price: 150 };
  assert.equal(run(offer)[0].nok.toFixed(2), "143.49");
  // Without explicit multi-bundle permission, repeating the bundle is blocked.
  assert.equal(run(offer, 13201).length, 0);
  const repeatable = { ...offer, allow_multiple_bundles: true };
  assert.equal(run(repeatable, 13201)[0].qty, 4);
  assert.equal(run(repeatable, 26401).length, 0);
});
test("Nordby tray remains a shared offer with a five-tray cap", () => {
  const tray = { id: "6b163deedafcbdf2cbc2162a", is_variant_group: true, country: "SE", quantity: 7.92, unit: "l" };
  const offer = { product_id: tray.id, max_packages: 5, price: 79.95, price_type: "offer", valid_until: "2026-12-13" };
  assert.equal(run(offer, 39600, tray)[0].shared, true);
  assert.equal(run(offer, 39601, tray).length, 0);
});
test("keep cheapest store per pack, do not require currency conversion in Norway", () => {
  const no = { ...p, country: "NO" };
  const prices = [99, 89].map(value => ({ ...price, price: value, store_country: "NO", currency: "NOK" }));
  const rows = colaOptions([no], prices, null, "Original", "Alle", 6600, now);
  assert.deepEqual(rows.map(r => r.nok), [89]);
});
test("equal-volume saving and checkout cost can point to different countries", () => {
  const rows = [
    { country: "SE", shared: true, nok: 1, perLitre: 1 },
    { country: "NO", nok: 60, perLitre: 20 },
    { country: "SE", nok: 80, perLitre: 10 },
  ];
  assert.deepEqual(colaDifference(rows, 3000), { basket: -20, sameVolume: 30 });
  assert.equal(colaDifference(rows.slice(0, 2), 3000), null);
});

test("price per litre and minimum checkout total can have different winners", () => {
  const rows = [{ nok: 20, perLitre: 15 }, { nok: 45, perLitre: 10 }];
  assert.equal(bestPerLitre(rows), rows[1]);
  assert.equal(bestPerLitre([]), null);
});

test("confirmed Nordby offer competes for both variants, never for bottles", () => {
  const tray = { id: "6b163deedafcbdf2cbc2162a", is_variant_group: true, country: "SE", quantity: 7.92, unit: "l" };
  const ad = { name: "Coca-Cola / Cola-Cola Zero Sugar", description: "24x0,33 liter, Retro", valid_until: "2026-12-13" };
  const offer = { product_id: tray.id, price_type: "offer", price: 79.95, source: "store_offers",
    store_name: "Nordby Supermarket", raw: JSON.stringify(ad), min_packages: 1, max_packages: 5, valid_until: ad.valid_until };
  for (const variant of ["Original", "Zero"]) {
    const rows = run(offer, 15840, tray, rate, variant);
    assert.equal(bestPerLitre(rows).qty, 2);
    assert.equal(bestPerLitre(rows).perLitre.toFixed(2), "9.66");
    assert.equal(run(offer, 7920, tray, rate, variant, "Flaske").length, 0);
    assert.equal(colaDifference([...rows, { country: "NO", nok: 250, perLitre: 15 }], 15840).basket.toFixed(2), "97.04");
  }
  for (const raw of [null, "bad", { ...ad, name: "Coca-Cola Zero" }, { ...ad, description: "20x0,33 liter" }])
    assert.equal(rankedColaRows(run({ ...offer, raw }, 7920, tray)).length, 0);
});

test("compact results preserve every ID, separate Zero and exclude uncertain packs", () => {
  const rows = [p, { ...p, id: "unknown", package_uncertain: true },
    { id: "zero", barcode: "5000112637397", quantity: 330, unit: "ml" },
    { ...p, id: "second" },
    { id: "6b163deedafcbdf2cbc2162a", is_variant_group: true, quantity: 7920, unit: "ml" },
  ].map(product => ({ product }));
  const groups = colaGroups(rows);
  assert.deepEqual(groups.map(g => g.variant), ["Original", null, "Zero", null]);
  assert.deepEqual(groups.map(g => g.items.map(r => r.product.id)),
    [["p", "second"], ["unknown"], ["zero"], ["6b163deedafcbdf2cbc2162a"]]);
  assert.equal(colaLabel(colaPack(p)), "20 × 33 cl");
  assert.equal(colaLabel(colaPack(rows[2].product)), "33 cl");
});

test("reviewed Original six-pack needs normalized total volume; Zero can and Original bottle remain separate",()=>{
  const six={...p,barcode:"5000112697674",quantity:1980,unit:"ml",pack_count:6};
  assert.equal(colaLabel(colaPack(six)),"6 × 33 cl");
  assert.equal(colaPack({...six,quantity:6,unit:"st"}),null);
  assert.equal(colaPack({...six,quantity:330}),null);
  const [row]=run({price:45.95,unit_price:7658.33},1980,six,rate,"Original");
  assert.equal(row.volume,1.98);
  assert.equal(row.perLitre.toFixed(2),"22.20");
  assert.equal(run({},1980,six,rate,"Zero").length,0);
  const zero={...p,barcode:"5000112691719",quantity:0.5,unit:"l",pack_count:1};
  const original={...p,barcode:"0000073513513",quantity:500,unit:"ml",pack_count:1};
  assert.equal(colaPack(zero).variant,"Zero");
  assert.equal(colaPack(zero).kind,"Boks");
  assert.equal(colaPack(original).variant,"Original");
  assert.equal(colaPack(original).kind,"Flaske");
});


test("Monster Ultra White accepts only reviewed single and four-can packs, never mixed or regular Monster",()=>{
 const products=[
  {
    "id": "6b17077191d9941196faf018",
    "country": "SE",
    "name": "Monster Ultra White",
    "brand": "Monster",
    "quantity": 2,
    "unit": "l",
    "pack_count": 4,
    "barcode": null,
    "variant_description": "Energidryck Ultra Zero 4x500ml, 2000 ml – Mathem",
    "source": "mathem",
    "source_product_id": "11143",
    "source_url": "https://www.mathem.se/se/products/11143-monster-energy-energidryck-ultra-zero-4x500ml/"
  },
  {
    "id": "6b17077191d9941196faf016",
    "country": "SE",
    "name": "Monster Ultra White",
    "brand": "Monster",
    "quantity": 0.5,
    "unit": "l",
    "pack_count": 1,
    "barcode": null,
    "variant_description": "Energidryck Ultra Zero, 500 ml – Mathem",
    "source": "mathem",
    "source_product_id": "5176",
    "source_url": "https://www.mathem.se/se/products/5176-monster-energy-energidryck-ultra-zero/"
  },
  {
    "id": "6b1336e0cbf9dd2f7dad6885",
    "country": "NO",
    "name": "Monster Ultra White",
    "brand": "Monster",
    "quantity": 2,
    "unit": "l",
    "pack_count": 4,
    "barcode": null,
    "variant_description": null,
    "source": "oda",
    "source_product_id": null,
    "source_url": "https://oda.com/no/products/66987-monster-ultra-white-4x05l/"
  },
  {
    "id": "6b1336dff161886384397076",
    "country": "NO",
    "name": "Monster Ultra White",
    "brand": "Monster",
    "quantity": 0.5,
    "unit": "l",
    "pack_count": 1,
    "barcode": null,
    "variant_description": null,
    "source": "oda",
    "source_product_id": null,
    "source_url": "https://oda.com/no/products/28421-monster-monster-ultra-white/"
  }
];
 for(const p of products){
  const pack=colaPack(p);assert.equal(pack.variant,"Monster Ultra White");assert.equal(pack.kind,"Boks");assert.equal(pack.total,500*p.pack_count);
  for(const patch of [{name:"Monster Energy"},{variant_description:"Mango Loco"},{pack_count:9},{source_url:"unknown"},{is_variant_group:true},{barcode:"unreviewed"}]) assert.equal(colaPack({...p,...patch}),null);
 }
 const se=products.filter(p=>p.country==="SE");const priceRows=se.map(p=>({...price,product_id:p.id,price:p.pack_count===4?64.5:21.5}));
 assert.equal(colaGroups(se.map(product=>({product}))).length,1);
 const options=colaOptions(se,priceRows,rate,"Monster Ultra White","Boks",500,now);
 assert.equal(bestPerLitre(options).count,4);
 assert.equal(colaOptions(se,priceRows,rate,"Monster Ultra White","Flaske",500,now).length,0);
 assert.equal(colaOptions(se,priceRows.map(p=>({...p,conditions:"Utsolgt eller andre vilkår"})),rate,"Monster Ultra White","Boks",500,now).length,0);
 assert.equal(colaOptions(se,priceRows,rate,"Original","Boks",500,now).length,0);
});
