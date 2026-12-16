import test from "node:test";
import assert from "node:assert/strict";
import { quickAddProduct, bestVisibleCola, compactPair, visibleDrinkAmounts } from "../src/lib/mobileCards.js";

const now = Date.parse("2026-12-08T12:00:00Z");
const rate = { rate: 95.66, rate_date: "2026-12-04" };
const make = (id, barcode, quantity, price, extra = {}) => ({
  product: { id, barcode, country: "SE", quantity, unit: "ml", ...extra.product },
  display: { id: "obs-" + id, product_id: id, store_country: "SE", currency: "SEK",
    price, price_type: "regular", price_basis: "package", is_current: true,
    confirmed_at: "2026-12-08T09:00:00Z", ...extra.display }
});
test("visible ranking uses numeric price per litre, not price per package", () => {
  const small = make("small", "5000112636833", 500, 10);
  const large = make("large", "5000112636864", 1500, 15);
  const zero = make("zero", "5000112636840", 500, 1);
  const winner = bestVisibleCola([small, large, zero], rate, "Original", "SE", now);
  assert.equal(winner.product.id, "large");
  assert.equal(winner.compared, 2);
  assert.equal(bestVisibleCola([small, zero], rate, "Zero", "SE", now).product.id, "zero");
  assert.equal(bestVisibleCola([small], rate, "Original", "NO", now), null);
});
test("ranking excludes membership, multi-buy, stale, sample and uncertain rows", () => {
  const good = make("good", "5000112636833", 500, 10);
  for (const extra of [
    { display: { membership_required: true } },
    { display: { min_packages: 2 } },
    { display: { is_sample: true } },
    { display: { confirmed_at: "2026-10-01T00:00:00Z" } },
    { display: { currency: "NOK" } },
    { product: { package_uncertain: true } },
  ]) {
    const bad = make("bad", "5000112636864", 1500, 1, extra);
    assert.equal(bestVisibleCola([good, bad], rate, "Original", "SE", now).product.id, "good");
  }
});
test("quick-add blocks ambiguous products and conditioned prices", () => {
  const vm = make("one", "5000112636833", 500, 10);
  for (const extra of [
    { product: { country: "NO" } }, { product: { sold_by_weight: true } },
    { product: { is_variant_group: true } }, { product: { package_uncertain: true } },
    { display: { min_packages: 2 } }, { display: { membership_required: true } },
    { display: { conditions: "Kun med kupong" } }, { display: { product_id: "different" } },
  ]) assert.equal(quickAddProduct({ product: { ...vm.product, ...extra.product },
    display: { ...vm.display, ...extra.display } }, now), null);
  assert.equal(quickAddProduct(vm, now)?.id, "one");
  assert.equal(quickAddProduct({ ...vm, display: { ...vm.display, price_type: "offer" } }, now), null);
  assert.equal(quickAddProduct(vm, Date.parse("2027-02-01")), null);
});

test("verified shared tray ranks for both variants but cannot be quick-added", () => {
  const tray = make("6b163deedafcbdf2cbc2162a", "", 7920, 79.95, {
    product: { is_variant_group: true },
    display: { price_type: "offer", source: "store_offers", store_name: "Nordby Supermarket",
      location_verified: true, min_packages: 1, max_packages: 5, valid_until: "2026-12-13",
      raw: JSON.stringify({ name: "Coca-Cola / Cola-Cola Zero Sugar",
        description: "24x0,33 liter, Retro", valid_until: "2026-12-13" }) }
  });
  const bottle = make("bottle", "5000112636833", 500, 12);
  for (const variant of ["Original", "Zero"]) {
    assert.equal(bestVisibleCola([bottle, tray], rate, variant, "SE", now)?.shared, true);
  }
  assert.equal(quickAddProduct(tray, now), null);
  for (const patch of [{ location_verified: false }, { raw: "{}" }, { max_packages: 4 }]) {
    assert.equal(bestVisibleCola([bottle, { ...tray, display: { ...tray.display, ...patch } }],
      rate, "Original", "SE", now)?.product.id, "bottle");
  }
});

test("dense search cards require confirmed comparable ordinary prices on both sides", () => {
  const side = { available: true, product: { id: "one" }, unitValue: 25,
    unit: "kg", amountText: "10,00 kr", conditions: [], dateLine: "Kontrollert 9. des." };
  const pair = { tone: "confirmed", unit: "kg", diffText: "Lavere per kg", no: side, se: { ...side, product: { id: "two" } } };
  assert.equal(Boolean(compactPair({ pair })), true);
  for (const patch of [
    { priceTypeLine: "Kampanjepris" }, { priceNotice: "Veiledende" },
    { conditions: ["Pant kommer i tillegg"] }, { dateLine: "Til og med 13. des." },
    { product: { sold_by_weight: true } }, { product: { is_variant_group: true } },
    { product: { is_sample: true } }, { amountText: null }, { unit: "l" }
  ]) assert.equal(Boolean(compactPair({ pair: { ...pair, se: { ...pair.se, ...patch } } })), false);
  assert.equal(Boolean(compactPair({ pair, offerText: "Flerkjøp" })), false);
  assert.equal(Boolean(compactPair({ pair: { ...pair, tone: "guided" } })), false);
});


test("Monster group retains reviewed 4-pack but never ranks conditioned prices",()=>{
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
  }
];
 const views=products.map(p=>({product:p,display:{id:p.id+"-obs",product_id:p.id,store_country:"SE",currency:"SEK",price:p.pack_count===4?64.5:21.5,price_type:"regular",price_basis:"package",is_current:true,confirmed_at:"2026-12-08T09:00:00Z"}}));
 assert.equal(bestVisibleCola(views,rate,"Monster Ultra White","SE",now).count,4);
 assert.equal(bestVisibleCola(views.map(v=>({...v,display:{...v.display,conditions:"Pant eller andre vilkår"}})),rate,"Monster Ultra White","SE",now),null);
});


test("grouped drink amounts use the original sale currency and volume",()=>{
 const vm=make("large","5000112636864",1500,15);
 const winner=bestVisibleCola([vm],rate,"Original","SE",now);
 assert.deepEqual(visibleDrinkAmounts(winner),{currency:"SEK",pack:15,perLitre:10});
 assert.equal(visibleDrinkAmounts({...winner,qty:2}),null);
 assert.equal(visibleDrinkAmounts(null),null);
});
