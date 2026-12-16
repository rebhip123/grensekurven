import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { MemoryRouter } from "react-router-dom";
import { rateRow } from "./helpers.mjs";
import { buildFrontPageCards } from "../src/lib/frontPageComparisons.js";

// Kortets rekkefølge og merking testes på den faktiske komponenten, med
// syntetiske priser. Prisene er valgt slik at hver formulering kan oppstå:
// Sverige billigst, Norge billigst og lik enhetspris.
const DAY = 86400000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();
const KJOTT = "6ae3420838179ffc3980ba73";
const RATE = rateRow(93.58);

const product = (over) => ({
  quantity: 400,
  unit: "g",
  package_label: "400 g",
  package_uncertain: false,
  category: "Kjøtt",
  ...over,
});

function renderCard({ noPrice, sePrice, noAge = 1, sameProduct = false }) {
  const products = {
    no_kjott: product({
      id: "no_kjott",
      name: "Kjøttdeig 14% Fett",
      brand: "First price",
      country: "NO",
      source: "meny",
    }),
    se_kjott: product({
      id: "se_kjott",
      name: "Nötfärs 12%",
      brand: "Scan",
      quantity: 500,
      package_label: "500 g",
      country: "SE",
      source: "primat",
      category: "Kött",
    }),
  };
  if (sameProduct) products.se_kjott = { ...products.no_kjott, id: "se_kjott", country: "SE", source: "primat" };
  const observations = [
    {
      id: "o1",
      product_id: "no_kjott",
      store_name: "MENY (nettbutikk)",
      store_country: "NO",
      channel: "online",
      source: "meny",
      price_type: "regular",
      is_current: true,
      confirmed_at: daysAgo(noAge),
      price: noPrice,
      currency: "NOK",
    },
    {
      id: "o2",
      product_id: "se_kjott",
      store_name: "Coop",
      store_chain: "coop",
      store_country: "SE",
      channel: "store",
      source: "primat",
      price_type: "regular",
      is_current: true,
      confirmed_at: daysAgo(1),
      price: sePrice,
      currency: "SEK",
      location_verified: false,
    },
  ];
  const card = buildFrontPageCards(
    [
      {
        id: sameProduct ? "compact-test-pair" : KJOTT,
        no_product_id: "no_kjott",
        se_product_id: "se_kjott",
        status: "approved",
      },
    ],
    products,
    observations,
    RATE,
  )[0];
  assert.ok(card, "kortet ble ikke tegnet");
  return card;
}

// Bare kortets egen prisforskjellblokk, slik at farger ikke leses fra sidene.
function diffBlock(html) {
  const start = html.indexOf('<div data-testid="home-price-difference"');
  assert.ok(start >= 0, "fant ikke prisforskjellblokken");
  const end = html.indexOf("</div>", start);
  assert.ok(end > start, "prisforskjellblokken ble ikke lukket");
  return html.slice(start, end);
}

test("det faktiske kortet viser prisforskjellen før prisene fra Norge og Sverige", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: HomeComparisonCard } = await server.ssrLoadModule(
      "/src/components/home/HomeComparisonCard.jsx",
    );
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(HomeComparisonCard, {
          card: renderCard({ noPrice: 64.9, sePrice: 65 }),
        }),
      ),
    );

    const diff = diffBlock(html);
    assert.match(diff, /lavere per kg i Sverige/);
    assert.match(diff, /Bekreftet prisforskjell/);
    // Både navnet/relasjonen og prisforskjellen står over de to prisfeltene.
    const diffAt = html.indexOf("Bekreftet prisforskjell");
    const noAt = html.indexOf(">Norge<");
    const seAt = html.indexOf(">Sverige<");
    assert.ok(noAt > 0 && seAt > 0, "begge prisfelt må tegnes");
    assert.ok(diffAt < noAt, "prisforskjellen skal stå før Norge");
    assert.ok(diffAt < seAt, "prisforskjellen skal stå før Sverige");
    assert.ok(seAt < noAt, "Sverige skal stå til venstre");
    assert.ok(
      html.indexOf("Tilsvarende vare") < diffAt,
      "relasjonen skal stå øverst som kontekst",
    );
  } finally {
    await server.close();
  }
});

