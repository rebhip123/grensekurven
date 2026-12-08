import test from "node:test";
import assert from "node:assert/strict";
import {compactNokText,compactUnitNok} from "../src/lib/compactPriceDisplay.js";
test("round NOK only for compact display, explicit approximate label",()=>{
 assert.equal(compactNokText("48,90 kr"),"ca. 49 kr");
 assert.equal(compactNokText("ca. 38,28 kr"),"ca. 38 kr");
 assert.equal(compactNokText("36,50 NOK"),"ca. 37 NOK");
 assert.equal(compactNokText("1\u00a0234,56 kr"),"ca. "+(1235).toLocaleString("nb-NO")+" kr");
});
test("never round original SEK, conditional text or a missing price",()=>{
 for(const t of ["39,95 SEK","2 for 39,95 kr","39,95 kr totalt","–","Ukjent",null])assert.equal(compactNokText(t),t);
});
test("retain cents on litre and small unit prices",()=>{
 assert.equal(compactUnitNok(9.67,"l",true),"ca. 9,67 kr/l");
 assert.equal(compactUnitNok(12.49,"l",true),"ca. 12,49 kr/l");
 assert.equal(compactUnitNok(195.6,"kg"),"ca. 196 kr/kg");
 assert.equal(compactNokText("0,99 kr"),"0,99 kr");
});
