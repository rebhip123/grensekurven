import { buildShoppingRows } from "/app/src/lib/shopping.js";
const now = new Date().toISOString();
function observation({ country, product, store, price, extra = {} }) {
  return {
    id: `obs-${store}`,
    product_id: product,
    store_id: store,
    store_name: country === "NO" ? "MENY" : "Coop",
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
const products = {
  no_x: { id: "no_x", country: "NO", quantity: 400, unit: "g" },
  se_x: { id: "se_x", country: "SE", quantity: 500, unit: "g" },
};
const match = { no_product_id: "no_x", se_product_id: "se_x", status: "approved" };
const obsByProduct = {
  no_x: [observation({ country: "NO", product: "no_x", store: "meny", price: 40 })],
  se_x: [
    observation({
      country: "SE",
      product: "se_x",
      store: "coop",
      price: 30,
      extra: {
        min_packages: 3,
        price_basis: "bundle",
        price_type: "multiprice",
      },
    }),
  ],
};
const [row] = buildShoppingRows(
  [{ id: "i1", product_id: "se_x", quantity: 3 }],
  products,
  obsByProduct,
  { no_x: match, se_x: match },
  { rate: 100 },
);
console.log({
  sePackages: row.sePackages,
  noPackages: row.noPackages,
  seNok: row.seInfo?.nok,
  seCost: row.seCost,
  noCost: row.noCost,
  selected: row.selectedAmount,
  noRef: row.noReferenceCost,
  seRef: row.seReferenceCost,
  unitPrices: row.unitPrices,
  noExtraNote: row.noExtraNote,
  seExtraNote: row.extraNote,
});