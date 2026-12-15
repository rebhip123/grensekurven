import test from "node:test";
import assert from "node:assert/strict";
import {homeDrinkContainer,homeDrinkPairAllowed} from "../src/lib/homeDrinkComparison.js";
test("reviewed Pepsi Max can vs existing 8-pack bottles is not promoted",()=>{
 const no={id:"6addd4150af6d1b60f868ff9",country:"NO",name:"Pepsi Max",brand:"Pepsi",quantity:.33,unit:"l",barcode:"7044610876290",variant_description:"Kjøp Pepsi Max. 0,33l boks hos MENY - 22,50 kr | MENY",pack_count:1};
 const se={id:"6b163df272ae8f61a58947e6",country:"SE",name:"Pepsi Max",quantity:12,unit:"l",variant_description:"8x1,5 liter"};
 assert.equal(homeDrinkContainer(no),"cans");assert.equal(homeDrinkContainer(se),"bottles");assert.equal(homeDrinkPairAllowed(no,se),false);
 assert.equal(homeDrinkPairAllowed({...no,variant_description:"1,5 l flaske"},se),true);
});
test("no inference from quantity, mixed descriptions, or missing data",()=>{
 assert.equal(homeDrinkContainer({name:"Cola",quantity:.33,unit:"l"}),null);
 assert.equal(homeDrinkContainer({name:"Cola boks eller flaske"}),null);
 assert.equal(homeDrinkPairAllowed({name:"Bacon"},{name:"Bacon"}),true);
 assert.equal(homeDrinkPairAllowed({name:"Cola boks"},{name:"Cola PET"}),false);
});
