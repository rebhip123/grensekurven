import test from "node:test";
import assert from "node:assert/strict";
import {finnKandidater} from "../base44/shared/matching/kandidater.js";
const pair=(a,b,options={})=>finnKandidater({norsk:{id:"n",name:a,country:"NO",quantity:330,unit:"ml",...options.no},svenske:[{id:"s",name:b,country:"SE",quantity:330,unit:"ml",...options.se}]}).forslag;
test("Zero vs generic Cola requires review, Original vs Zero is rejected",()=>{
 assert.equal(pair("Coca-Cola Zero","Läsk",{se:{brand:"Coca-Cola"}})[0]?.relasjon,"usikker");
 assert.equal(pair("Coca-Cola Zero","Coca-Cola Original").length,0);
 assert.equal(pair("Coca-Cola Zero","Coca-Cola Zero")[0]?.relasjon,"tilsvarende");
});
test("caffeine-free vs unspecified caffeine is uncertain",()=>{
 assert.equal(pair("Coca-Cola Zero Koffeinfri","Coca-Cola Zero")[0]?.relasjon,"usikker");
});
test("unknown sugar content with differing barcodes is uncertain",()=>{
 assert.equal(pair("Coca-Cola","Läsk",{no:{barcode:"12345678"},se:{barcode:"87654321",brand:"Coca-Cola"}})[0]?.relasjon,"usikker");
});
test("garlic butter vs chimichurri is not a match",()=>{
 assert.equal(pair("Hvitløkssmør","Kryddsmör Chimichurri",{no:{unit:"g"},se:{unit:"g"}}).length,0);
});
test("chicken in pieces vs unspecified cut is uncertain",()=>{
 assert.equal(pair("Kyllingfilet","Kycklingfilé i bit",{no:{unit:"g"},se:{unit:"g"}})[0]?.relasjon,"usikker");
});
