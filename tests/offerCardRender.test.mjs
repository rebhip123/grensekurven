import test, { after } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { selectOffers } from "../src/lib/offersView.js";

// Regresjonstester mot det faktiske tilbudskortet: kortene bygges gjennom
// selectOffers og rendres med OfferRow, slik at etikettene som står på skjermen
// kontrolleres – ikke bare feltene bak dem.
const NOW = new Date("2026-11-01T11:00:00Z");
const CONFIRMED = "2026-11-01T05:00:00Z";
const RATE = { currency: "SEK", rate: 95, rate_date: "2026-10-31" };

let seq = 0;
const obs = (over = {}) => {
  seq += 1;
  return {
    id: `r${seq}`,
    product_id: `rp${seq}`,
    store_id: "s-nordby",
    store_name: "MaxiMat Nordby",
    store_chain: "maximat",
    store_country: "SE",
    price_type: "offer",
    price: 39.95,
    currency: "SEK",
    price_basis: "package",
    min_packages: 1,
    valid_until: "2026-11-05",
    confirmed_at: CONFIRMED,
    is_current: true,
    location_verified: true,
    channel: "store",
    source: "store_offers",
    ...over,
  };
};

let server = null;
let OfferRow = null;
async function loadOfferRow() {
  if (OfferRow) return OfferRow;
  server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  OfferRow = (await server.ssrLoadModule("/src/components/OfferRow.jsx")).default;
  return OfferRow;
}
after(async () => {
  await server?.close();
});

// Teksten slik den står på kortet: kommentarer og tagger fjernet.
const cardText = (markup) =>
  markup
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

async function renderCard({ observations, rate = RATE, now = NOW, product = null }) {
  const Row = await loadOfferRow();
  const { items } = selectOffers({ observations, rate, now });
  assert.equal(items.length, 1, "forventet nøyaktig ett kort");
  return cardText(
    renderToStaticMarkup(
      React.createElement(Row, { view: items[0].view, product, onClick() {} }),
    ),
  );
}

test("norsk pris vises i NOK uten avledet NOK-linje", async () => {
  const text = await renderCard({ observations: [obs({ price: 100, currency: "NOK" })] });
  assert.match(text, /100,00 NOK/);
  assert.doesNotMatch(text, /≈/);
  assert.doesNotMatch(text, /95,00/);
  assert.doesNotMatch(text, /SEK/);
});

test("dokumentert SEK gir både eget beløp og omregnet NOK", async () => {
  const text = await renderCard({ observations: [obs({ price: 100 })] });
  assert.match(text, /100,00 SEK/);
  assert.match(text, /≈ 95,00 NOK/);
});

test("annen valuta vises i egen valuta med merknad og uten NOK-linje", async () => {
  const text = await renderCard({ observations: [obs({ price: 100, currency: "EUR" })] });
  assert.match(text, /100,00 EUR/);
  assert.match(text, /Vises i EUR – ikke omregnet til NOK/);
  assert.doesNotMatch(text, /≈/);
});

test("manglende valuta blir ikke SEK og merkes som uoppgitt", async () => {
  const text = await renderCard({ observations: [obs({ price: 100, currency: null })] });
  assert.match(text, /100,00/);
  assert.match(text, /Valuta er ikke oppgitt – ikke omregnet/);
  assert.doesNotMatch(text, /SEK/);
  assert.doesNotMatch(text, /≈/);
});

test("flerkjøp viser totalen i begge representasjoner, også omregnet", async () => {
  const perPackage = await renderCard({
    observations: [obs({ price: 20, price_basis: "package", min_packages: 3 })],
  });
  const rawBundle = await renderCard({
    observations: [obs({ price: 60, price_basis: "bundle", min_packages: 3 })],
  });
  for (const text of [perPackage, rawBundle]) {
    assert.match(text, /3 for 60,00 SEK/);
    assert.match(text, /20,00 SEK per pakke/);
    assert.match(text, /≈ 57,00 NOK/);
    assert.match(text, /Kjøp 3 pakker for 60,00 SEK/);
    assert.doesNotMatch(text, /kr SEK/);
    assert.doesNotMatch(text, /≈ 19,00 NOK/);
  }
});

test("pakkepris merkes ikke som kilopris, men dokumentert enhetspris beholder /kg", async () => {
  const weighed = { name: "Testbiff", sold_by_weight: true, quantity: 1, unit: "kg" };
  const packaged = await renderCard({
    observations: [obs({ price: 100, price_basis: "package" })],
    product: weighed,
  });
  assert.match(packaged, /100,00 SEK/);
  assert.match(packaged, /≈ 95,00 NOK/);
  assert.doesNotMatch(packaged, /SEK\/kg/);

  const perKg = await renderCard({
    observations: [obs({ price: 100, price_basis: "unit", unit_price_unit: "kg" })],
    product: weighed,
  });
  assert.match(perKg, /100,00 SEK\/kg/);
  assert.match(perKg, /≈ 95,00 NOK\/kg/);
});

test("kortet bruker kontrolltidspunktet også for valutavurderingen", async () => {
  const late = new Date("2026-12-20T09:00:00Z");
  const price = { price: 40, confirmed_at: "2026-12-19T05:00:00Z", valid_until: "2026-12-31" };

  const aged = await renderCard({
    observations: [obs(price)],
    rate: { currency: "SEK", rate: 95, rate_date: "2026-10-31" },
    now: late,
  });
  assert.match(aged, /40,00 SEK/);
  assert.doesNotMatch(aged, /≈/);
  // Ferskheten vurderes på samme tidspunkt: ingen «Veiledende pris».
  assert.doesNotMatch(aged, /Veiledende pris/);

  const valid = await renderCard({
    observations: [obs(price)],
    rate: { currency: "SEK", rate: 95, rate_date: "2026-12-18" },
    now: late,
  });
  assert.match(valid, /≈ 38,00 NOK/);
});

