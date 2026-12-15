import test from "node:test";
import assert from "node:assert/strict";
import { visibleGroceryGroups, equivalentPackageSaving, groupPriceDirection, groupSearchHref } from "../src/lib/groceryGroupView.js";
const cards=Object.freeze([
 {key:"mince",title:"Kjøttdeig",category:"Kjøtt",aliases:["nötfärs"],result:{percent:30}},
 {key:"bacon",title:"Bacon",category:"Kjøtt",result:{percent:61}},
 {key:"feta",title:"Fetaost",category:"Meieri",result:{percent:65}},
 {key:"missing",title:"Havregryn",category:"Tørrvarer",result:{percent:null}},
 {key:"expensive",title:"Smør",category:"Meieri",result:{percent:-5}},
]);
const keys=rows=>rows.map(r=>r.key);
test("savings sort keeps missing comparisons last and never mutates catalogue",()=>{
 assert.deepEqual(keys(visibleGroceryGroups(cards)),["feta","bacon","mince","expensive","missing"]);
 assert.deepEqual(keys(cards),["mince","bacon","feta","missing","expensive"]);
});
test("category and accent-tolerant search filter whole groups without changing winners",()=>{
 assert.deepEqual(keys(visibleGroceryGroups(cards,{query:"notfars",category:"Kjøtt"})),["mince"]);
 assert.deepEqual(keys(visibleGroceryGroups(cards,{query:"kjottdeig",category:"Meieri"})),[]);
 assert.deepEqual(keys(visibleGroceryGroups(cards,{query:"   " })),keys(visibleGroceryGroups(cards)));
 assert.equal(visibleGroceryGroups(cards,{query:"feta"})[0],cards[2]);
});
test("name sorting and no-results state support all group categories",()=>{
 assert.deepEqual(keys(visibleGroceryGroups(cards,{sort:"name"})),["bacon","feta","missing","mince","expensive"]);
 assert.deepEqual(keys(visibleGroceryGroups(cards,{query:"karbonadedeig"})),[]);
 assert.deepEqual(keys(visibleGroceryGroups(null)),[]);
});

const group=(no,seNok,quantity,unit="kg",patch={})=>({
 no:unit==="l"?{unitPrice:no,depositKnown:true}:{kg:no},
 se:{product:{id:"se",country:"SE",quantity,unit},obs:{price_basis:"package"},depositKnown:true},
 seNok,percent:Math.round((no-seNok)/no*100),unit,...patch
});
test("direction filters preserve unknown and near equal as separate categories",()=>{
 assert.deepEqual(keys(visibleGroceryGroups(cards,{direction:"norway"})),["expensive"]);
 assert.deepEqual(keys(visibleGroceryGroups(cards,{direction:"unknown"})),["missing"]);
 assert.deepEqual(keys(visibleGroceryGroups(cards,{direction:"sweden",category:"Kjøtt"})),["bacon","mince"]);
 assert.equal(groupPriceDirection({percent:0}),"similar");
});
test("equivalent quantity estimate uses kg and litres without forcing same package size",()=>{
 assert.deepEqual(equivalentPackageSaving(group(195.6,76.6,0.5)),{kr:59.5,quantity:0.5,unit:"kg"});
 const g=group(15.82,6.38,12,"l");
 assert.ok(Math.abs(equivalentPackageSaving(g).kr-113.28)<1e-8);
 const m=group(200,100,0.5);
 assert.equal(equivalentPackageSaving({...m,se:{...m.se,product:{...m.se.product,quantity:500,unit:"g"}}}).kr,50);
});
test("missing percent, unclear pant, loose weight or unknown package cannot rank in kroner",()=>{
 const g=group(200,100,1);
 for(const patch of [{sold_by_weight:true},{package_uncertain:true},{quantity:0},{unit:"stk"},{is_variant_group:true}])
  assert.equal(equivalentPackageSaving({...g,se:{...g.se,product:{...g.se.product,...patch}}}),null);
 assert.equal(equivalentPackageSaving({...g,percent:null}),null);
 assert.equal(equivalentPackageSaving({...g,se:{...g.se,obs:{price_basis:"unit"}}}),null);
 const d=group(20,10,12,"l");
 assert.equal(equivalentPackageSaving({...d,no:{...d.no,depositKnown:false}}),null);
});
test("kroner sort ranks high-value multipack ahead of small high-percent item",()=>{
 const rows=[{key:"tiny",title:"A",result:group(100,10,0.1)},{key:"large",title:"B",result:group(20,10,12,"l")},{key:"unknown",title:"C",result:{percent:null}}];
 assert.deepEqual(keys(visibleGroceryGroups(rows,{sort:"package"})),["large","tiny","unknown"]);
 assert.deepEqual(keys(visibleGroceryGroups(rows)),["tiny","large","unknown"]);
});

test("catalogue group shortcut preserves the search text without copying store or country filters",()=>{
 for(const query of ["kjøttdeig","Tärnat bacon","Pepsi Max & Cola","  kaffe  ","a".repeat(100)]){
  const url=new URL(groupSearchHref(query),"https://example.invalid");
  assert.equal(url.pathname,"/sammenligninger");
  assert.equal(url.searchParams.get("visning"),"grupper");
  assert.equal(url.searchParams.get("gruppesok"),query.trim().slice(0,80));
  assert.equal([...url.searchParams].length,2);
 }
 assert.equal(groupSearchHref(" "),"/sammenligninger?visning=grupper");
});
