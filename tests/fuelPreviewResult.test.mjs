import test from "node:test";
import assert from "node:assert/strict";
import {checkFuelPreview} from "../src/lib/fuelPreviewResult.js";
const plan=["NO","SE"].flatMap(country=>["bensin95","diesel"].map(fuel=>({action:"unchanged",row:{country,fuel,currency:country==="NO"?"NOK":"SEK",price:20,price_date:"2026-12-07",is_average:true}})));
const result={status:"ok",mode:"preview",created:[],plan};
test("accepts complete read-only result",()=>assert.equal(checkFuelPreview(result),result));
test("blank response, malformed result, apply response and duplicate rows cannot show success",()=>{
for(const data of [null,"",{}, {...result,mode:"apply"},{...result,created:[{id:"1"}]},{...result,plan:plan.slice(1)},{...result,plan:[plan[0],plan[0],...plan.slice(2)]}])assert.throws(()=>checkFuelPreview(data));
});
test("review status remains explicit",()=>{const r={...result,status:"review_required",plan:[{...plan[0],action:"review_revision"},...plan.slice(1)]};assert.equal(checkFuelPreview(r).status,"review_required");assert.throws(()=>checkFuelPreview({...r,status:"ok"}))});
