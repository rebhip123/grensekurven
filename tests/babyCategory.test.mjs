import test from "node:test";
import assert from "node:assert/strict";
import {categoryFor,productMatchesQuery} from "../base44/shared/catalogPolicy.js";
import {productIconGroup} from "../src/lib/productIcon.js";
test("baby category takes priority over dairy and meal categories",()=>{for(const name of ["Morsmelkerstatning 1","NAN Pro 2 pulver","NAN2","HiPP Combiotik 2","Libero Touch 5 byxblöja","Pampers bleier 4","Barnmat kyckling","Babygrøt havre","Våtservetter"])assert.equal(categoryFor({name}),"baby",name)});
test("regular food is not classified as baby products",()=>{for(const name of ["Banan","Melk","Kyllingfilet","Bacon","Jarlsberg"])assert.notEqual(categoryFor({name}),"baby",name)});
test("baby searches find documented Swedish product terms",()=>{assert.equal(productMatchesQuery({name:"Barnmat kyckling"},"barnemat"),true);assert.equal(productMatchesQuery({name:"Våtservetter"},"våtservietter"),true);assert.equal(productIconGroup({name:"Libero Touch 5 byxblöja"}),"baby")});

test("baby search includes English wipes and distinguishes pants from generic diapers",()=>{
 for(const name of ["Libero Baby Wipes 64 st","Pampers Baby Wipes","Våtservett 50 st"]) {assert.equal(categoryFor({name}),"baby",name);assert.equal(productMatchesQuery({name},"våtservietter"),true,name)}
 for(const name of ["Libero Touch 4 byxblöja","Libero Touch 4 buksebleie","Pampers Pants 4"]) {assert.equal(categoryFor({name}),"baby",name);assert.equal(productMatchesQuery({name},"buksebleier"),true,name)}
 assert.equal(productMatchesQuery({name:"Libero Touch 4 öppen blöja"},"buksebleier"),false);
 assert.equal(productMatchesQuery({name:"Libero Touch 4 byxblöja"},"bleier"),true);
});
