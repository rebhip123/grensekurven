import test from "node:test";
import assert from "node:assert/strict";
import { referenceImageFor, compactPhotoSides } from "../src/lib/referenceImages.js";
import { productImageChoice } from "../src/lib/productIllustration.js";

// Exact identity subset of reviewed icon-only product records from 15 Dec 2026.
const groups = {
  potatoGratin: [
    ["6b163df0f3832bbe70fd341f","Potetgrateng","Längta",2.0,"kg","2 kg","Längta, 2 kg (maks 2 stk)","",false,"","SE"],
    ["6b03c95443a0f2fbf0762c33","Potetgrateng","Längta",2.0,"kg","2 kg","Längta, 2 kg","",false,"","SE"],
    ["6af15458e97fffe652df51fd","Potetgrateng","Längta",2.0,"kg","2 kg","Längta, 2 kg (maks 2 stk)","",false,"","SE"],
    ["6ae819d3cb35504ae6bd1964","Potetgrateng","Längta",800.0,"g","800 g","Längta, 800 g","",false,"","SE"],
    ["6addf2a70bac1ab660d132c1","Potetgrateng","Längta",800.0,"g","800 g","Längta, 800 g","",false,"","SE"],
    ["6addf2a56417dd3d0c799482","Potetgrateng","Längta",800.0,"g","800 g","Längta, 800 g","",false,"","SE"],
    ["6addf2a3d060b75c12a50724","Potetgrateng","Längta",2.0,"kg","2 kg","Längta, 2 kg","",false,"","SE"],
  ],
  wingsServing: [
    ["6b1336e96dc01c0ad3273a05","Økologiske kyllingvinger","Hovelsrud",290.0,"g","ca. 290 g","","",false,1.0,"NO"],
    ["6b1336e8f2709edfb53113bf","Grillet kyllingvingemiks","Ytterøy",1000.0,"g","1 kg","","",false,1.0,"NO"],
    ["6b1336e787f35220c1764f69","Kyllingvinger grillet","Ytterøy",900.0,"g","900 g","","",false,1.0,"NO"],
    ["6b03c9531e0c3518a474a8c9","Partyvinger","Kronfågel",1.5,"kg","1,5 kg","Kronfågel, fryst, 1,5 kg (maks 2 stk)","",false,"","SE"],
    ["6ae819d936e32d785efb1fb3","Partyvinger","Kronfågel",1.5,"kg","1,5 kg","Kronfågel, fryst, 1,5 kg","",false,"","SE"],
    ["6addf2a3d060b75c12a50726","Partyvinger","Kronfågel",1.5,"kg","1,5 kg","Kronfågel, fryst, 1,5 kg","",false,"","SE"],
  ],
  nuggetsServing: [
    ["6b1336e905a0ed33d38aa5bf","Kyllingnuggets XXL","REMA 1000",900.0,"g","900 g","","",false,1.0,"NO"],
    ["6ae819d48d75b325268034cf","Kyllingnuggets","Kronfågel",2.5,"kg","2,5 kg","Kronfågel, fryst, 2,5 kg (maks 2 stk)","",false,"","SE"],
    ["6addf2a3d060b75c12a50727","Kyllingnuggets","Kronfågel",2.5,"kg","2,5 kg","Kronfågel, fryst, 2,5 kg","",false,"","SE"],
  ],
  hamburgerPatties: [
    ["6b129cb5db099757738796c0","Frosne hamburgere","Vår Laveste Pris",1000.0,"g","10 × 100 g","81 % storfekjøtt, fryst","",false,"","NO"],
    ["6b0d03b49da4133af3668187","Angusburger","Lindströms",1130.0,"g","10 x 113 g","Lindströms, 10 x 113 g, fryst","",false,"","SE"],
    ["6b03c95443a0f2fbf0762c35","Hamburgere","Tulip",1800.0,"g","20 x 90 g","Tulip, 20 x 90 g, fryst","",false,"","SE"],
    ["6b03c95443a0f2fbf0762c31","Angusburgere","Lindströms",1130.0,"g","10 x 113 g","Lindströms, 10 x 113 g, fryst (maks 2 stk)","",false,"","SE"],
    ["6ae819d936e32d785efb1fb0","Angusburgere","Lindströms",1130.0,"g","10 x 113 g","Lindströms, 10 x 113 g, fryst","",false,"","SE"],
    ["6adedebcee969ed94ad33062","Hamburgere","Tulip",1800.0,"g","20x90 g","Tulip, fryst, 20x90 g","",false,"","SE"],
  ],
  tortillaChips: [
    ["6af002e4938fc5b93f2134e9","Tortillachips ost","Xtra",450.0,"g","450 g","","7340191141414",false,"","SE"],
    ["6add04310d48451d913300d5","Tortillachips Havssalt","Garant",200.0,"g","200 g","","7340083468070",false,"","SE"],
    ["6add04310d48451d913300d4","Tortillachips Chili","Garant",200.0,"g","200 g","","7340083467523",false,"","SE"],
    ["6add04310d48451d913300d3","Tortillachips Ost","Garant",200.0,"g","200 g","","7340083467516",false,"","SE"],
    ["6add03cda702c50eac13d64c","Tortillachips 450 g","",450.0,"g","450 g","","",false,"","NO"],
  ],
};
const expected = {"potatoGratin":{"source":"https://commons.wikimedia.org/wiki/File:Gratin-Dauphinois.jpg","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Gratin-Dauphinois.jpg/330px-Gratin-Dauphinois.jpg","license":"Public domain (PD-self)"},"wingsServing":{"source":"https://commons.wikimedia.org/wiki/File:Home-made_chicken_wings.jpg","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Home-made_chicken_wings.jpg/330px-Home-made_chicken_wings.jpg","license":"CC BY-SA 4.0"},"nuggetsServing":{"source":"https://commons.wikimedia.org/wiki/File:02023_0279_Chicken_nuggets.jpg","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/02023_0279_Chicken_nuggets.jpg/330px-02023_0279_Chicken_nuggets.jpg","license":"CC0 1.0"},"hamburgerPatties":{"source":"https://commons.wikimedia.org/wiki/File:Pre-formed_hamburger.JPG","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Pre-formed_hamburger.JPG/330px-Pre-formed_hamburger.JPG","license":"CC BY-SA 3.0"},"tortillaChips":{"source":"https://commons.wikimedia.org/wiki/File:Tortilla_chips.JPG","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Tortilla_chips.JPG/330px-Tortilla_chips.JPG","license":"CC BY-SA 3.0"}};

