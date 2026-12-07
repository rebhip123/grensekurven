import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source = await readFile(new URL("../base44/functions/fetchProductImages/entry.ts", import.meta.url), "utf8");
const sdk = "import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';";
assert.equal(source.split(sdk).length, 2);
const {default: handler} = await import("data:text/javascript;base64," + Buffer.from(source.replace(sdk, "const createClientFromRequest = req => req.client;")).toString("base64"));
for (const [name, me, expected] of [
  ["anonymous", async () => null, 401],
  ["SDK unauthorized", async () => { throw Object.assign(new Error("unauthorized"), {status:401}); }, 401],
  ["regular user", async () => ({role:"user"}), 403],
  ["admin", async () => ({role:"admin"}), 500],
]) {
  test(name, async () => {
    let bodyReads = 0, privilegedReads = 0;
    const response = await handler({
      client: {auth:{me}, get asServiceRole(){privilegedReads++;throw new Error("mock stop before any database access");}},
      async json(){bodyReads++;return {};}
    });
    assert.equal(response.status, expected);
    assert.equal(bodyReads, name === "admin" ? 1 : 0);
    assert.equal(privilegedReads, name === "admin" ? 1 : 0);
  });
}
