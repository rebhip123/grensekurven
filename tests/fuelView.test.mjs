import test from "node:test";
import assert from "node:assert/strict";
import { nationalPrice, nationalEstimate, localPrices, orderLocal, sourceInfo, observedLabel } from "../src/lib/fuelView.js";
const now = Date.parse("2026-12-12T12:00:00Z");
const rate = { rate: 96, rate_date: "2026-12-11", currency: "SEK" };
const no = { country:"NO",fuel:"bensin95",currency:"NOK",price:22,is_average:true,source:"ssb",price_date:"2026-10-31" };
const se = { country:"SE",fuel:"bensin95",currency:"SEK",price:17,is_average:true,source:"eu_weekly_oil_bulletin",price_date:"2026-12-07" };
const local = { ...se, is_average:false, source:"Brukerrapportert – godkjent for visning", station_or_area:"Stasjon A", price_date:"2026-12-12T10:00:00Z" };
test("national price is not replaced by a newer local report", () => {
  assert.equal(nationalPrice([local,se],"SE","bensin95",now),se);
  assert.equal(nationalPrice([{...se,currency:"NOK"}],"SE","bensin95",now),null);
});
test("monthly stats older than 30 days remain explicitly estimated; SEK per 100", () => {
  const estimate = nationalEstimate(no,se,rate,40,now);
  assert.equal(estimate.estimated,true);
  assert.equal(estimate.noCost,880);
  assert.ok(Math.abs(estimate.seCost-652.8)<1e-8);
  assert.ok(Math.abs(estimate.difference-227.2)<1e-8);
});
test("missing rate, invalid liters, old averages and wrong fuels cannot produce estimate", () => {
  for (const args of [[no,se,null,40],[no,se,rate,0],[no,se,rate,201],[{...no,price_date:"2026-08-31"},se,rate,40],[no,{...se,price_date:"2026-11-01"},rate,40],[no,{...se,fuel:"diesel"},rate,40],[no,{...se,price_date:"2027-01-01"},rate,40]]) assert.equal(nationalEstimate(...args,now),null);
});
test("local prices keep newest observation per station and hide older than 7 days", () => {
  const old = {...local,station_or_area:"stasjon  a",price_date:"2026-12-11T00:00:00Z",price:15};
  const stale = {...local,station_or_area:"Stasjon B",price_date:"2026-12-08T00:00:00Z"};
  const expired = {...local,station_or_area:"Stasjon C",price_date:"2026-12-01T00:00:00Z"};
  const rows = localPrices([se,old,stale,expired,local],"bensin95","all",now);
  assert.equal(rows.length,2);
  assert.equal(rows[0].price,17);
  assert.equal(rows[0].recent,true);
  assert.equal(rows[1].recent,false);
  assert.equal(observedLabel(rows[0],now),"2 t siden");
});
test("fresh rows rank in NOK only with usable fresh rate", () => {
  const a={...local,price:18,recent:true};
  const b={...local,country:"NO",currency:"NOK",price:17.5,price_date:"2026-12-12T09:00:00Z",recent:true};
  assert.equal(orderLocal([b,a],rate,now)[0],a);
  assert.equal(orderLocal([b,a],null,now)[0],a);
});
test("source attribution does not assume a manual price is official", () => {
  assert.equal(sourceInfo({...no,source:"manual"}).label,"manual");
  assert.equal(sourceInfo(no).label,"SSB");
});