const fields = ["id","name","brand","quantity","unit","package_label","variant_description","barcode","sold_by_weight","pack_count","country"];
const fixture = row => Object.freeze({...Object.fromEntries(fields.map((field,i)=>[field,row[i]])), image_url:""});
for (const [key,rows] of Object.entries(groups)) {
  test(key + ": reviewed product identities resolve to the attributed generic photo", () => {
    for (const row of rows) {
      const p = fixture(row);
      const ref = referenceImageFor(p);
      assert.ok(ref, p.id);
      assert.equal(ref.url,expected[key].url);
      assert.equal(ref.source,expected[key].source);
      assert.equal(ref.license,expected[key].license);
      assert.ok(ref.credit && ref.licenseUrl && ref.label.includes("pakning"));
      assert.equal(ref.exactPackage, undefined);
      for (const patch of [
        {id:"unreviewed"}, {country:p.country==="SE"?"NO":"SE"},
        {name:"other type"}, {brand:"different brand"}, {quantity:p.quantity+1},
        {unit:"other"}, {package_label:"wrong pack"}, {variant_description:"changed"},
        {barcode:"1234567890000"}, {sold_by_weight:!p.sold_by_weight}, {pack_count:999},
        {is_demo:true},{is_sample:true},{is_variant_group:true},{package_uncertain:true},
        {image_url:"https://example.org/own.jpg"},
      ]) assert.equal(referenceImageFor({...p,...patch}),null, p.id+" "+JSON.stringify(patch));
    }
  });
}
test("27 distinct image references never replace an existing product photo or compact comparison photo", () => {
  const fixtures=Object.values(groups).flat().map(fixture);
  assert.equal(fixtures.length,27);
  assert.equal(new Set(fixtures.map(p=>p.id)).size,27);
  for (const p of fixtures) {
    const own={...p,image_url:"https://example.org/own.jpg"};
    assert.equal(referenceImageFor(own),null);
    assert.deepEqual(productImageChoice(own),{kind:"photo",url:own.image_url});
    const refSide={product:p}, actualSide={product:own};
    assert.deepEqual(compactPhotoSides(refSide,actualSide),[actualSide]);
    assert.equal(p.image_url,"");
  }
});
