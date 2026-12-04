import test from "node:test";
import assert from "node:assert/strict";
import { productDifferences } from "../src/lib/productDifferences.js";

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