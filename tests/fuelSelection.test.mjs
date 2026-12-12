import test from "node:test";
import assert from "node:assert/strict";
import {fuelSelection,fuelSelectionFromSearch,fuelSelectionPath,readFuelSelection,saveFuelSelection,clearFuelSelections} from "../src/lib/fuelSelection.js";
test("transfer selected fuel and litres in both directions, rejecting bad input",()=>{
  const selected={fuel:"diesel",liters:41.5};
  assert.deepEqual(fuelSelectionFromSearch(fuelSelectionPath("/handleliste",selected).split("?")[1]),selected);
  assert.equal(fuelSelectionPath("/drivstoff",selected),"/drivstoff?fuel=diesel&liters=41.5");
  for(const [fuel,liters] of [["diesel",0],["diesel",201],["diesel","4x"],["diesel",true],["diesel","1e2"],["unknown",40]])assert.equal(fuelSelection(fuel,liters),null);
  assert.equal(fuelSelectionFromSearch("?fuel=diesel&fuel=bensin95&liters=40"),null);
  assert.equal(fuelSelectionPath("https://example.org",selected),null);
});
test("one device-scoped selection per account, replaced rather than duplicated, removable and cleared on logout",()=>{
  const map=new Map([["other","keep"]]);
  globalThis.localStorage={get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  assert.equal(saveFuelSelection(null,{fuel:"diesel",liters:40}),false);
  assert.equal(saveFuelSelection("a",{fuel:"diesel",liters:40}),true);
  assert.equal(readFuelSelection("b"),null);
  assert.equal(saveFuelSelection("a",{fuel:"bensin95",liters:50}),true);
  assert.deepEqual(readFuelSelection("a"),{fuel:"bensin95",liters:50});
  saveFuelSelection("a",null);
  assert.equal(readFuelSelection("a"),null);
  saveFuelSelection("b",{fuel:"diesel",liters:60});
  clearFuelSelections();
  assert.deepEqual([...map.keys()],["other"]);
  delete globalThis.localStorage;
  assert.equal(readFuelSelection("a"),null);
  assert.equal(saveFuelSelection("a",{fuel:"diesel",liters:40}),false);
});

test("saved fuel survives a tab restart and migrates old tab-only selections",()=>{
  function storage(map){return {get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
  const device=new Map(),tab=new Map([["grensekurven-fuel:a",JSON.stringify({fuel:"diesel",liters:55})]]);
  globalThis.localStorage=storage(device);globalThis.sessionStorage=storage(tab);
  assert.deepEqual(readFuelSelection("a"),{fuel:"diesel",liters:55});
  assert.equal(tab.size,0);
  globalThis.sessionStorage=storage(new Map());
  assert.deepEqual(readFuelSelection("a"),{fuel:"diesel",liters:55});
  clearFuelSelections();assert.equal(readFuelSelection("a"),null);
  delete globalThis.localStorage;delete globalThis.sessionStorage;
});
