import { describe, it, expect } from "vitest";
import {
  parsePackage,
  assignMenyGroup,
  selectBalancedCandidates,
  buildGroupCandidates,
  menyProductKey,
  resolveRunCursor,
  dueScore,
} from "../base44/shared/norwegian.ts";
import {
  computeUnitPrice,
  resolvePrimatPackage,
} from "../base44/shared/matching.ts";
import { storeOptions } from "../base44/shared/catalog.js";
import { buildCatalogRows } from "../src/lib/catalog.js";
import { osloDate } from "../base44/shared/pricePolicy.js";

const multipack = (quantity, unit, packCount, label) => ({
  quantity,
  unit,
  pack_count: packCount,
  package_label: label,
});

describe("parsePackage – flerpakningsformater", () => {
  it("4pk 0,5l gir 4 × 0,5 l", () => {
    expect(
      parsePackage("Coca-Cola", "Kjøp Coca-Cola. 4pk 0,5l hos MENY - 99 kr"),
    ).toEqual(multipack(2, "l", 4, "4 × 0,5 l"));
  });

  it("6-pk 0,33 l gir 6 × 0,33 l", () => {
    expect(parsePackage("Fanta", "Fanta 6-pk 0,33 l boks, brus")).toEqual(
      multipack(1.98, "l", 6, "6 × 0,33 l"),
    );
  });

  it("6 stk 0,33 l gir 6 × 0,33 l", () => {
    expect(parsePackage("Coca-Cola", "Coca-Cola 6 stk 0,33 l boks")).toEqual(
      multipack(1.98, "l", 6, "6 × 0,33 l"),
    );
  });

  it("0,33l x4 boks gir 4 × 0,33 l (eksisterende format)", () => {
    expect(parsePackage("Fanta", "Fanta 0,33l x4 boks")).toEqual(
      multipack(1.32, "l", 4, "0,33 l × 4"),
    );
  });

  it("6x1,5l gir 6 × 1,5 l (eksisterende format)", () => {
    expect(parsePackage("Cola", "Cola 6x1,5l")).toEqual(
      multipack(9, "l", 6, "6 × 1,5 l"),
    );
  });

  it("4-pakk 0,5l gir 4 × 0,5 l", () => {
    expect(parsePackage("Heineken", "Heineken 4-pakk 0,5l boks")).toEqual(
      multipack(2, "l", 4, "4 × 0,5 l"),
    );
  });

  it("6 flaske 1,5l gir 6 × 1,5 l", () => {
    expect(parsePackage("Cola", "Cola 6 flaske 1,5l")).toEqual(
      multipack(9, "l", 6, "6 × 1,5 l"),
    );
  });

  it("1-pakk er enkeltpakning", () => {
    expect(parsePackage("Cola", "Cola 1-pakk 0,5l")).toEqual({
      quantity: 0.5,
      unit: "l",
      pack_count: 1,
      package_label: "0,5 l",
    });
  });
});

describe("parsePackage – usikre flerpakninger", () => {
  it("4pk uten størrelse er usikkert", () => {
    expect(parsePackage("Coca-Cola", "Coca-Cola 4pk boks")).toEqual({
      quantity: null,
      unit: null,
      pack_count: null,
      package_label: null,
      package_uncertain: true,
    });
  });

  it("N stk med vekt (600 g) er aldri automatisk flerpakning", () => {
    expect(parsePackage("Kanelboller", "Kanelboller 6 stk 300 g")).toEqual({
      quantity: null,
      unit: null,
      pack_count: null,
      package_label: null,
      package_uncertain: true,
    });
  });

  it("flerpakning uten antall er usikkert", () => {
    expect(parsePackage("Kylling", "Kyllingfilet flerpakning")).toEqual({
      quantity: null,
      unit: null,
      pack_count: null,
      package_label: null,
      package_uncertain: true,
    });
  });
});

