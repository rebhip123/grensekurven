import test from "node:test";
import assert from "node:assert/strict";
import { productDifferences, storageLabel } from "../src/lib/productDifferences.js";

// Kortet skal vise det som skiller varene, men aldri gjette. Bare opplysninger
// som står i varens egne tekster gir en merkelapp.

const no = (over) => ({
  name: "Kjøttdeig Storfe",
  brand: "Gilde",
  country: "NO",
  variant_description: "",
  ...over,
});
const se = (over) => ({
  name: "Nötfärs 12%",
  brand: "Coop",
  country: "SE",
  variant_description: "",
  ...over,
});

test("økologisk på bare norsk side vises som forskjell", () => {
  const ut = productDifferences(
    no({ variant_description: "Kjøp Kjøttdeig Storfe. Økol. 14% u/salt&vann 400g Gilde" }),
    se({}),
  );
  assert.equal(ut.length, 1);
  assert.equal(ut[0].key, "okologisk");
  assert.match(ut[0].tekst, /Norsk er økologisk/);
});

test("økologisk på begge sider er ingen forskjell", () => {
  const ut = productDifferences(
    no({ variant_description: "Økologisk 400 g" }),
    se({ variant_description: "Ekologisk 500 g" }),
  );
  assert.deepEqual(ut, []);
});

test("fryst mot fersk vises når begge sider dokumenterer det", () => {
  const ut = productDifferences(
    no({ variant_description: "Fryst 2 kg" }),
    se({ variant_description: "Färsk 1 kg" }),
  );
  assert.equal(ut.length, 1);
  assert.equal(ut[0].key, "tilstand");
  assert.match(ut[0].tekst, /Norsk er fryst, svensk er fersk/);
});

test("ukjent tilstand gir ingen forskjell", () => {
  const ut = productDifferences(
    no({ variant_description: "Fryst 2 kg" }),
    se({ variant_description: "1 kg" }),
  );
  assert.deepEqual(ut, []);
});

test("bearbeiding vises bare når begge sider oppgir form", () => {
  const begge = productDifferences(
    no({ variant_description: "Strimlet 600 g" }),
    se({ variant_description: "Skivad 300 g" }),
  );
  assert.equal(begge.length, 1);
  assert.equal(begge[0].key, "bearbeiding");
  assert.match(begge[0].tekst, /Norsk er strimlet, svensk er skivet/);

  const bareEn = productDifferences(
    no({ variant_description: "Strimlet 600 g" }),
    se({ variant_description: "300 g" }),
  );
  assert.deepEqual(bareEn, []);
});

test("samme bearbeiding er ingen forskjell", () => {
  const ut = productDifferences(
    no({ variant_description: "Strimlet 600 g" }),
    se({ variant_description: "Strimlad 300 g" }),
  );
  assert.deepEqual(ut, []);
});

test("flere forskjeller listes hver for seg", () => {
  const ut = productDifferences(
    no({ name: "Bacon", variant_description: "Røkt saltet fryst 100 g" }),
    se({ name: "Bacon", variant_description: "Färsk skivad 1 kg" }),
  );
  assert.equal(ut.length, 2);
  assert.deepEqual(
    ut.map((f) => f.key),
    ["tilstand", "bearbeiding"],
  );
});

test("bearbeiding som bare er oppgitt på én side blir ikke en forskjell", () => {
  const ut = productDifferences(
    no({ name: "Bacon", variant_description: "Røkt saltet 100 g" }),
    se({ name: "Bacon", variant_description: "1 kg" }),
  );
  assert.deepEqual(ut, []);
});

test("tomme produkter gir ingen forskjeller", () => {
  assert.deepEqual(productDifferences(null, null), []);
  assert.deepEqual(productDifferences(no({}), se({})), []);
});
const reviewedNO={id:"6b1301d63863486ed422eb8d",country:"NO",name:"Saktevoksende kyllingfilet",brand:"Eng Fugl",quantity:1100,unit:"g"};
const reviewedSE={id:"6add04183bc06e0c9aca4f19",country:"SE",name:"Kycklingfile",brand:"Lindströms",quantity:900,unit:"g",barcode:"7350004661824"};
test("reviewed chicken differences visible even with empty variant description",()=>{
 assert.deepEqual(productDifferences(reviewedNO,reviewedSE),[{key:"tilstand",tekst:"Norsk er fersk, svensk er fryst"}]);
 assert.deepEqual(productDifferences(reviewedNO,{...reviewedSE,id:"6ae0305b1fc35792e80085c2",name:"Kycklingfilé 100%",quantity:1800,barcode:"7350004662647"}),[{key:"tilstand",tekst:"Norsk er fersk, svensk er fryst"}]);
});
test("reviewed warning not transferred to changed or unrelated product",()=>{
 for(const patch of [{id:"other"},{quantity:800},{barcode:"other"},{variant_description:"Endret variant"},{is_demo:true}])
  assert.deepEqual(productDifferences(reviewedNO,{...reviewedSE,...patch}),[]);
});
test("reviewed salt versus grill flavour appears on card",()=>{
 const a={id:"6b1301d1946859b37afcd73b",country:"NO",name:"Potetgull Rifla salt",brand:"Maarud",quantity:370,unit:"g",barcode:"7050122106152"};
 const b={id:"6add04310d48451d913300d2",country:"SE",name:"Grillchips",brand:"GARANT",quantity:250,unit:"g",barcode:"7311043008216"};
 assert.deepEqual(productDifferences(a,b),[{key:"smak",tekst:"Ulik smak: salt mot grillkrydder"}]);
 assert.deepEqual(productDifferences(a,{...b,name:"Saltchips"}),[]);
});

test("documented fresh and frozen labels work in both languages",()=>{
 for(const name of ["Fersk kyllingfilet","Färska kycklingfiléer","Ferske fileter"])
  assert.equal(storageLabel({name}),"Fersk");
 for(const name of ["Fryst kycklingfilé","Frosne kyllingfileter","Djupfryst fisk","Frosset kjøtt"])
  assert.equal(storageLabel({name}),"Frossen");
 assert.equal(storageLabel({name:"Kyllingfilet",package_label:"900 g frossen"}),"Frossen");
});
test("unknown, contradictory and thawed states are not guessed",()=>{
 for(const name of ["Kycklingfilé","Fersk eller fryst","Opptint, tidligere fryst","Färsk, upptinad","Ferskfrosset kjøtt"])
  assert.equal(storageLabel({name}),null);
 assert.equal(storageLabel({name:"Fersk fisk",is_variant_group:true}),null);
 assert.equal(storageLabel({name:"Fryst fisk",is_demo:true}),null);
});
test("existing reviewed storage identities stay tied to exact products",()=>{
 assert.equal(storageLabel(reviewedNO),"Fersk");
 assert.equal(storageLabel(reviewedSE),"Frossen");
 assert.equal(storageLabel({...reviewedSE,quantity:800}),null);
 assert.equal(storageLabel({...reviewedNO,variant_description:"Endret variant"}),null);
});
