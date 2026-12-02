import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Dataskyens tilgangsregler er sikkerhetskritiske og kan ikke leses fra
// frontend. Denne testen kontrollerer derfor selve regeldefinisjonen: at en
// vanlig bruker bare når egne rader, og at ingen regel er åpen.
const OWNER = "{{user.id}}";

function entity(name) {
  const raw = readFileSync(`base44/entities/${name}.jsonc`, "utf8");
  return JSON.parse(raw.replace(/^\s*\/\/.*$/gm, ""));
}

function ownBranches(rule) {
  if (!rule || typeof rule !== "object") return [];
  if ("created_by_id" in rule) return [rule.created_by_id];
  const branches = Array.isArray(rule.$or) ? rule.$or : [];
  return branches.flatMap((branch) => ownBranches(branch));
}

function isAdminOnly(rule) {
  return rule?.user_condition?.role === "admin";
}

for (const name of ["ShoppingLists", "ShoppingListItems"]) {
  test(`${name}: bare eieren (eller admin) kan lese, endre og slette`, () => {
    const { rls } = entity(name);
    for (const operation of name === "ShoppingListItems" ? ["read"] : ["read", "update", "delete"]) {
      const rule = rls?.[operation];
      assert.ok(rule, `${name}.${operation} mangler regler`);
      assert.notDeepEqual(rule, {}, `${name}.${operation} er åpen for alle`);
      assert.ok(
        ownBranches(rule).includes(OWNER),
        `${name}.${operation} må være begrenset til eier`,
      );
      assert.ok(
        (rule.$or || []).some((branch) => isAdminOnly(branch)),
        `${name}.${operation} må beholde admin-grenen`,
      );
    }
  });

  test(`${name}: nye rader kan bare opprettes på seg selv`, () => {
    const { rls } = entity(name);
    if (name === "ShoppingListItems") {
      for (const op of ["create", "update", "delete"]) assert.deepEqual(rls[op], { user_condition: { role: "admin" } });
      return;
    }
    assert.equal(
      rls?.create?.created_by_id,
      OWNER,
      `${name}.create må binde raden til innlogget bruker`,
    );
  });
}

test("privat norsk pris ligger bare på brukerens egen handlelistevare", () => {
  const items = entity("ShoppingListItems");
  assert.ok(items.properties.personal_no_price);
  const products = entity("Products");
  assert.equal(
    products.properties.personal_no_price,
    undefined,
    "privat pris skal aldri havne på den delte produktmassen",
  );
});