import test from "node:test";
import assert from "node:assert/strict";
import {previewRenewal} from "../src/lib/priceRenewalPreview.js";
const now=Date.parse("2026-12-15T12:00:00Z");
const url="https://example.invalid/product/1";
const plain={price_type:"regular",price_basis:"package",membership_required:false,deposit_extra:false,min_packages:1,max_packages:null,conditions:""};
const fixture=()=>({
 product:{id:"p",country:"SE",barcode:"7300206530008",quantity:500,unit:"g",pack_count:1},
 store:{id:"s",country:"SE",channel:"online",source:"fixture",external_store_id:"store-1"},
 previous:{...plain,id:"o",product_id:"p",store_id:"s",store_country:"SE",currency:"SEK",source:"fixture",source_url:url,channel:"online",is_current:true,price:70,confirmed_at:"2026-12-10T08:00:00Z"},
 evidence:{...plain,product_id:"p",previous_observation_id:"o",store_id:"s",external_store_id:"store-1",store_country:"SE",currency:"SEK",source:"fixture",source_url:url,channel:"online",price:65,barcode:"7300206530008",quantity:500,unit:"g",pack_count:1,observed_at:"2026-12-15T09:00:00Z",evidence_reference:"synthetic-test-only"},
 reviewedScopes:[{source:"fixture",storeId:"s",externalStoreId:"store-1",productId:"p",url,host:"example.invalid",permissionReference:"synthetic-test-only",reviewedAt:"2026-12-10"}]
});
test("default denied, explicit synthetic scope gives a non-writing review candidate",()=>{
 const f=fixture(),before=JSON.stringify(f);
 assert.equal(previewRenewal({...f,reviewedScopes:undefined},now).reason,"scope_not_reviewed");
 const r=previewRenewal(f,now);
 assert.equal(r.status,"review_candidate");assert.equal(r.automaticWrite,false);assert.equal(r.candidatePrice,65);
 assert.equal(JSON.stringify(f),before);
});
test("identity and scope changes blocked",()=>{
 for(const patch of [{barcode:"7300205389003"},{barcode:"7300206530009"},{quantity:1000},{pack_count:2},{unit:"kg"},{external_store_id:"another"},{store_id:"other"},{source_url:"https://evil.invalid/"},{previous_observation_id:"old"},{channel:"store"},{currency:"NOK"}]){
  const f=fixture();Object.assign(f.evidence,patch);assert.equal(previewRenewal(f,now).status,"blocked",JSON.stringify(patch));
 }
});
test("missing terms and conditional or anomalous prices blocked",()=>{
 for(const patch of [{membership_required:undefined},{membership_required:true},{deposit_extra:true},{min_packages:2},{max_packages:1},{conditions:"app"},{price_type:"offer"},{price_basis:"unit"},{price:0},{price:Infinity},{price:15}]){
  const f=fixture();Object.assign(f.evidence,patch);assert.equal(previewRenewal(f,now).status,"blocked",JSON.stringify(patch));
 }
});
test("timestamps must be fresh new evidence rather than retrieval time or future date",()=>{
 for(const patch of [{observed_at:"2026-12-16"},{observed_at:"2026-12-10T08:00:00Z"},{observed_at:"2026-12-12"},{observed_at:null,fetched_at:"2026-12-15T11:00:00Z"},{evidence_reference:""}]){
  const f=fixture();Object.assign(f.evidence,patch);assert.equal(previewRenewal(f,now).status,"blocked");
 }
});
test("no rights reference or ambiguous scope cannot enable a candidate",()=>{
 for(const patch of [{permissionReference:""},{host:"evil.invalid"},{reviewedAt:"2026-12-16"}]){
  const f=fixture();Object.assign(f.reviewedScopes[0],patch);assert.equal(previewRenewal(f,now).reason,"scope_not_reviewed");
 }
 const f=fixture();f.reviewedScopes.push({...f.reviewedScopes[0]});assert.equal(previewRenewal(f,now).reason,"scope_not_reviewed");
});
