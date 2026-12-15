import test from "node:test";
import assert from "node:assert/strict";
import {referenceCredit} from "../src/lib/imageAttribution.js";
import {referenceImageFor} from "../src/lib/referenceImages.js";
test("Wikimedia reference retains its own source and license",()=>{
 const p={id:"6adcd49ad03ba28fbf3783eb",country:"SE",name:"Smördeg Fryst",brand:"ICA",quantity:400,unit:"g",package_label:"400 g",barcode:"7318690094562",image_url:""};
 const image=referenceImageFor(p);
 assert.ok(image);
 const c=referenceCredit(image);
 assert.equal(c.sourceLabel,"Wikimedia Commons");
 assert.equal(c.sourceUrl,image.source);
 assert.equal(c.license,"CC0 1.0");
 assert.equal(c.licenseUrl,image.licenseUrl);
});
test("Open Food Facts inferred from host only; other sources not falsely labelled",()=>{
 assert.equal(referenceCredit({source:"https://world.openfoodfacts.org/product/1"}).sourceLabel,"Open Food Facts");
 assert.equal(referenceCredit({source:"https://notopenfoodfacts.org/image"}).sourceLabel,"Bildekilde");
 assert.equal(referenceCredit({source:"https://commons.wikimedia.org/wiki/File:Example.jpg"}).sourceLabel,"Wikimedia Commons");
});
test("unverified uploaded photo has no invented source or license links",()=>{
 const p={id:"6b12fe88225cb4fb8a65d04f",name:"Combiotik 2 Tillskottsnäring Pulver EKO",brand:"HiPP",country:"SE",quantity:600,unit:"g",package_label:"600 g",pack_count:1,image_url:""};
 const image=referenceImageFor(p);
 assert.ok(image);
 const c=referenceCredit(image);
 assert.equal(c.sourceLabel,null);
 assert.equal(c.sourceUrl,null);
 assert.equal(c.licenseUrl,null);
 assert.match(c.license,/må bekreftes/);
 assert.equal(referenceCredit({source:"javascript:alert(1)",licenseUrl:"http://example.org"}).sourceUrl,null);
 assert.equal(referenceCredit(null),null);
});
