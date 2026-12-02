import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");

test("fuel report entity blocks direct creation by ordinary users", () => {
  const schema = JSON.parse(read("base44/entities/FuelReports.jsonc"));
  for (const action of ["read", "create", "update", "delete"]) {
    assert.deepEqual(schema.rls[action], { user_condition: { role: "admin" } });
  }
  const submit = read("base44/functions/submitFuelReport/entry.ts");
  const auth = submit.indexOf("if (!user)");
  const validate = submit.indexOf("validateReport(body)");
  const write = submit.indexOf("asServiceRole.entities.FuelReports.create(");
  assert.ok(auth >= 0 && validate > auth && write > validate);
  const fields = submit.slice(write, submit.indexOf("});", write));
  assert.match(fields, /status: "pending"/);
  assert.match(fields, /created_by_id: user.id/);
  assert.doesNotMatch(fields, /status: body\./);
});

for (const name of ["integrationStatus", "searchProducts", "topSavings", "submitFuelReport"]) {
  test(name + " does not return raw internal errors", () => {
    const source = read("base44/functions/" + name + "/entry.ts");
    assert.doesNotMatch(source, /Response\.json\(\{\s*error:\s*error\.message/);
  });
}

test("integration status requires admin before reading secrets; returns booleans", () => {
  const source = read("base44/functions/integrationStatus/entry.ts");
  assert.ok(source.indexOf('user.role !== "admin"') >= 0);
  assert.ok(source.indexOf('secrets.get("PRIMAT_API_KEY")') > source.indexOf('user.role !== "admin"'));
  assert.match(source, /primatKey = !!\(k && k\.trim\(\)\)/);
  assert.match(source, /primat_key: primatKey/);
  assert.match(source, /kassalapp: !!getKassalKey\(\)/);
});