describe("parsePackage – enkeltpakninger er urørt", () => {
  it("500 g er enkeltpakning", () => {
    expect(parsePackage("Hvetemel", "Siftet hvetemel 500 g")).toEqual({
      quantity: 500,
      unit: "g",
      pack_count: 1,
      package_label: "500 g",
    });
  });

  it("1,5 liter er enkeltpakning", () => {
    expect(parsePackage("Melk", "Tine Lettmelk 1,5 liter")).toEqual({
      quantity: 1.5,
      unit: "l",
      pack_count: 1,
      package_label: "1,5 l",
    });
  });

  it("manglende tolkning gir usikkert, aldri gjetning", () => {
    const parsed = parsePackage("Vare", "Ny vare uten pakningsinfo");
    expect(parsed.quantity == null).toBe(true);
  });
});

describe("computeUnitPrice – enhetspriser", () => {
  it("99 kr på 6 l gir 16,5 kr/l", () => {
    expect(computeUnitPrice(99, 6, "l")).toBe(16.5);
  });

  it("99 kr på 4 × 0,33 l (1,32 l) gir 75 kr/l", () => {
    expect(computeUnitPrice(99, 1.32, "l")).toBe(75);
  });

  it("29,9 kr på 1,32 l gir 22,65 kr/l (avrundet)", () => {
    expect(computeUnitPrice(29.9, 1.32, "l")).toBe(22.65);
  });

  it("manglende størrelse gir ingen enhetspris", () => {
    expect(computeUnitPrice(29.9, null, null)).toBe(null);
  });

  it("pakningskorreksjon: gammel feil størrelse vs ny korrekt", () => {
    // Gammel oppføring: 4 × 0,33 l registrert som 1,33 l
    const wrong = computeUnitPrice(15.9, 1.33, "l");
    const correct = computeUnitPrice(15.9, 1.32, "l");
    expect(wrong).toBe(11.95);
    expect(correct).toBe(12.05);
  });
});

describe("søkeresultater – usikre pakninger gir aldri besparelse", () => {
  // Pakningsvernet testes med ferske priser; aldersgrenser har egne klokketester.
  const confirmedAt = new Date().toISOString();
  const observation = (productId, country, currency, price) => ({
    product_id: productId,
    store_country: country,
    store_name: country === "NO" ? "MENY (nettbutikk)" : "Coop",
    currency,
    price,
    price_type: "regular",
    is_current: true,
    confirmed_at: confirmedAt,
    source: country === "NO" ? "meny" : "primat",
  });

  const baseData = (noUncertain) => ({
    items: [
      {
        id: "no-boks",
        name: "Coca-Cola Zero",
        country: "NO",
        quantity: 0.33,
        unit: "l",
        package_label: "0,33 l boks",
        package_uncertain: noUncertain,
      },
      {
        id: "se-boks",
        name: "Coca-Cola Zero",
        country: "SE",
        quantity: 0.33,
        unit: "l",
        package_label: "0,33 l",
        package_uncertain: false,
      },
    ],
    observations: [
      observation("no-boks", "NO", "NOK", 21.9),
      observation("se-boks", "SE", "SEK", 9.42),
    ],
    matches: [
      {
        status: "approved",
        no_product_id: "no-boks",
        se_product_id: "se-boks",
      },
    ],
    // Valutavakten krever dokumentert kursdato for å kunne regne om.
    rate: { rate: 94.03, rate_date: osloDate() },
  });

  it("usikker norsk pakning gir ingen besparelse i søkeresultatet", () => {
    const rows = buildCatalogRows(baseData(true));
    const row = rows.find((r) => r.product.id === "no-boks");
    expect(row.saving).toBe(null);
    expect(row.status).toBe("missing");
  });

  it("usikker svensk pakning gir ingen besparelse i søkeresultatet", () => {
    const data = baseData(false);
    data.items[1].package_uncertain = true;
    const rows = buildCatalogRows(data);
    const row = rows.find((r) => r.product.id === "se-boks");
    expect(row.saving).toBe(null);
    expect(row.status).toBe("missing");
  });

  it("sikre pakninger gir fortsatt besparelse i søkeresultatet", () => {
    const rows = buildCatalogRows(baseData(false));
    const row = rows.find((r) => r.product.id === "no-boks");
    expect(row.saving).not.toBe(null);
    expect(row.saving.kr).toBeGreaterThan(0);
  });
});

