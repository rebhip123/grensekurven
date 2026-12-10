import test from "node:test";
import assert from "node:assert/strict";
import { visibleGroceryGroups } from "../src/lib/groceryGroupView.js";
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