test("det faktiske kortet skriver riktig når Norge er billigst og når prisen er lik", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: HomeComparisonCard } = await server.ssrLoadModule(
      "/src/components/home/HomeComparisonCard.jsx",
    );
    const render = (card) =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(HomeComparisonCard, { card }),
        ),
      );

    // Norge 20 kr/400 g = 50 kr/kg mot Sverige 80 SEK/500 g ≈ 149,7 kr/kg.
    const norway = diffBlock(render(renderCard({ noPrice: 20, sePrice: 80 })));
    assert.match(norway, /lavere per kg i Norge/);
    assert.doesNotMatch(norway, /lavere per kg i Sverige/);

    // 40 kr/400 g = 100 kr/kg, og samme beløp omregnet på svensk side.
    const equal = diffBlock(
      render(renderCard({ noPrice: 40, sePrice: 50 / (RATE.rate / 100) })),
    );
    assert.match(equal, /Samme enhetspris/);
    assert.doesNotMatch(equal, /lavere per kg/);
  } finally {
    await server.close();
  }
});

test("grønn merking brukes bare når prisgrunnlaget er bekreftet", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: HomeComparisonCard } = await server.ssrLoadModule(
      "/src/components/home/HomeComparisonCard.jsx",
    );
    const render = (card) =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(HomeComparisonCard, { card }),
        ),
      );

    // Kontrollert i går: bekreftet grunnlag, grønn merking.
    const confirmed = diffBlock(render(renderCard({ noPrice: 64.9, sePrice: 65 })));
    assert.match(confirmed, /text-\[#165D39\]/);
    assert.doesNotMatch(confirmed, /text-amber-800/);

    // Norsk pris er 10 dager gammel: veiledende, aldri grønn.
    const guided = diffBlock(
      render(renderCard({ noPrice: 64.9, sePrice: 65, noAge: 10 })),
    );
    assert.match(guided, /Veiledende prisforskjell – ikke bekreftet/);
    assert.match(guided, /text-amber-800/);
    assert.doesNotMatch(guided, /text-\[#165D39\]/);
    // Tallet står fortsatt, men alltid med veiledende-merking.
    assert.match(guided, /lavere per kg i Sverige/);
  } finally {
    await server.close();
  }
});
test("forsiden kan vise et kortere vanlig varepar, uten å skjule pris eller pakning", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: HomeComparisonCard } = await server.ssrLoadModule("/src/components/home/HomeComparisonCard.jsx");
    const render = (card, compact = true) => renderToStaticMarkup(React.createElement(MemoryRouter, null,
      React.createElement(HomeComparisonCard, { card, compact })));
    const same = renderCard({ noPrice: 64.9, sePrice: 40, sameProduct: true });
    const html = render(same);
    assert.match(html, /data-testid="home-compact-card"/);
    assert.match(html, /Spar ca\. \d+ % i Sverige/);
    const visible = html.slice(0, html.indexOf("<details"));
    assert.equal((visible.match(/kr\/kg/g) || []).length, 2, "begge enhetsprisene er synlige uten å åpne detaljer");
    assert.match(visible, /64,90 kr/);
    assert.match(visible, /40,00 SEK/);
    assert.ok(visible.indexOf("40,00 SEK") < visible.indexOf("64,90 kr"), "Svensk originalpris først");
    assert.equal((visible.match(/data-testid="home-price-amount"/g) || []).length, 2);
    assert.match(visible, /data-testid="home-price-amount"[^>]*>64,90 kr<\/span><span data-testid="home-price-basis"[^>]*>per pakke<\/span>/);
    assert.match(visible, /data-testid="home-price-amount"[^>]*>40,00 SEK<\/span><span data-testid="home-price-basis"[^>]*>per pakke<\/span>/);
    assert.match(visible, /data-testid="home-quick-add-top"/);
    assert.match(visible, /data-testid="home-comparison-context"/);
    assert.match(visible, /Omtrentlig sammenligning|Identisk vare/);
    assert.ok(visible.indexOf('data-testid="home-price-difference"') < visible.indexOf('data-testid="home-price-amount"'));
    const featured = renderToStaticMarkup(React.createElement(MemoryRouter, null,
      React.createElement(HomeComparisonCard, { card: same, compact: true, featuredSaving: { kr: 23, quantity: 0.4, unit: "kg", noPackages: 1 } })));
    assert.match(featured, /Spar ca\. 23 kr i Sverige/);
    assert.match(featured, /1 pakke i hvert land/);
    assert.match(featured, /data-testid="home-package-basis"/);

    assert.ok(html.indexOf('data-testid="home-quick-add-top"') < html.indexOf('data-testid="home-price-amount"'));
    assert.doesNotMatch(html.slice(html.indexOf("<details")), /Legg til 1 pakke/);

    assert.match(html, /<details[^>]*>/);
    // Tailwind uses open:col-span-2 inside class, not the HTML open attribute.
    const detailsTag = html.match(/<details\b[^>]*>/)?.[0];
    assert.ok(detailsTag);
    assert.doesNotMatch(detailsTag.replace(/"[^"]*"/g, '""'), /\sopen(?:\s|=|>)/);
    assert.equal((html.match(/data-testid="compact-product-photo"/g) || []).length, 1);
    assert.match(html, /400 g/);
    assert.match(html, /Norge/);
    assert.match(html, /Sverige/);
    assert.match(html, /lavere per kg i Sverige/);
    assert.match(html, /SEK/);
    assert.match(visible, /per kg/);
    assert.match(visible, /Referansepris/);
    assert.match(visible, /referansepris/);
    const detailHtml = html.slice(html.indexOf("<details"));
    assert.match(detailHtml, /Norsk referansepris/);
    assert.match(detailHtml, /kjedereferanse/);
    assert.equal((detailHtml.match(/Sjekket /g) || []).length, 2);
    assert.match(html, /Legg til 1 pakke/);
    const photos = { ...same, view: { ...same.view,
      no: { ...same.view.no, product: { ...same.view.no.product, image_url: "https://example.invalid/no.png" } },
      se: { ...same.view.se, product: { ...same.view.se.product, image_url: "https://example.invalid/se.png" } },
    } };
    assert.equal((render(photos).match(/data-testid="compact-product-photo"/g) || []).length, 1);
    assert.equal((render({ ...photos, view: { ...photos.view, se: { ...photos.view.se, product: { ...photos.view.se.product, image_url: "https://example.invalid/no.png" } } } }).match(/data-testid="compact-product-photo"/g) || []).length, 1);
    assert.doesNotMatch(render(same, false), /data-testid="home-compact-card"/);
    const unequal = render(renderCard({ noPrice: 64.9, sePrice: 40 }));
    assert.match(unequal, /data-testid="home-compact-card"/);
    assert.match(unequal, /Ulik pakning/);
    const unequalVisible = unequal.slice(0, unequal.indexOf("<details"));
    assert.equal((unequalVisible.match(/kr\/kg/g) || []).length, 2);
    assert.match(unequalVisible, /64,90 kr/);
    assert.match(unequalVisible, /40,00 SEK/);
    assert.match(unequalVisible, /Ulike merker/);
    assert.match(unequal, /400 g/);
    assert.match(unequal, /500 g/);
    assert.match(unequal, /Nötfärs 12%/);
    assert.match(unequal, /Scan/);
    assert.match(unequal, /Fettinnhold 14 % mot 12 %/);
    assert.doesNotMatch(render(renderCard({ noPrice: 64.9, sePrice: 40, sameProduct: true, noAge: 10 })), /data-testid="home-compact-card"/);
    const conditional = { ...same, view: { ...same.view, se: { ...same.view.se, alternative: "Medlemspris 30 SEK" } } };
    assert.doesNotMatch(render(conditional), /data-testid="home-compact-card"/);
    assert.match(render(conditional), /Medlemspris 30 SEK/);
    // Lange tekster om alternative priser er tilgjengelige, men tar ikke
    // hele skjermen. Vilkår på den primære prisen skal fortsatt stå åpent.
    const longAlternative = "Flerkjøp: 2 pakker for 139 SEK. " + "Tilbudet gjelder utvalgte varianter, til og med 31. desember eller så lenge beholdningen rekker.";
    const offerCard = { ...same, view: { ...same.view, se: { ...same.view.se,
      alternative: longAlternative, conditions: ["Krever medlemskap"] } } };
    const offerHtml = render(offerCard);
    assert.equal((offerHtml.match(/data-testid="compact-product-photo"/g) || []).length, 1);
    assert.match(offerHtml, /data-testid="home-special-card"/);
    const visibleOffer = offerHtml.slice(0, offerHtml.indexOf("<details"));
    assert.match(visibleOffer, /Krever medlemskap/);
    assert.doesNotMatch(visibleOffer, /data-testid="home-quick-add-top"/);
    const specialOffer = render({ ...same, view: { ...same.view, se: { ...same.view.se,
      priceLabel: "Tilbudspris", validUntil: "2026-12-20", hasRegular: false } } });
    const specialVisible = specialOffer.slice(0, specialOffer.indexOf("<details"));
    assert.match(specialVisible, /data-testid="home-price-amount"/);
    assert.match(specialVisible, /Tilbudspris/);
    assert.doesNotMatch(specialVisible, /Ordinær pris mangler/);
    assert.match(specialOffer.slice(specialOffer.indexOf("<details")), /Ordinær pris mangler/);
    assert.doesNotMatch(visibleOffer, /Flerkjøp: 2 pakker for 139 SEK/);
    assert.match(offerHtml, /Andre tilbud og vilkår/);
    assert.doesNotMatch(offerHtml, /Legg til 1 pakke/);
    const guided = render(renderCard({ noPrice: 64.9, sePrice: 40, sameProduct: true, noAge: 10 }));
    assert.match(guided, /data-testid="home-special-card"/);
    assert.match(guided.slice(0,guided.indexOf("<details")), /Veiledende prisforskjell – ikke bekreftet/);
    assert.match(offerHtml, /Flerkjøp: 2 pakker for 139 SEK/);
    assert.ok(offerHtml.indexOf("Krever medlemskap") < offerHtml.indexOf("<details"));

  } finally {
    await server.close();
  }
});