describe("svenske flerpakninger – riktig totalinnhold og enhetspris", () => {
  it("20-p med per-boks-innhold regnes om til totalt innhold", () => {
    const pkg = resolvePrimatPackage("Läsk Cola 20-p", 330, "ml", "330 ml");
    expect(pkg.quantity).toBe(6600);
    expect(pkg.pack_count).toBe(20);
    expect(pkg.package_label).toBe("20 × 330 ml");
    expect(pkg.package_uncertain).toBe(false);
  });

  it("totale flerpakninger fra Primat beholdes uendret", () => {
    expect(resolvePrimatPackage("6-pack", 1980, "ml", "1980 ml").quantity).toBe(1980);
    expect(resolvePrimatPackage("Mini 6-pack", 1200, "ml", "1200 ml").quantity).toBe(1200);
    expect(resolvePrimatPackage("Bananrulle 6-pack", 180, "g", "180 g").quantity).toBe(180);
  });

  it("tvetydig vektflerpakning markeres som usikker", () => {
    const pkg = resolvePrimatPackage("Ostkuber Naturell 24-pack", 125, "g", "125 g");
    expect(pkg.quantity).toBe(null);
    expect(pkg.package_uncertain).toBe(true);
  });

  it("enkeltpakning uten antall i navnet påvirkes ikke", () => {
    const pkg = resolvePrimatPackage("Coca-Cola", 330, "ml", "330 ml");
    expect(pkg.quantity).toBe(330);
    expect(pkg.pack_count).toBe(null);
    expect(pkg.package_uncertain).toBe(false);
  });

  it("enhetspris for 20-p blir 88,35 kr / 6,6 l ≈ 13,39 kr/l", () => {
    expect(computeUnitPrice(88.35, 6600, "ml")).toBe(13.39);
  });
});

describe("butikkfilter – identiske etiketter grupperes", () => {
  it("samme butikknavn fra flere kildeposter vises som ett valg", () => {
    const { stores, nameByStoreId } = storeOptions([
      { store_id: "a", store_name: "Coop", location_verified: false },
      { store_id: "b", store_name: "Coop", location_verified: false },
      { store_id: "c", store_name: "MENY (nettbutikk)", location_verified: false },
    ]);
    expect(stores).toHaveLength(2);
    expect(stores.filter((s) => s.name === "Coop")).toHaveLength(1);
    expect(nameByStoreId.get("b")).toBe("Coop");
  });
});

