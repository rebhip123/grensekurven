import test from "node:test";
import assert from "node:assert/strict";
import { safeReturnTo, withReturnTo } from "../src/lib/authReturnTo.js";
import { claimOnce, releaseOnce, pageStillApplies } from "../src/lib/uiGuards.js";

const ORIGIN = "https://pastel-smart-grense-handel.base44.app";

function withSearch(search) {
  globalThis.window = { location: { origin: ORIGIN, search } };
  return safeReturnTo();
}

test("trygg intern retursti bevares fra både returnTo og from_url", () => {
  assert.equal(withSearch("?returnTo=%2Fhandleliste"), "/handleliste");
  assert.equal(
    withSearch("?returnTo=%2Fprodukt%2Fabc%3Fq%3Dkaffe"),
    "/produkt/abc?q=kaffe",
  );
  assert.equal(
    withSearch(`?from_url=${encodeURIComponent(`${ORIGIN}/produkt/xyz`)}`),
    "/produkt/xyz",
  );
});

test("returnTo vinner over from_url, og bootstrap-parametre strippes", () => {
  const both = withSearch(
    `?returnTo=%2Fhandleliste&from_url=${encodeURIComponent(`${ORIGIN}/produkt/annet`)}`,
  );
  assert.equal(both, "/handleliste");
  assert.equal(
    withSearch("?returnTo=%2Fhandleliste%3Faccess_token%3Dhemmelig"),
    "/handleliste",
  );
});

test("fremmede returadresser avvises til forsiden", () => {
  for (const raw of [
    "https://evil.example/phish",
    "https://annet-base44-app.base44.app/handleliste",
    "//evil.example/handleliste",
    "/\\evil.example/handleliste",
    "javascript:alert(1)",
    "http:evil.example",
  ]) {
    assert.equal(
      withSearch(`?returnTo=${encodeURIComponent(raw)}`),
      "/",
      `skal avvises: ${raw}`,
    );
  }
  // Uten parametre går vi til forsiden; ullesbare verdier blir aldri en
  // ekstern adresse, bare en relativ sti på eget domene.
  assert.equal(withSearch(""), "/");
  const garbage = withSearch("?returnTo=%%%");
  assert.ok(garbage.startsWith("/") && !garbage.startsWith("//"));
});

test("returadressen bygges inn i hele innloggingsrunden", () => {
  // Forsiden legges aldri i nettadressen.
  assert.equal(withReturnTo("/login", "/"), "/login");
  assert.equal(withReturnTo("/login", null), "/login");
  assert.equal(withReturnTo("/login", undefined), "/login");
  // Glemt passord → tilbake til innlogging beholder målet.
  assert.equal(
    withReturnTo("/forgot-password", "/handleliste"),
    "/forgot-password?returnTo=%2Fhandleliste",
  );
  assert.equal(
    withReturnTo("/login", "/produkt/abc?q=kaffe"),
    "/login?returnTo=%2Fprodukt%2Fabc%3Fq%3Dkaffe",
  );
  assert.equal(
    withReturnTo("/forgot-password", "/handleliste"),
    withReturnTo("/forgot-password", "/handleliste"),
  );
  // Eksisterende parametre (f.eks. reset-token) bevares.
  const reset = withReturnTo("/reset-password?token=abc", "/handleliste");
  assert.match(reset, /^\/reset-password\?token=abc&returnTo=%2Fhandleliste$/);
});

test("returadressen inneholder bare sti og søk – aldri antall eller privat pris", () => {
  const target = "/produkt/6ae3416c92f7b4d0f7cffa52";
  const link = withReturnTo("/login", target);
  assert.equal(link, `/login?returnTo=${encodeURIComponent(target)}`);
  assert.ok(!/qty|quantity|antall|personal|pris/i.test(link));
});

test("dobbel innsending slipper bare første forsøk gjennom", () => {
  const holder = { current: false };
  assert.equal(claimOnce(holder), true);
  assert.equal(claimOnce(holder), false);
  releaseOnce(holder);
  assert.equal(claimOnce(holder), true);
  assert.equal(claimOnce(null), false);
});

test("svar på «Vis flere» fra et byttet filter forkastes", () => {
  assert.equal(pageStillApplies("land=NO&kategori=kaffe", "land=NO&kategori=kaffe"), true);
  assert.equal(pageStillApplies("land=NO&kategori=kaffe", "land=SE"), false);
  assert.equal(pageStillApplies("land=SE&butikk=x", "land=SE"), false);
});