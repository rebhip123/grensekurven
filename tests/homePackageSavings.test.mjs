import test from "node:test";
import assert from "node:assert/strict";
import { packageSaving, rankedPackageCards, homePackageQuality, featuredPackageCards } from "../src/lib/homePackageSavings.js";

function card(noQty=6, seQty=12, noNok=95, seNok=76) {
  const side=(country, quantity, nok)=>{
    const product={id:country, country, quantity, unit:"l"};
    const obs={id:country+"-obs", product_id:country, store_country:country,
      currency:country==="NO"?"NOK":"SEK", is_current:true, price_basis:"package",
      price_type:"regular"};
    const price={obs,nok,freshness:{key:"fresh"}};
    return {product,base:price,primary:price};
  };
  return {match:{status:"approved"}, pair:{suitable:true}, price:{status:"confirmed",
    saving:{kr:noNok/noQty-seNok/seQty,unit:"l"}}, noSide:side("NO",noQty,noNok),
    seSide:side("SE",seQty,seNok)};
}
test("actual equal quantity: two Norwegian packs against one Swedish pack",()=>{
  assert.deepEqual(packageSaving(card()),{kr:114,noPackages:2,sePackages:1,quantity:12,unit:"l"});
  assert.equal(packageSaving(card(6,6,95,76)).kr,19);
  assert.equal(packageSaving(card(6,7,95,76)),null);
  assert.equal(packageSaving(card(6,3,95,20)),null);
});
test("whole-purchase kroner ranking does not mutate original ordering",()=>{
  const small=card(1,1,80,20), large=card();
  const input=[small,large];
  assert.equal(rankedPackageCards(input)[0].card,large);
  assert.equal(input[0],small);
});
test("unsafe, stale, conditional or mismatched prices never enter package ranking",()=>{
  for (const patch of [
    c=>c.price.status="guided",c=>c.match.status="pending",c=>c.pair.suitable=false,
    c=>c.seSide.product.sold_by_weight=true,c=>c.seSide.product.is_variant_group=true,
    c=>c.seSide.product.package_uncertain=true,c=>c.seSide.product.is_sample=true,
    c=>c.seSide.base.obs.price_basis="unit",c=>c.seSide.base.obs.price_type="multiprice",
    c=>c.seSide.base.obs.membership_required=true,c=>c.seSide.base.obs.min_packages=2,
    c=>c.seSide.base.obs.max_packages=1,c=>c.seSide.base.obs.conditions="medlemskap",
    c=>c.seSide.base.obs.price_type="offer",c=>c.seSide.base.obs.is_current=false,
    c=>c.seSide.base.freshness.key="missing",c=>c.seSide.primary={obs:{id:"different"}},
    c=>c.noSide.base.obs.currency="SEK",c=>c.noSide.base.obs.is_demo=true,
    c=>c.seSide.base.obs.product_id="other",c=>c.noSide.product.unit="kg"
  ]) {const c=card();patch(c);assert.equal(packageSaving(c),null);}
});
test("valid unconditional offer and refundable deposit flag retain their original price basis",()=>{
  const c=card();c.seSide.base.obs.price_type="offer";c.seSide.base.validUntil="2026-12-20";
  c.seSide.base.obs.deposit_extra=true;assert.equal(packageSaving(c).kr,114);
});

test("reviewed materially different meat pairs never rank as package savings",()=>{
  for (const [no,se] of [
    ["6b129f85b287aeae9caaf91b","6af154576e8a94c2739bbe1a"],
    ["6b129f85b287aeae9caaf91b","6af15455262933aa958af545"],
    ["6b129f4ebea9e04792c1a944","6af15455262933aa958af546"]
  ]) {
    const c=card();
    c.noSide.product.id=no;
    c.noSide.base.obs.product_id=no;
    c.seSide.product.id=se;
    c.seSide.base.obs.product_id=se;
    assert.equal(packageSaving(c),null);
  }
});

test("whole-quantity promotion refuses known can versus bottle packaging",()=>{
 const c=card(.33,6.6,22,70);c.noSide.product.variant_description="0,33 l boks";c.seSide.product.variant_description="20 flaskor";
 assert.equal(packageSaving(c),null);
});

test("featured savings prioritize documented identical packaging then comparable equal quantities",()=>{
 const exact=card(1,1,40,30);
 for(const side of [exact.noSide,exact.seSide])Object.assign(side.product,{unit:"kg",quantity:1,barcode:"same",brand:"Same",package_label:"1 kg"});
 exact.price.saving.unit="kg";
 exact.pair={suitable:true,kind:"identical",mismatch:false,derived:{sameGtin:true,sameBrand:true,samePackage:true},differences:[]};
 const equal=structuredClone(exact);
 equal.pair.kind="similar";equal.pair.derived.sameGtin=false;
 equal.seSide.product.barcode="other";equal.noSide.base.nok=90;
 const bulk=structuredClone(equal);bulk.seSide.product.quantity=2;
 assert.equal(homePackageQuality(exact),0);
 assert.equal(homePackageQuality(equal),1);
 assert.equal(homePackageQuality(bulk),2);
 assert.deepEqual(featuredPackageCards([bulk,equal,exact]).map(r=>r.card),[exact,equal,bulk]);
 for(const patch of [
  c=>c.pair.mismatch=true,
  c=>c.seSide.product.pack_count=2,
  c=>c.pair.differences=["Fettinnhold 14 % mot 12 %"],
  c=>{c.noSide.product.name="Fersk kylling";c.seSide.product.name="Fryst kylling";}
 ]){const c=structuredClone(exact);patch(c);assert.notEqual(homePackageQuality(c),0);}
});
test("equal litre volumes alone do not establish comparable container identity",()=>{
 const c=card(1.5,1.5,40,20);
 assert.equal(homePackageQuality(c),2);
 c.noSide.product.variant_description="1,5 l flaske";
 c.seSide.product.variant_description="1,5 l flaska";
 assert.equal(homePackageQuality(c),1);
 c.seSide.product.variant_description="bokser";
 assert.equal(homePackageQuality(c),2);
 assert.equal(featuredPackageCards([c]).length,0);
});