describe("parsePackage – kapsler oppgir nettomengde (dokumentert feilkilde)", () => {
  const starbucksDesc =
    "STARBUCKS by NESPRESSO kaffekapsler balansert med toner av nøtter. Nettovekt 57 g.";
  const starbucksTitle = "Kjøp Starbucks. Colombia 10x57g hos MENY - 62,90 kr | MENY";

  it("10x57g kapsler gir 10 stk · 57 g, ikke 570 g", () => {
    expect(
      parsePackage("Starbucks", starbucksTitle, {
        description: starbucksDesc,
        category: "Drikke",
      }),
    ).toEqual({
      quantity: 57,
      unit: "g",
      pack_count: 10,
      package_label: "10 stk · 57 g",
    });
  });

  it("uten kapselkontekst multipliseres vekten som før", () => {
    expect(parsePackage("Starbucks", starbucksTitle)).toEqual({
      quantity: 570,
      unit: "g",
      pack_count: 10,
      package_label: "10 × 57 g",
    });
  });

  it("0,33lx10 boks (Coca-Cola) gir 3,3 l fordelt på 10", () => {
    expect(
      parsePackage(
        "Coca-cola",
        "Kjøp Coca-cola. 0,33lx10 boks Sleek hos MENY - 119,00 kr | MENY",
      ),
    ).toEqual({
      quantity: 3.3,
      unit: "l",
      pack_count: 10,
      package_label: "0,33 l × 10",
    });
  });

  it("pakningsrettelsen er stabil ved ny import av samme side", () => {
    const first = parsePackage("Starbucks", starbucksTitle, {
      description: starbucksDesc,
      category: "Drikke",
    });
    const second = parsePackage("Starbucks", starbucksTitle, {
      description: starbucksDesc,
      category: "Drikke",
    });
    expect(second).toEqual(first);
    expect(second.quantity).toBe(57);
  });

  it("kapsel-kategori i URL-en dokumenterer ikke nettomengde", () => {
    const parsed = parsePackage("Starbucks", starbucksTitle, { url: "https://meny.no/varer/drikke/kaffe/kaffekapsler/starbucks-7613036961721" });
    expect(parsed.package_uncertain).toBe(true);
    expect(parsed.quantity).toBe(null);
  });

  it("manglende antall i kapselpakning gir usikkert, ikke gjetning", () => {
    expect(parsePackage("Starbucks", "Starbucks Colombia kaffekapsler", {
      description: "kaffekapsler",
    }).package_uncertain).toBe(true);
  });

  it("kapsler med stk-form og dokumentert nettomengde gir nettomengden", () => {
    expect(
      parsePackage("Nespresso", "Nespresso 10 stk 55 g", {
        description: "kaffekapsler. Nettovekt 55 g",
      }),
    ).toEqual({
      quantity: 55,
      unit: "g",
      pack_count: 10,
      package_label: "10 stk · 55 g",
    });
  });

  it("kapsler med stk-form uten dokumentasjon er usikre", () => {
    expect(
      parsePackage("Nespresso", "Nespresso 10 stk 55 g", {
        description: "kaffekapsler",
      }).package_uncertain,
    ).toBe(true);
  });
});