test("mobilkortet bruker kompakt bilde og beholder hele tilbudsprisen med vilkår", async () => {
  const Row = await loadOfferRow();
  const observation = obs({ price: 60, price_basis: "bundle", min_packages: 3 });
  const product = { id: observation.product_id, name: "Testost", quantity: 900, unit: "g" };
  const { items } = selectOffers({
    observations: [observation],
    productsById: { [product.id]: product },
    rate: RATE,
    now: NOW,
  });
  assert.equal(items.length, 1);
  const markup = renderToStaticMarkup(
    React.createElement(Row, { view: items[0].view, product, obs: observation, onClick() {} }),
  );
  assert.match(markup, /h-10 w-10/);
  assert.match(markup, /grid-cols-\[40px_minmax\(0,1fr\)_88px\]/);
  assert.equal((markup.match(/<button\b/g) || []).length, 1);
  const text = cardText(markup);
  assert.match(text, /Testost/);
  assert.match(text, /900 g/);
  assert.match(text, /MaxiMat Nordby/);
  assert.match(text, /3 for 60,00 SEK/);
  assert.match(text, /20,00 SEK per pakke/);
  assert.match(text, /Kjøp 3 pakker for 60,00 SEK/);
  assert.match(text, /MaxiMat Nordby · Til 05\.11/);
  assert.match(text, /Se varen/);
});

test("tilbud som har utløpt tegnes ikke i det nye rutenettet", () => {
  const result = selectOffers({
    observations: [obs({ valid_until: "2026-10-31" }), obs({ valid_until: "2026-11-05" })],
    rate: RATE,
    now: NOW,
  });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].obs.valid_until, "2026-11-05");
});

test("offer quick-add stays alongside the same compact row, with no nested buttons", async () => {
  const Row = await loadOfferRow();
  const now = new Date();
  const observation = obs({ price:39.95,confirmed_at:now.toISOString(),valid_until:new Date(now.getTime()+2*86400000).toISOString().slice(0,10) });
  const product = {id:observation.product_id,name:"Havregryn",country:"SE",quantity:1000,unit:"g",package_label:"1 kg"};
  const {items} = selectOffers({observations:[observation],productsById:{[product.id]:product},rate:RATE,now});
  const html=renderToStaticMarkup(React.createElement(Row,{view:items[0].view,product,obs:observation,onClick(){}}));
  assert.match(html,/data-testid="compact-offer-row"/);
  assert.match(html,/data-testid="offer-quick-add"/);
  assert.equal((html.match(/<button\b/g)||[]).length,2);
  assert.ok(html.indexOf("</button>")<html.indexOf('data-testid="offer-quick-add"'));
  assert.ok(cardText(html).includes("MaxiMat Nordby · "+items[0].view.expiry.shortDateText));
});
test("short offer date preserves year across New Year and unknown date stays explicit", async()=>{
 const yearEnd=new Date("2026-12-30T10:00:00Z");
 const text=await renderCard({observations:[obs({valid_until:"2027-01-03",confirmed_at:yearEnd.toISOString()})],now:yearEnd});
 assert.match(text,/Til 03\.01\.2027/);
});

test("offer reference photos have a clear caption while existing real images are unmarked",async()=>{
 const Row=await loadOfferRow();
 const p={id:"6adcd49ad03ba28fbf3783eb",country:"SE",name:"Smördeg Fryst",brand:"ICA",quantity:400,unit:"g",package_label:"400 g",barcode:"7318690094562",image_url:""};
 const observation=obs({product_id:p.id});
 const render=product=>renderToStaticMarkup(React.createElement(Row,{view:selectOffers({observations:[observation],productsById:{[p.id]:product},rate:RATE,now:NOW}).items[0].view,product,obs:observation,onClick(){}}));
 const reference=render(p);
 assert.match(reference,/data-testid="offer-reference-caption"/);
 assert.match(reference,/Referansebilde:/);
 assert.doesNotMatch(reference,/>Ref\.<\/span>/);
 assert.doesNotMatch(render({...p,image_url:"https://example.invalid/exact.png"}),/data-testid="offer-reference-caption"/);
});

test("offer price columns reserve the same action space with and without quick-add", async()=>{
 const Row=await loadOfferRow();
 const now=new Date();
 const o=obs({confirmed_at:now.toISOString(),valid_until:new Date(now.getTime()+2*86400000).toISOString().slice(0,10)});
 const p={id:o.product_id,country:"SE",name:"Testvare",quantity:500,unit:"g",package_label:"500 g"};
 const render=observation=>renderToStaticMarkup(React.createElement(Row,{view:selectOffers({observations:[observation],productsById:{[p.id]:p},now}).items[0].view,product:p,obs:observation,onClick(){}}));
 const ordinary=render(o),bundle=render({...o,price_type:"multiprice",price_basis:"bundle",min_packages:3});
 for(const html of [ordinary,bundle]){
  assert.match(html,/grid-cols-\[minmax\(0,1fr\)_44px\]/);
  assert.match(html,/data-testid="offer-price-column"/);
  assert.doesNotMatch(html,/col-span-2/);
 }
 assert.match(ordinary,/data-testid="offer-quick-add"/);
 assert.doesNotMatch(bundle,/data-testid="offer-quick-add"/);
 assert.match(cardText(bundle),/Kjøp 3 pakker/);
});
