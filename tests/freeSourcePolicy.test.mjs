import test from "node:test";
import assert from "node:assert/strict";
import {sourceAllowed,blockedSource} from "../base44/shared/freeSourcePolicy.js";
import {readFileSync} from "node:fs";
test("no paid or unapproved website provider enabled",()=>{for(const source of ["primat","kassalapp","meny","store_offers","constructor","__proto__",undefined])assert.equal(sourceAllowed(source),false);assert.equal(blockedSource().status,"disabled_policy");});
test("all existing paid source routes disabled without requests",()=>{for(const name of ["importPrimat","syncKassalapp","previewMmeSources"]){const s=readFileSync("base44/functions/"+name+"/entry.ts","utf8");assert.ok(s.includes("disabled_policy"));assert.doesNotMatch(s,/syncPrimatQueries|syncKassalappQuery|await previewMmeSources|fetch\(/);}});
test("website imports gated on server before request body",()=>{for(const [name,source] of [["importNorwegianPrices","meny"],["importSwedishOffers","store_offers"]]){const s=readFileSync("base44/functions/"+name+"/entry.ts","utf8");const i=s.indexOf('sourceAllowed("'+source+'")');assert.ok(i>=0&&i<s.indexOf("await req.json"));}});