describe("MENY-utvalg – grupper og balanse", () => {
  const url = (path, gtin) => `https://meny.no/varer/${path}-${gtin}`;
  const gtin = (n) => String(4500000000000 + n);

  it("plasserer varer i riktig gruppe", () => {
    expect(assignMenyGroup(url("meieri/ost/jarlsberg", gtin(1))).group).toBe(
      "ost_meieri",
    );
    expect(assignMenyGroup(url("kjott/kjottdeig", gtin(2))).group).toBe(
      "kjott_bacon",
    );
    expect(assignMenyGroup(url("kolonial/havregryn", gtin(3))).group).toBe(
      "basisvarer",
    );
    expect(
      assignMenyGroup(url("barn/morsmelkerstatning", gtin(4))).group,
    ).toBe("baby_mme");
    expect(assignMenyGroup(url("drikke/brus/coca-cola", gtin(5))).group).toBe(
      "drikke_godt",
    );
    expect(assignMenyGroup(url("dyrehage/kattefor", gtin(6)))).toBe(null);
  });

  it("babygrøt blir baby, ikke basisvare", () => {
    expect(assignMenyGroup(url("barn/babygrot/nestle", gtin(7))).group).toBe(
      "baby_mme",
    );
  });

  it("hver gruppe får sin kvote ved 20 hentinger", () => {
    const groups = [
      ["meieri/ost/jarlsberg", 6],
      ["kjott/bacon", 6],
      ["kolonial/havregryn", 6],
      ["barn/morsmelkerstatning", 6],
      ["drikke/brus/coca-cola", 6],
    ];
    const urls = [];
    let n = 100;
    for (const [path, count] of groups) {
      for (let i = 0; i < count; i++) urls.push(url(`${path}-${i}`, gtin(n++)));
    }
    const pool = buildGroupCandidates(urls);
    const chosen = selectBalancedCandidates(pool, { maxProducts: 20 });
    const counts = chosen.reduce((acc, c) => {
      acc[c.group] = (acc[c.group] || 0) + 1;
      return acc;
    }, {});
    expect(counts.ost_meieri).toBe(5);
    expect(counts.kjott_bacon).toBe(5);
    expect(counts.basisvarer).toBe(5);
    expect(counts.baby_mme).toBe(3);
    expect(counts.drikke_godt).toBe(2);
    expect(chosen).toHaveLength(20);
  });

  it("ett overlappende søkeord fyller ikke hele gruppekvoten", () => {
    const urls = [];
    for (let i = 0; i < 8; i++) urls.push(url(`meieri/ost/ost-${i}`, gtin(200 + i)));
    for (let i = 0; i < 8; i++)
      urls.push(url(`meieri/ost/jarlsberg-${i}`, gtin(300 + i)));
    const pool = buildGroupCandidates(urls);
    const chosen = selectBalancedCandidates(pool, { maxProducts: 6 });
    const perKeyword = chosen.reduce((acc, c) => {
      acc[c.keyword] = (acc[c.keyword] || 0) + 1;
      return acc;
    }, {});
    expect(chosen).toHaveLength(6);
    expect(perKeyword.ost).toBeLessThanOrEqual(3);
    expect(perKeyword.jarlsberg).toBeLessThanOrEqual(3);
    expect(perKeyword.ost + perKeyword.jarlsberg).toBe(6);
  });

  it("mest forfalt kontroll går først, aldri-kontrollerte rangeres i vinduet", () => {
    const urls = [];
    for (let i = 0; i < 6; i++) urls.push(url(`meieri/ost/ost-${i}`, gtin(400 + i)));
    const pool = buildGroupCandidates(urls);
    const now = Date.parse("2026-10-27T05:00:00Z");
    const checkedAt = new Map([
      [menyProductKey(url("meieri/ost/ost-0", gtin(400))), "2026-10-26T05:00:00Z"],
      [menyProductKey(url("meieri/ost/ost-1", gtin(401))), "2026-10-20T05:00:00Z"],
    ]);
    const chosen = selectBalancedCandidates(pool, {
      maxProducts: 6,
      checkedAt,
      now,
    });
    const urlsOrdered = chosen.map((c) => c.url);
    // Varen kontrollert for 7 dager siden er mest forfalt og går først.
    expect(urlsOrdered[0]).toContain("ost-1");
    // Deretter de fire som aldri er kontrollert.
    expect(urlsOrdered.slice(1, 5).every((u) => !/ost-(0|1)-/.test(u))).toBe(
      true,
    );
    // Varen kontrollert i går er minst forfalt og går sist.
    expect(urlsOrdered[5]).toContain("ost-0");
  });

  it("eksisterende varer kontrolleres på nytt selv med mange nye kandidater", () => {
    const urls = [];
    for (let i = 0; i < 60; i++)
      urls.push(url(`meieri/ost/ost-${i}`, gtin(800 + i)));
    const pool = buildGroupCandidates(urls);
    const now = Date.parse("2026-10-27T05:00:00Z");
    const checkedAt = new Map(
      [0, 1, 2].map((i) => [
        menyProductKey(url(`meieri/ost/ost-${i}`, gtin(800 + i))),
        "2026-10-22T05:00:00Z",
      ]),
    );
    const chosen = selectBalancedCandidates(pool, {
      maxProducts: 5,
      checkedAt,
      now,
    });
    expect(chosen).toHaveLength(5);
    // Alle tre eksisterende varene er forfalt og må kontrolleres på nytt.
    expect(chosen.filter((c) => checkedAt.has(c.key))).toHaveLength(3);
  });

  it("avslutter når max_products er mindre enn antall grupper", () => {
    const groups = [
      "meieri/ost/jarlsberg",
      "kjott/bacon",
      "kolonial/havregryn",
      "barn/morsmelkerstatning",
      "drikke/brus/coca-cola",
    ];
    const urls = [];
    let n = 900;
    for (const path of groups)
      for (let i = 0; i < 4; i++) urls.push(url(`${path}-${i}`, gtin(n++)));
    const pool = buildGroupCandidates(urls);
    for (let max = 1; max <= 5; max++) {
      const chosen = selectBalancedCandidates(pool, { maxProducts: max });
      expect(chosen).toHaveLength(max);
      expect(new Set(chosen.map((c) => c.key)).size).toBe(max);
    }
    expect(selectBalancedCandidates(pool, { maxProducts: 0 })).toHaveLength(0);
  });

  it("ny kjøring velger andre varer når utvalget er større enn vinduet", () => {
    const urls = [];
    for (let i = 0; i < 300; i++)
      urls.push(url(`meieri/ost/ost-${i}`, gtin(600 + i)));
    const run0 = buildGroupCandidates(urls, { runIndex: 0 })
      .filter((c) => c.group === "ost_meieri")
      .slice(0, 40)
      .map((c) => c.key);
    const run5 = buildGroupCandidates(urls, { runIndex: 5 })
      .filter((c) => c.group === "ost_meieri")
      .slice(0, 40)
      .map((c) => c.key);
    const shared = run5.filter((k) => run0.includes(k));
    expect(run5).toHaveLength(40);
    expect(shared.length).toBeLessThan(10);
  });

  it("varer kontrollert i forrige kjøring prioriteres bort i neste", () => {
    const urls = [];
    for (let i = 0; i < 60; i++)
      urls.push(url(`meieri/ost/ost-${i}`, gtin(700 + i)));
    // Fast klokke i begge kall. Kontrollen skjedde i forrige kjøring, like før
    // denne, og da skal varene ikke slå inn igjen med en gang.
    const now = Date.parse("2026-10-31T06:00:00Z");
    const first = selectBalancedCandidates(buildGroupCandidates(urls), {
      maxProducts: 5,
      now,
    });
    const checkedAt = new Map(
      first.map((c) => [c.key, "2026-10-31T05:00:00Z"]),
    );
    const second = selectBalancedCandidates(buildGroupCandidates(urls), {
      maxProducts: 5,
      checkedAt,
      now,
    });
    expect(second).toHaveLength(5);
    expect(second.filter((c) => first.some((f) => f.key === c.key))).toHaveLength(
      0,
    );
  });

  it("samme vare kommer ikke to ganger selv om to søkeord treffer", () => {
    const dupe = url("meieri/ost/norvegia", gtin(500));
    const pool = buildGroupCandidates([dupe, dupe, dupe]);
    const chosen = selectBalancedCandidates(pool, { maxProducts: 10 });
    expect(chosen).toHaveLength(1);
  });
});

