import test from "node:test";
import assert from "node:assert/strict";
import { pickFuelPrice, fuelPairView } from "../src/lib/fuelView.js";
import { FUEL_USER_REPORT_SOURCE } from "../src/lib/pricing.js";
const now=Date.parse("2026-12-16T12:00:00Z");
const day=86400000, hour=3600000;
const date=age=>new Date(now-age*day).toISOString();
const row=(country,price,extra={})=>({country,fuel:"bensin95",price,currency:country==="SE"?"SEK":"NOK",price_date:date(0),is_average:true,source:"test_source",...extra});
const no=row("NO",24),se=row("SE",18),rate={rate:95.1,rate_date:"2026-12-16"};
const view=(rows=[no,se],fx=rate,liters=1,t=now)=>fuelPairView(rows,"bensin95",fx,liters,t);
test("newest price is selected independently for each fuel and country",()=>{
 const older=row("SE",16,{price_date:date(5)});
 const wrong=row("SE",5,{currency:"NOK",price_date:new Date(now+hour).toISOString()});
 const diesel=row("SE",20,{fuel:"diesel"});
 assert.equal(pickFuelPrice([older,no,wrong,se,diesel],"SE","bensin95"),se);
 assert.equal(pickFuelPrice([older,no,wrong,se,diesel],"SE","diesel"),diesel);
 assert.equal(pickFuelPrice([no],"SE","bensin95"),null);
});
test("fuel card and tank use the same guarded numbers and average label",()=>{
 const unit=view(), tank=view([no,se],rate,40);
 assert.equal(unit.se.price,18);
 assert.equal(unit.se.currency,"SEK");
 assert.equal(unit.no.currency,"NOK");
 assert.equal(unit.se.nok,18*95.1/100);
 assert.equal(unit.se.scope,"Landsgjennomsnitt");
 assert.match(unit.scopeNote,/ikke lokale pumpepriser/);
 assert.equal(unit.comparison.basis.key,"confirmed");
 assert.ok(Math.abs(tank.comparison.difference-unit.comparison.difference*40)<1e-8);
 assert.match(unit.differenceText,/lavere i Sverige/);
 assert.equal(view([no,row("SE",30)]).differenceText.includes("dyrere"),true);
});
test("mixed local and national prices remain explicitly different in scope",()=>{
 const v=view([no,row("SE",18,{is_average:false,station_or_area:"Teststasjon",source:FUEL_USER_REPORT_SOURCE})]);
 assert.equal(v.se.scope,"Teststasjon");assert.equal(v.se.reported,true);
 assert.equal(v.mixedScope,true);assert.match(v.scopeNote,/Ulikt prisgrunnlag/);
});
test("old prices remain readable but never give a calculated difference",()=>{
 const v=view([no,row("SE",18,{price_date:date(31)})]);
 assert.equal(v.se.price,18);assert.equal(v.se.fresh.label,"Utdatert");
 assert.equal(v.differenceText,null);assert.match(v.missingNote,/utdatert/);
 const report=row("SE",18,{source:FUEL_USER_REPORT_SOURCE,is_average:false,price_date:new Date(now-49*hour).toISOString()});
 assert.equal(view([no,report]).se.fresh.label,"Utdatert");
 assert.equal(view([no,report]).differenceText,null);
});
test("guided price and currency are labeled and unusable currency only leaves original price",()=>{
 const guidedPrice=view([no,row("SE",18,{price_date:date(9)})]);
 assert.equal(guidedPrice.comparison.basis.key,"guided");assert.match(guidedPrice.guidedNote,/Veiledende/);
 const guidedRate=view([no,se],{rate:95.1,rate_date:"2026-12-07"});
 assert.equal(guidedRate.guard.key,"guided");assert.match(guidedRate.guidedNote,/valutakurs/i);
 const missing=view([no,se],null);
 assert.equal(missing.se.price,18);assert.equal(missing.se.nok,null);assert.equal(missing.differenceText,null);
 assert.match(missing.missingNote,/valutakurs/);
});
test("missing rows/currency and invalid quantity do not fabricate calculations",()=>{
 const missing=view([no]);assert.equal(missing.se.price,null);assert.equal(missing.differenceText,null);
 const legacy=view([no,row("SE",18,{currency:null})]);
 assert.equal(legacy.se.price,18);assert.equal(legacy.se.currency,null);assert.equal(legacy.se.nok,null);
 assert.equal(legacy.se.fresh.label,"Valuta mangler");assert.equal(legacy.differenceText,null);
 assert.equal(view([no,se],rate,0).differenceText,null);
 assert.equal(view([no,se],rate,0).missingNote,"Oppgi antall liter.");
});
