import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
test("home keeps search first and retains all principal sections",()=>{
  const home=read("src/pages/Home.jsx");
  const ordered=['role="search"','aria-label="Kategorier"','<HomeListCard summary={listSummary}','<BorderShoppingLinks />','<HomeComparisons onListChange={refreshListSummary}','id="ukens-tilbud"'];
  let previous=-1;
  for(const needle of ordered){const i=home.indexOf(needle);assert.ok(i>previous,needle);previous=i;}
  for(const route of ["/sok","/handleliste","/drivstoff"])assert.ok(home.includes(route));
});
test("navigation preserves all destinations and safe-area spacing",()=>{
 const layout=read("src/components/Layout.jsx");
 for(const label of ["Hjem","Matvarer","Drivstoff","Handleliste"])assert.ok(layout.includes('label: "'+label+'"'));
 assert.match(layout,/aria-label="Hovedmeny"/);
 assert.match(layout,/safe-area-inset-bottom/g);
 assert.match(layout,/min-h-\[64px\]/);
 assert.match(layout,/focus-visible:ring-inset/);
});


test("production entry points do not expose fixture previews",()=>{
 for(const path of ["src/pages/Home.jsx","src/pages/Search.jsx","base44/functions/searchProducts/entry.ts"]){
 assert.doesNotMatch(read(path),/TestFixturePanel|fixture_preview|fixtureCatalog|TESTMILJØ/i,path);
 }
});
