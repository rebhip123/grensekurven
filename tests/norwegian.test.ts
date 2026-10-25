import { describe, it, expect } from "vitest";
import { parsePackage } from "../base44/shared/norwegian.ts";
import {
  computeUnitPrice,
  resolvePrimatPackage,
} from "../base44/shared/matching.ts";
import { storeOptions } from "../base44/shared/catalog.js";
import { buildCatalogRows } from "../src/lib/catalog.js";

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
  const observation = (productId, country, currency, price) => ({
    product_id: productId,
    store_country: country,
    store_name: country === "NO" ? "MENY (nettbutikk)" : "Coop",
    currency,
    price,
    price_type: "regular",
    is_current: true,
    confirmed_at: "2026-10-25T02:01:44Z",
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
    rate: { rate: 94.03 },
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