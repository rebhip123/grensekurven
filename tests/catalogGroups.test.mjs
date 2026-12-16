import test from "node:test";
import assert from "node:assert/strict";
import { catalogGroups } from "../src/lib/catalogGroups.js";
import { groupQuickAdd } from "../src/lib/groupQuickAdd.js";

const now=new Date("2026-12-16T12:00:00Z");
const rate={rate:95.6,rate_date:"2026-12-16",source:"norges-bank"};
const make=(id,quantity,barcode,extra={})=>({product:{id,country:"SE",name:"Nötfärs 12% Sverige",brand:"Garant",quantity,unit:"g",barcode,...extra}});
const large=make("6b027754a7fa3e51522231f8",800,"7340083498893");
const small=make("6af93cb41ba29b59790f283e",300,"7340045504143");
const unrelated=make("unreviewed",500,"unreviewed");
const obs=(vm,id,price,store_id="store-a",extra={})=>({id,product_id:vm.product.id,store_id,store_country:"SE",currency:"SEK",price,price_basis:"package",price_type:"regular",is_current:true,confirmed_at:"2026-12-16T10:00:00Z",...extra});
const prices=[obs(small,"a",45),obs(large,"b",80)];
test("reviewed matching groups select cheapest per kg, keep all visible rows and original order",()=>{
 const groups=catalogGroups([unrelated,small,large],prices,rate,"SE","",now);
 assert.equal(groups.length,2);
 assert.equal(groups[0].items[0].product.id,unrelated.product.id);
 const group=groups[1];
 assert.equal(group.kind,"reviewed");
 assert.equal(group.title,"Kjøttdeig av storfe");
 assert.equal(group.winner.product.id,large.product.id);
 assert.equal(group.winner.kg,100);
 assert.deepEqual(group.items.map(v=>v.product.id),[small.product.id,large.product.id]);
 assert.equal(groupQuickAdd(group.winner,now)?.productId,large.product.id);
});
test("selected store, purchase conditions, stale prices and changed identity are respected",()=>{
 const differentStore=obs(small,"cheap-other",3,"store-b");
 const sameNamed=[obs(large,"first",80,"store-a",{store_name:"Kjede"}),obs(small,"second",15,"store-b",{store_name:"Kjede"}),obs(small,"different",1,"store-c",{store_name:"Annen"})];
 assert.equal(catalogGroups([small,large],sameNamed,rate,"SE",{id:"store-a",name:"Kjede"},now)[0].winner.obs.id,"second");
 assert.equal(catalogGroups([small,large],[...prices,differentStore],rate,"SE","store-a",now)[0].winner.product.id,large.product.id);
 for(const extra of [{membership_required:true},{conditions:"Kun kupong"},{min_packages:2},{confirmed_at:"2026-11-01T00:00:00Z"},{is_demo:true}]){
  const group=catalogGroups([small,large],[obs(small,"conditional",1,"store-a",extra),prices[1]],rate,"SE","store-a",now)[0];
  assert.equal(group.winner.product.id,large.product.id);
  assert.equal(group.items.length,2);
 }
 const changed={product:{...small.product,quantity:500}};
 for (const rows of [[changed,large],[unrelated,large]]){
  assert.equal(catalogGroups(rows,prices,rate,"SE","",now).every(g=>g.kind==="item"),true);
 }
 assert.equal(catalogGroups([small,large],[],rate,"SE","",now).length,2);
 assert.equal(catalogGroups([small],prices,rate,"SE","",now).length,1);
});
