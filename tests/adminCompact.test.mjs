import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../src/pages/AdminPanel.jsx",import.meta.url),"utf8");
test("admin offers free sources only, preserves controls and collapses logs",()=>{
 assert.doesNotMatch(s,/invoke\("(importPrimat|syncKassalapp)"/);
 for(const fn of ["fetchExchangeRate","syncAllPrices","importSwedishOffers","importNorwegianPrices","previewMmeSources"])assert.ok(s.includes('invoke("'+fn+'"'));
 assert.ok(s.includes("<FuelSyncPreview />"));
 assert.ok(s.includes("<FuelPriceAdmin />"));
 assert.ok(s.includes("<details"));
 assert.ok(s.includes("</details>"));
});
test("unresolved matches cannot be approved in the admin UI",()=>{
 assert.ok(s.includes("Products.get(id)"));
 assert.ok(s.includes("!canApprove(m)"));
 assert.ok(s.includes('decision === "approved" && !canApprove(match)'));
 assert.ok(s.includes("Produkt ikke tilgjengelig"));
});