test("kompakte varebilder merkes bare når de er referanser eller illustrasjoner", async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, watch: null },
    plugins: [react()],
    resolve: { alias: { "@": new URL("../src/", import.meta.url).pathname } },
  });
  try {
    const { default: HomeComparisonCard } = await server.ssrLoadModule("/src/components/home/HomeComparisonCard.jsx");
    const { default: ProductThumb } = await server.ssrLoadModule("/src/components/ProductThumb.jsx");
    const card = renderCard({ noPrice: 64.9, sePrice: 40 });
    const ref = { ...card.view.se.product, id: "6add04183bc06e0c9aca4f03", barcode: "7300206530008" };
    const view = { ...card.view, se: { ...card.view.se, product: ref } };
    const html = renderToStaticMarkup(React.createElement(MemoryRouter, null,
      React.createElement(HomeComparisonCard, { card: { ...card, view }, compact: true })));
    assert.equal((html.match(/data-testid="comparison-image-caption"/g) || []).length, 1);
    assert.match(html, /data-testid="comparison-image-caption"[^>]*>Ref\.bilde<\/span>/);
    assert.match(html, /Referansebilde:/);
    assert.match(html, /h-12 w-12/);
    const illustration = Object.freeze({id:"6b1301d8e096435911146519",name:"Kyllingfilet skivet naturell",brand:"Ytterøy",country:"NO",category:"Dagligvare",quantity:500,unit:"g",package_label:"500 g",pack_count:1,barcode:"",variant_description:"",image_url:""});
    const thumb = (p, size = 56) => renderToStaticMarkup(React.createElement(ProductThumb, { product:p, size, comparisonCaption:true }));
    const illustrationMarkup = thumb(illustration);
    assert.match(illustrationMarkup, /data-testid="comparison-image-caption"[^>]*>Illustrasjon<\/span>/);
    for (const size of [44, 48]) {
      const compactThumb = thumb(illustration, size);
      assert.match(compactThumb, /data-testid="comparison-image-caption"[^>]*whitespace-nowrap[^>]*>Ill\.bilde<\/span>/);
      assert.match(compactThumb, /Illustrasjonsbilde – et generelt bilde/);
      assert.match(compactThumb, size === 44 ? /h-11 w-11/ : /h-12 w-12/);
    }
    const ownPhoto = thumb({ ...illustration, image_url:"https://example.invalid/actual.png" });
    assert.match(ownPhoto, /https:\/\/example.invalid\/actual.png/);
    assert.doesNotMatch(ownPhoto, /data-testid="comparison-image-caption"/);
    assert.equal(illustration.image_url, "");
  } finally {
    await server.close();
  }
});
