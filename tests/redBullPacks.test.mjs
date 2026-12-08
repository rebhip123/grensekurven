import test from "node:test";
import assert from "node:assert/strict";
import { colaPack, colaOptions, colaGroups, redBullFilter } from "../src/lib/colaPacks.js";
import { bestVisibleCola } from "../src/lib/mobileCards.js";
const now = Date.parse("2026-12-08T12:00:00Z");
const rate = { rate: 95.66, rate_date: "2026-12-04" };
const pack = (id, barcode, count, country = "SE") => ({ id, barcode, country,
  name: "Red Bull Energidrikk", brand: "Red Bull", quantity: count * 250, unit: "ml", pack_count: count });
const one = pack("one","9002490240356",1,"NO");
const four = pack("four","09002490241384",4,"NO");
const tray = pack("tray","9002490215705",24);
const obs = (p, price, patch={}) => ({ id:p.id+"-obs", product_id:p.id, store_country:p.country,
  currency:p.country==="SE"?"SEK":"NOK", price, price_type:"regular", price_basis:"package",
  is_current:true, confirmed_at:"2026-12-07", ...patch });
test("Red Bull GTIN variants and total volume are checked, leading zeros accepted",()=>{
  for(const p of [one,four,tray,pack("short","00000090433917",1,"NO")]){
    assert.equal(colaPack(p).variant,"Red Bull Original");
    assert.equal(colaPack(p).total,p.quantity);
    assert.ok(redBullFilter.barcode.$in.includes(p.barcode));
  }
  for(const patch of [{name:"Red Bull Sugarfree"}, {name:"Red Bull Yellow Edition"},
    {variant_description:"Zero"}, {quantity:250}, {pack_count:1}, {is_variant_group:true},
    {package_uncertain:true}, {barcode:"9002490240370"}])
    assert.equal(colaPack({...tray,...patch}),null);
});
test("Red Bull ranking uses whole sale units and never mixes Coca-Cola or Pepsi",()=>{
  const cola = {id:"cola",barcode:"5000112636833",quantity:500,unit:"ml",country:"SE"};
  const products=[one,four,tray,cola];
  const prices=[obs(one,25),obs(four,65),obs(tray,350),obs(cola,1)];
  const rows=colaOptions(products,prices,rate,"Red Bull Original","Alle",6000,now);
  assert.equal(rows.length,3);
  assert.equal(rows.find(r=>r.product.id==="four").qty,6);
  assert.equal(rows.find(r=>r.product.id==="tray").qty,1);
  assert.equal(bestVisibleCola(products.map((product,i)=>({product,display:prices[i]})),rate,"Red Bull Original","SE",now).product.id,"tray");
  assert.deepEqual(colaGroups(products.map(product=>({product}))).map(g=>g.variant),["Red Bull Original","Original"]);
});
test("Red Bull cannot use expired, member, conditioned or unconfirmed prices",()=>{
  for(const patch of [{price_type:"offer",valid_until:"2026-12-07"},
    {membership_required:true},{conditions:"Kupong"},{confirmed_at:"2026-10-01"},{is_sample:true}])
    assert.equal(colaOptions([tray],[obs(tray,1,patch)],rate,"Red Bull Original","Alle",1,now).length,0);
});