describe("parsePackage – mengde per kapsel kontra dokumentert nettovekt", () => {
  const capsuleUrl =
    "https://meny.no/varer/drikke/kaffe/kaffekapsler/starbucks-7613036961721";

  it("10 × 5,7 g kaffekapsler gir 57 g totalt", () => {
    expect(
      parsePackage("Starbucks", "Starbucks Colombia 10 × 5,7 g kaffekapsler", {
        url: capsuleUrl,
        description: "Nettovekt 57 g",
      }),
    ).toEqual({
      quantity: 57,
      unit: "g",
      pack_count: 10,
      package_label: "10 × 5,7 g",
    });
  });

  it("samme regel når x-en har mellomrom", () => {
    expect(
      parsePackage("Nespresso", "Nespresso 10 x 5,7 g kaffekapsler", {
        description: "kaffekapsler",
      }),
    ).toEqual({
      quantity: 57,
      unit: "g",
      pack_count: 10,
      package_label: "10 × 5,7 g",
    });
  });

  it("dokumentert nettovekt for hele pakken blir stående som total", () => {
    expect(
      parsePackage("Nespresso", "Nespresso 10 stk 55 g", {
        description: "kaffekapsler. Nettovekt 55 g",
      }),
    ).toEqual({
      quantity: 55,
      unit: "g",
      pack_count: 10,
      package_label: "10 stk · 55 g",
    });
  });

  it("kategori/URL alene overstyrer ikke en tydelig mengdeangivelse", () => {
    expect(
      parsePackage("Kaffe", "Kaffebønner 500 g", {
        url: capsuleUrl,
        category: "Kaffekapsler",
      }),
    ).toEqual({
      quantity: 500,
      unit: "g",
      pack_count: 1,
      package_label: "500 g",
    });
  });

  it("motstridende opplysninger gir usikker pakning", () => {
    const parsed = parsePackage(
      "Starbucks",
      "Starbucks Colombia 10 × 5,7 g kaffekapsler",
      { url: capsuleUrl, description: "Nettovekt 50 g" },
    );
    expect(parsed.package_uncertain).toBe(true);
    expect(parsed.quantity).toBe(null);
  });

  it("bekreftet nettovekt gir fortsatt sikker pakning", () => {
    expect(
      parsePackage("Starbucks", "Starbucks Colombia 10 × 5,7 g kaffekapsler", {
        url: capsuleUrl,
        description: "Nettovekt 57 g",
      }),
    ).toEqual({
      quantity: 57,
      unit: "g",
      pack_count: 10,
      package_label: "10 × 5,7 g",
    });
  });
});

