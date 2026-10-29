import test from "node:test";
import assert from "node:assert/strict";
import {
  buildShoppingRows,
  savingTotals,
  swedishEstimate,
} from "../src/lib/shopping.js";
import { rateRow } from "./helpers.mjs";

const now = new Date().toISOString();

function observation({ country, product, store, price, ...extra }) {
  return {
    id: `obs-${store}`,
    product_id: product,
    store_id: store,
    store_name: country === "NO" ? "MENY (nettbutikk)" : "Coop",
    store_chain: country === "NO" ? "meny" : "coop",
    store_country: country,
    channel: country === "NO" ? "online" : "store",
    source: country === "NO" ? "meny" : "primat",
    price_type: "regular",
    price,
    currency: country === "NO" ? "NOK" : "SEK",
    is_current: true,
    confirmed_at: now,
    ...extra,
  };
}

// Syntetisk varepar med ferske priser og kurs 1:1 (Norges Bank-kurs per 100 SEK).
function pairRows({ no, se, items, rate = rateRow(100) }) {
  const products = {
    no_x: { id: "no_x", name: "Norsk vare", country: "NO", ...no.product },
    se_x: { id: "se_x", name: "Svensk vare", country: "SE", ...se.product },
  };
  const match = {
    id: "match",
    no_product_id: "no_x",
    se_product_id: "se_x",
    status: "approved",
  };
  const obsByProduct = {
    no_x: [observation({ country: "NO", product: "no_x", store: "meny", ...no.obs })],
    se_x: [observation({ country: "SE", product: "se_x", store: "coop", ...se.obs })],
  };
  return buildShoppingRows(
    items,
    products,
    obsByProduct,
    { no_x: match, se_x: match },
    rate,
  );
}

test("valg fra norsk side: prisforskjellen gjelder de valgte 400 grammene", () => {
  const list = pairRows({
    no: { product: { quantity: 400, unit: "g" }, obs: { price: 40 } },
    se: { product: { quantity: 500, unit: "g" }, obs: { price: 50 } },
    items: [{ id: "i1", product_id: "no_x", quantity: 1 }],
  });
  const [row] = list;
  assert.equal(row.selectedAmount.qty, 0.4);
  assert.equal(row.noReferenceCost, 40);
  assert.equal(row.seReferenceCost, 40);
  assert.equal(row.savingSame, 0);
  // Svensk prisoverslag er fortsatt én faktisk pakke.
  assert.equal(row.seCost, 50);
  assert.equal(swedishEstimate(list).estimate, 50);
  assert.match(row.extraNote, /500 g dekker 400 g/);
  assert.equal(row.noExtraNote, null);
  assert.equal(savingTotals(list).saving, 0);
});

test("eksplisitt ønsket mengde i liter styrer begge referansebeløpene", () => {
  const list = pairRows({
    no: { product: { quantity: 500, unit: "ml" }, obs: { price: 20 } },
    se: { product: { quantity: 1, unit: "l" }, obs: { price: 30 } },
    items: [
      {
        id: "i1",
        product_id: "se_x",
        quantity: 1,
        desired_quantity: 1.5,
        desired_unit: "l",
      },
    ],
  });
  const [row] = list;
  // 40 kr/l og 30 kr/l for de valgte 1,5 litrene.
  assert.equal(row.selectedAmount.unit, "l");
  assert.equal(row.selectedAmount.qty, 1.5);
  assert.equal(row.noReferenceCost, 60);
  assert.equal(row.seReferenceCost, 45);
  assert.equal(row.savingSame, 15);
  assert.equal(row.savingPct, 25);
  // Utlegg for hele pakker: 3 norske (1,5 l) og 2 svenske (2 l).
  assert.equal(row.noCost, 60);
  assert.equal(row.noExtraNote, null);
  assert.equal(row.seCost, 60);
  assert.equal(swedishEstimate(list).estimate, 60);
  assert.match(row.extraNote, /2 l dekker 1,5 l/);
  assert.match(row.extraNote, /500 ml ekstra/);
});

test("veievariable med pris per kg sammenlignes per kilogram", () => {
  const list = pairRows({
    no: {
      product: { quantity: 1, unit: "kg", sold_by_weight: true },
      obs: { price: 100, price_basis: "unit", unit_price_unit: "kg" },
    },
    se: {
      product: { quantity: 1, unit: "kg", sold_by_weight: true },
      obs: { price: 80, price_basis: "unit", unit_price_unit: "kg" },
    },
    items: [{ id: "i1", product_id: "no_x", quantity: 1 }],
  });
  const [row] = list;
  assert.equal(row.selectedAmount.qty, 1);
  assert.equal(row.noReferenceCost, 100);
  assert.equal(row.seReferenceCost, 80);
  assert.equal(row.savingSame, 20);
  assert.equal(row.noExtraNote, null);
  assert.equal(row.extraNote, null);
  assert.equal(savingTotals(list).saving, 20);
});

test("flerkjøp: valgt mengde er pakkene som faktisk kjøpes, og vilkåret vaktes", () => {
  const no = { product: { quantity: 400, unit: "g" }, obs: { price: 40 } };
  const se = {
    product: { quantity: 500, unit: "g" },
    obs: {
      price: 30,
      min_packages: 3,
      price_basis: "bundle",
      price_type: "multiprice",
    },
  };
  const list = pairRows({
    no,
    se,
    items: [{ id: "i1", product_id: "se_x", quantity: 3 }],
  });
  const [row] = list;
  // Tre svenske pakker = 1,5 kg til 30 SEK samlet (10 SEK per pakke).
  assert.equal(row.selectedAmount.qty, 1.5);
  assert.equal(row.seCost, 30);
  assert.equal(row.noPackages, 4);
  assert.equal(row.noCost, 160);
  assert.match(row.noExtraNote, /1,6 kg dekker 1,5 kg/);
  assert.equal(row.noReferenceCost, 150);
  assert.equal(row.seReferenceCost, 30);
  assert.equal(row.savingSame, 120);
  // Én pakke oppfyller ikke flerkjøpsvilkåret og gir ingen sammenligning.
  const [single] = pairRows({
    no,
    se,
    items: [{ id: "i1", product_id: "se_x", quantity: 1 }],
  });
  assert.equal(single.seCost, null);
  assert.equal(single.seReferenceCost, null);
  assert.equal(single.savingSame, null);
  assert.equal(savingTotals([single]).count, 0);
});

test("kr/kg og kr/l summeres aldri sammen", () => {
  const list = pairRows({
    no: { product: { quantity: 1, unit: "kg" }, obs: { price: 100 } },
    se: { product: { quantity: 1, unit: "l" }, obs: { price: 50 } },
    items: [{ id: "i1", product_id: "no_x", quantity: 1 }],
  });
  const [row] = list;
  assert.equal(row.cmp.status, "incompatible");
  assert.equal(row.noReferenceCost, null);
  assert.equal(row.seReferenceCost, null);
  assert.equal(row.savingSame, null);
  const totals = savingTotals(list);
  assert.equal(totals.count, 0);
  assert.equal(totals.saving, null);
});