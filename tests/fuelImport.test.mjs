import test from "node:test";
import assert from "node:assert/strict";
import { parseSsb, fetchSsb, swedishRows, planImport, monthEnd, parseSwedishD1Csv } from "../base44/shared/fuelImport.js";
const now=Date.parse("2026-12-12T12:00:00Z");
// Synthetic response, not actual SSB prices. Time is deliberately first.
const fixture={class:"dataset",id:["Tid","PetroleumProd","ContentsCode"],size:[2,2,1],
  dimension:{Tid:{category:{index:{"2026M09":0,"2026M10":1}}},
    PetroleumProd:{category:{index:{"035":0,"031":1}}},
    ContentsCode:{category:{index:{Priser:0}}}},value:[19,20,21,22]};
test("SSB maps dimension order, product codes and month-end correctly",()=>{
  const rows=parseSsb(fixture,now);
  assert.deepEqual(rows.map(r=>[r.fuel,r.price,r.price_date,r.currency]),[
    ["bensin95",22,"2026-10-31","NOK"],["diesel",21,"2026-10-31","NOK"]]);
  assert.equal(monthEnd("2024M02"),"2024-02-29");
});
test("reject missing latest values, old month, wrong series and invalid units of magnitude",()=>{
  for(const input of [{...fixture,value:[19,20,null,22]},{...fixture,value:[19,20,21000,22]},
    {...fixture,dimension:{...fixture.dimension,ContentsCode:{category:{index:{Other:0}}}}}])
    assert.throws(()=>parseSsb(input,now));
  assert.throws(()=>parseSsb(fixture,Date.parse("2027-03-01")));
});
test("SSB fetch uses explicit source and fails closed on HTTP error",async()=>{
  const rows=await fetchSsb(async url=>{
    assert.equal(url.hostname,"data.ssb.no");
    assert.equal(url.searchParams.get("valueCodes[PetroleumProd]"),"031,035");
    return {ok:true,json:async()=>fixture};
  },now);
  assert.equal(rows.length,2);
  await assert.rejects(fetchSsb(async()=>({ok:false,status:503}),now));
});
const input={source:"eu_weekly_oil_bulletin",currency:"SEK",unit:"liter",taxes_included:true,
  price_date:"2026-12-07",bensin95:17,diesel:19};
test("Swedish staging rejects EUR, wrong unit, tax-exclusive data and invalid week",()=>{
  assert.equal(swedishRows(input,now).length,2);
  for(const invalid of [{currency:"EUR"},{unit:"1000l"},{taxes_included:false},{price_date:"2026-12-08"},{price_date:"2026-11-02"},{diesel:null}])
    assert.throws(()=>swedishRows({...input,...invalid},now));
});
test("import is idempotent, never edits local reports, and flags revisions",()=>{
  const rows=parseSsb(fixture,now);
  const [row]=rows;
  assert.equal(planImport(rows,[{...row,is_average:false}],now)[0].action,"create");
  assert.equal(planImport(rows,[row],now)[0].action,"unchanged");
  assert.equal(planImport(rows,[{...row,price:20}],now)[0].action,"review_revision");
  assert.equal(planImport(rows,[{...row,price_date:"2026-11-30"}],now)[0].action,"skip_older");
  assert.equal(planImport(rows,[row,row],now)[0].action,"review_duplicate");
  assert.throws(()=>planImport([row,row],[],now));
  assert.throws(()=>planImport([{...row,is_average:false}],[],now));
});

const d1Header="country_code,country_name,week,in_eu,euro95_eur_l,diesel_eur_l,currency,eur_rate,eur_rate_date,euro95_local_l,diesel_local_l";
const d1Row="SE,Sweden,2026-12-07,true,1.600,1.800,SEK,11.0,2026-12-07,17.600,19.800";
const d1Older="SE,Sweden,2026-11-30,true,1.500,1.700,SEK,11.0,2026-11-30,16.500,18.700";
test("D1 CSV selects newest Swedish week, checks SEK values and retains intermediary source",()=>{
  const rows=parseSwedishD1Csv([d1Header,d1Row,d1Older,"# Source: test fixture"].join("\n"),now);
  assert.deepEqual(rows.map(r=>[r.price,r.source,r.price_date]),[[17.6,"eu_bulletin_via_fuel_prices_eu","2026-12-07"],[19.8,"eu_bulletin_via_fuel_prices_eu","2026-12-07"]]);
  assert.equal(planImport(rows,[],now)[0].action,"create");
  assert.equal(planImport(rows,[{...rows[0],source:"eu_weekly_oil_bulletin"}],now)[0].action,"review_source_conflict");
});
test("D1 CSV fails closed for conflicting, future, incomplete, stale or inconsistent input",()=>{
  const invalid=[
    [d1Header,d1Row,d1Row],
    [d1Header,d1Row.replace("SEK","EUR")],
    [d1Header,d1Row.replace("19.800","19800")],
    [d1Header,d1Row.replace("17.600","")],
    [d1Header,d1Row.replace("2026-12-07","2026-12-14")],
    [d1Header,d1Row.replace("SE,Sweden","DK,Denmark")],
    [d1Header,d1Row.replace("2026-12-07,17.600","2026-12-08,17.600")],
    [d1Header,d1Row.replaceAll("2026-12-07","2026-11-02")]
  ];
  for(const lines of invalid)assert.throws(()=>parseSwedishD1Csv(lines.join("\n"),now));
});

test("preflight rejects stale and wrong-period rows and same-period incoming cross-source duplicates",()=>{
  const no=parseSsb(fixture,now)[0];
  const se=swedishRows(input,now)[0];
  for(const row of [{...no,price_date:"2026-10-30"},{...no,price_date:"2026-08-31"},{...se,price_date:"2026-12-08"},{...se,price_date:"2026-11-02"}])
    assert.throws(()=>planImport([row],[],now));
  assert.throws(()=>planImport([se,{...se,source:"eu_bulletin_via_fuel_prices_eu"}],[],now));
  assert.equal(planImport([se],[{...se,source:"other_verified_source",price_date:"2026-12-14"}],now)[0].action,"skip_older");
});
