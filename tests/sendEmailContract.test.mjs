import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { handleSyncAlert } from "../base44/shared/syncAlert.js";

// Kontraktstest for Core.SendEmail-kallet.
//
// Grensesnittet som faktisk brukes i appen og i backend-versjonen:
//   obligatorisk: to
//   valgfritt:    from_name, subject, template_id, template_name, variables,
//                 body, html, text, attachments, category
// Med template_name leverer malen emne og brødtekst, og variables fyller
// {{plassholderne}}. Uten mal må emne og brødtekst (body/html) oppgis selv.
//
// I motsetning til den tidligere erstattede klienten godtar denne kontrollen
// ingenting: den avviser ukjente felt, manglende mottaker, ugyldig kategori,
// en mal som ikke finnes, og plassholdere som ikke fylles.

const ALLOWED_KEYS = new Set([
  "to",
  "from_name",
  "subject",
  "template_id",
  "template_name",
  "variables",
  "body",
  "html",
  "text",
  "attachments",
  "category",
]);
const CATEGORIES = new Set(["marketing", "transactional"]);

function validateMessage(message) {
  const errors = [];
  if (!message || typeof message !== "object" || Array.isArray(message))
    return ["meldingen er ikke et objekt"];

  for (const key of Object.keys(message))
    if (!ALLOWED_KEYS.has(key)) errors.push(`ukjent felt: ${key}`);

  if (typeof message.to !== "string" || !message.to.includes("@"))
    errors.push("to mangler eller er ikke en e-postadresse");

  const template =
    typeof message.template_name === "string" && message.template_name.trim()
      ? message.template_name.trim()
      : null;
  const hasSubject = typeof message.subject === "string" && message.subject.trim();
  const hasBody =
    (typeof message.body === "string" && message.body.trim()) ||
    (typeof message.html === "string" && message.html.trim());

  if (template) {
    if (!message.variables || typeof message.variables !== "object")
      errors.push("variables mangler sammen med template_name");
    else {
      for (const [key, value] of Object.entries(message.variables))
        if (value === null || value === undefined || value === "")
          errors.push(`variables.${key} er tom`);
    }
    const file = templateFile(template);
    if (!file) errors.push(`malen ${template} finnes ikke i base44/emails`);
    else
      for (const name of placeholders(file))
        if (!(name in (message.variables || {})))
          errors.push(`plassholderen {{${name}}} fylles ikke`);
  } else if (!(hasSubject && hasBody)) {
    errors.push("verken template_name eller subject + body/html er oppgitt");
  }

  if (message.category !== undefined && !CATEGORIES.has(message.category))
    errors.push(`ugyldig category: ${message.category}`);

  return errors;
}

function templateFile(name) {
  const path = fileURLToPath(
    new URL(`../base44/emails/${name}.html`, import.meta.url),
  );
  return existsSync(path) ? path : null;
}

function placeholders(path) {
  const source = readFileSync(path, "utf8");
  return [
    ...new Set(
      [...source.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map((m) => m[1]),
    ),
  ];
}

const ADMIN = { id: "u1", email: "admin@example.com", role: "admin" };

// Streng e-postklient: alt som ikke følger grensesnittet feiler testen.
function strictClient() {
  const sent = [];
  return {
    sent,
    findAdminEmail: async () => "drift@example.com",
    sendEmail: async (message) => {
      const errors = validateMessage(message);
      assert.deepEqual(errors, [], `SendEmail-kallet bryter grensesnittet: ${errors.join("; ")}`);
      sent.push(message);
      return { success: true };
    },
  };
}

test("utsendelsesgrenen kjøres og meldingen følger SendEmail-grensesnittet", async () => {
  const client = strictClient();
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { status: "partial", errors: ["Primat: timeout"], errors_text: "Primat: timeout" },
    findAdminEmail: client.findAdminEmail,
    sendEmail: client.sendEmail,
  });
  // Grenen må faktisk være kjørt – ikke hoppet over.
  assert.equal(client.sent.length, 1);
  assert.equal(result.body.notified, true);
  assert.equal(result.body.notify_reason, "sent");
  assert.equal(result.body.notify_to, "drift@example.com");

  const message = client.sent[0];
  assert.equal(message.to, "drift@example.com");
  assert.equal(message.template_name, "SyncAlert");
  assert.equal(message.category, "transactional");
  assert.deepEqual(Object.keys(message.variables).sort(), ["errors_text", "status"]);
  assert.equal(message.variables.status, "partial");
  assert.equal(message.variables.errors_text, "Primat: timeout");
  // Ingen utdatert/feil bruk av emne og brødtekst ved siden av malen.
  assert.equal("subject" in message, false);
  assert.equal("body" in message, false);
});

test("systemfeil sendes med samme grensesnitt og alle plassholdere fylt", async () => {
  const client = strictClient();
  await handleSyncAlert({
    user: ADMIN,
    sync: { status: "error" },
    findAdminEmail: client.findAdminEmail,
    sendEmail: client.sendEmail,
  });
  assert.equal(client.sent.length, 1);
  const message = client.sent[0];
  assert.equal(message.variables.status, "error");
  assert.equal(message.variables.errors_text, "Ingen feildetaljer");
  const file = templateFile("SyncAlert");
  assert.ok(file, "malen SyncAlert.html må finnes");
  assert.deepEqual(placeholders(file).sort(), ["errors_text", "status"]);
});

test("kontrollen avviser det den skal avvise", () => {
  const base = {
    to: "drift@example.com",
    template_name: "SyncAlert",
    variables: { status: "ok", errors_text: "ingen" },
  };
  assert.deepEqual(validateMessage(base), []);
  assert.deepEqual(validateMessage({ ...base, category: "transactional" }), []);
  // Negative kontroller: dette er ikke en klient som godtar alt.
  assert.ok(validateMessage({ ...base, ukjent: true }).length);
  assert.ok(validateMessage({ ...base, to: undefined }).length);
  assert.ok(validateMessage({ ...base, category: "drift" }).length);
  assert.ok(validateMessage({ ...base, template_name: "FinnesIkke" }).length);
  assert.ok(
    validateMessage({ ...base, variables: { status: "ok" } }).some((e) =>
      e.includes("errors_text"),
    ),
  );
  assert.ok(validateMessage({ ...base, variables: { ...base.variables, status: "" } }).length);
  assert.ok(validateMessage({}).length);
  // Emne + brødtekst er det dokumenterte alternativet uten mal.
  assert.deepEqual(validateMessage({ to: "drift@example.com", subject: "Hei", body: "<p>Hei</p>" }), []);
  assert.ok(validateMessage({ to: "drift@example.com", subject: "Hei" }).length);
});

test("ok-status sender ingenting til den strenge klienten", async () => {
  const client = strictClient();
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { status: "ok" },
    findAdminEmail: client.findAdminEmail,
    sendEmail: client.sendEmail,
  });
  assert.equal(result.body.notify_reason, "sync_ok");
  assert.equal(client.sent.length, 0);
});