describe("fortsettelsespunkt og forfall for rotasjonen", () => {
  it("fortsetter forbi 200 synklogger", () => {
    expect(resolveRunCursor(250, 200)).toBe(250);
    expect(resolveRunCursor(1000, 200)).toBe(1000);
  });

  it("seedes fra logger når punktet mangler", () => {
    expect(resolveRunCursor(undefined, 42)).toBe(42);
    expect(resolveRunCursor(null, 200)).toBe(200);
    expect(resolveRunCursor(undefined, 0)).toBe(0);
  });

  it("tåler ugyldig punkt uten å stoppe rotasjonen", () => {
    expect(resolveRunCursor("abc", 7)).toBe(7);
    expect(resolveRunCursor(-5, 3)).toBe(3);
  });

  it("aldri-kontrollerte rangeres innenfor ferskhetsvinduet", () => {
    const now = Date.parse("2026-10-27T05:00:00Z");
    expect(dueScore(null, now)).toBeLessThan(7);
    expect(dueScore("2026-10-20T05:00:00Z", now)).toBeGreaterThan(
      dueScore(null, now),
    );
    expect(dueScore("2026-10-26T05:00:00Z", now)).toBeLessThan(
      dueScore(null, now),
    );
  });
});

describe("parsePackage – ordlyden avgjør, ikke vekten", () => {
  const capsuleUrl =
    "https://meny.no/varer/drikke/kaffe/kaffekapsler/starbucks-7613036961721";

  it("«10 × 5,7 g» gir 57 g", () => {
    expect(
      parsePackage("Starbucks", "Starbucks Colombia 10 × 5,7 g", {
        url: capsuleUrl,
        description: "Nettovekt 57 g",
      }),
    ).toEqual({
      quantity: 57,
      unit: "g",
      pack_count: 10,
      package_label: "10 × 5,7 g",
    });
  });

  it("«10 × 50 g» gir 500 g – vekten per enhet avgjør ikke", () => {
    expect(
      parsePackage("Kaffe", "Kaffe 10 × 50 g", { url: capsuleUrl, description: "Nettovekt 500 g" }),
    ).toEqual({
      quantity: 500,
      unit: "g",
      pack_count: 10,
      package_label: "10 × 50 g",
    });
  });

  it("«10 stk – nettovekt 20 g» gir 20 g", () => {
    expect(
      parsePackage("Nespresso", "Nespresso 10 stk – nettovekt 20 g", {
        description: "kaffekapsler",
      }),
    ).toEqual({
      quantity: 20,
      unit: "g",
      pack_count: 10,
      package_label: "10 stk · 20 g",
    });
  });

  it("«10 stk 57 g» uten dokumentert nettomengde er usikker", () => {
    expect(
      parsePackage("Nespresso", "Nespresso 10 stk 57 g", {
        description: "kaffekapsler",
      }).package_uncertain,
    ).toBe(true);
  });

  it("«10 stk 57 g» med dokumentert nettomengde gir 57 g", () => {
    expect(
      parsePackage("Nespresso", "Nespresso 10 stk 57 g", {
        description: "kaffekapsler. Nettovekt 57 g",
      }),
    ).toEqual({
      quantity: 57,
      unit: "g",
      pack_count: 10,
      package_label: "10 stk · 57 g",
    });
  });

  it("dokumentert nettomengde som motsier uttrykkelig mengde gir usikker", () => {
    const parsed = parsePackage("Kaffe", "Kaffe 10 × 50 g", {
      url: capsuleUrl,
      description: "Nettovekt 300 g",
    });
    expect(parsed.package_uncertain).toBe(true);
    expect(parsed.quantity).toBe(null);
  });
});

