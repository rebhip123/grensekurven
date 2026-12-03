import test from "node:test";
import assert from "node:assert/strict";
import { catalogueUnitPriceText } from "../src/lib/catalog.js";
const packageObs = (price, currency="NOK") => ({price,currency,price_basis:"package"});
const pack = (quantity,unit) => ({quantity,unit,country:"NO",package_uncertain:false});
test("corrected diapers and capsules get a derived price without mutating observation",()=>{
 const pampers=packageObs(89);
 assert.equal(catalogueUnitPriceText(pampers,pack(44,"stk")),"2,02 NOK/stk");
 assert.equal(catalogueUnitPriceText(packageObs(84),pack(22,"stk")),"3,82 NOK/stk");
 assert.equal(catalogueUnitPriceText(packageObs(63.9),pack(10,"stk")),"6,39 NOK/stk");
 assert.deepEqual(pampers,packageObs(89));
});
test("old piece price does not survive a corrected drink volume",()=>{
 const obs={...packageObs(45.95,"SEK"),unit_price:7.66,unit_price_unit:"st"};
 assert.equal(catalogueUnitPriceText(obs,pack(1980,"ml")),"23,21 SEK/l");
});
test("bundle price is divided once by purchase count and once by package quantity",()=>{
 assert.equal(catalogueUnitPriceText({price:60,currency:"SEK",price_basis:"bundle",min_packages:3},pack(500,"g")),"40 SEK/kg");
});
test("explicit unit price is not divided again and uncertain packages are not calculated",()=>{
 const obs={price:89.95,currency:"SEK",price_basis:"unit",unit_price_unit:"kg"};
 assert.equal(catalogueUnitPriceText(obs,pack(500,"g")),"89,95 SEK/kg");
 assert.equal(catalogueUnitPriceText(packageObs(89),{...pack(44,"stk"),package_uncertain:true}),null);
 assert.equal(catalogueUnitPriceText(packageObs(89),{...pack(44,"stk"),is_variant_group:true}),null);
 assert.equal(catalogueUnitPriceText(packageObs(89),{...pack(44,"stk"),sold_by_weight:true}),null);
 assert.equal(catalogueUnitPriceText(packageObs(89),pack(0,"stk")),null);
 assert.equal(catalogueUnitPriceText(null,pack(44,"stk")),null);
});