describe("kandidatvinduet skjuler aldri gamle priser", () => {
  const url = (path, gtin) => `https://meny.no/varer/${path}-${gtin}`;
  const gtin = (n) => String(4600000000000 + n);

  it("gammel vare utenfor vinduet vurderes før nye kandidater", () => {
    const urls = [];
    for (let i = 0; i < 300; i++) urls.push(url(`meieri/ost/ost-${i}`, gtin(i)));
    const oldUrl = url("meieri/ost/gammel-ost", gtin(900));
    urls.push(oldUrl);
    const oldKey = menyProductKey(oldUrl);

    // Uten kjennskap til eksisterende varer begrenses oppdagelsen til vinduet.
    const blind = buildGroupCandidates(urls, { window: 20, runIndex: 4 });
    expect(blind).toHaveLength(20);
    const blindHasOld = blind.some((c) => c.key === oldKey);

    // Med kjennskap til eksisterende varer tas den gamle varen alltid med.
    const pool = buildGroupCandidates(urls, {
      window: 20,
      runIndex: 4,
      existingKeys: new Set([oldKey]),
    });
    expect(pool.some((c) => c.key === oldKey)).toBe(true);
    expect(pool.length).toBe(blind.length + (blindHasOld ? 0 : 1));

    // Og med eldste kontroll går den foran de nye kandidatene.
    const now = Date.parse("2026-10-29T05:00:00Z");
    const chosen = selectBalancedCandidates(pool, {
      maxProducts: 5,
      checkedAt: new Map([[oldKey, "2026-09-29T05:00:00Z"]]),
      now,
    });
    expect(chosen).toHaveLength(5);
    expect(chosen[0].key).toBe(oldKey);
  });
});


describe("match-aware MENY discovery", () => {
  it("includes an exact barcode hint even in a one-product discovery window", () => {
    const a="https://meny.no/varer/kjott/kjottdeig-11111111";
    const b="https://meny.no/varer/kjott/kjottdeig-22222222";
    const pool=buildGroupCandidates([a,b],{window:1,priorityKeys:new Set(["meny:gtin:22222222"])});
    expect(pool.map(c=>c.url)).toEqual([b]);
  });
  it("never displaces an overdue existing price with a new barcode hint", () => {
    const a="https://meny.no/varer/kjott/kjottdeig-11111111";
    const b="https://meny.no/varer/kjott/kjottdeig-22222222";
    const oldKey="meny:gtin:11111111";
    const pool=buildGroupCandidates([a,b],{window:1,existingKeys:new Set([oldKey]),priorityKeys:new Set(["meny:gtin:22222222"])});
    const picked=selectBalancedCandidates(pool,{maxProducts:1,checkedAt:new Map([[oldKey,"2026-11-24T00:00:00Z"]]),now:Date.parse("2026-12-02T00:00:00Z")});
    expect(picked.map(c=>c.url)).toEqual([a]);
  });
});
