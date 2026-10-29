import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  handleSyncAlert,
  normalizeSyncResult,
  alertNeeded,
  ALERT_TEMPLATE,
} from "../base44/shared/syncAlert.js";

const ADMIN = { id: "u1", email: "admin@example.com", role: "admin" };
const REGULAR = { id: "u2", email: "bruker@example.com", role: "user" };

// Erstatter e-postklienten: ingenting sendes ut, alt havner i `sent`.
function harness({ adminEmail = "drift@example.com", adminLookupThrows = false, sendThrows = false } = {}) {
  const sent = [];
  let lookups = 0;
  return {
    sent,
    get lookups() {
      return lookups;
    },
    findAdminEmail: async () => {
      lookups += 1;
      if (adminLookupThrows) throw new Error("oppslaget feilet");
      return adminEmail;
    },
    sendEmail: async (message) => {
      if (sendThrows) throw new Error("SMTP avviste meldingen");
      sent.push(message);
      return { success: true };
    },
  };
}

test("ok gir ingen feilvarsling", async () => {
  const mail = harness();
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { status: "ok", errors: [], errors_text: null },
    findAdminEmail: mail.findAdminEmail,
    sendEmail: mail.sendEmail,
  });
  assert.equal(result.httpStatus, 200);
  assert.equal(result.body.sync_status, "ok");
  assert.equal(result.body.notified, false);
  assert.equal(result.body.notify_reason, "sync_ok");
  assert.equal(result.body.notify_error, null);
  assert.equal(mail.sent.length, 0);
  assert.equal(mail.lookups, 0, "mottaker skal ikke slås opp når synken er ok");
});

test("partial varsles, og synkstatus og feil beholdes uendret", async () => {
  const mail = harness();
  const errors = ["Primat: timeout", "Svenske butikktilbud: ukjent prisformat"];
  const errorsText = errors.join(" | ");
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { status: "partial", errors, errors_text: errorsText },
    findAdminEmail: mail.findAdminEmail,
    sendEmail: mail.sendEmail,
  });
  assert.equal(result.body.sync_status, "partial");
  assert.equal(result.body.sync_errors_text, errorsText);
  assert.equal(result.body.notified, true);
  assert.equal(result.body.notify_reason, "sent");
  assert.equal(mail.sent.length, 1);
  const message = mail.sent[0];
  assert.equal(message.to, "drift@example.com");
  assert.equal(message.template_name, ALERT_TEMPLATE);
  assert.equal(message.category, "transactional");
  assert.equal(message.variables.status, "partial");
  assert.equal(message.variables.errors_text, errorsText);
});

test("error varsles med status error", async () => {
  const mail = harness();
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { status: "error", errors: ["Valutakurs: 503"], errors_text: "Valutakurs: 503" },
    findAdminEmail: mail.findAdminEmail,
    sendEmail: mail.sendEmail,
  });
  assert.equal(result.body.sync_status, "error");
  assert.equal(result.body.notified, true);
  assert.equal(mail.sent[0].variables.status, "error");
  assert.equal(mail.sent[0].variables.errors_text, "Valutakurs: 503");
});

test("kastet synk uten status regnes som error og varsles", async () => {
  const mail = harness();
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { error: "syncAllPrices kastet: TypeError" },
    findAdminEmail: mail.findAdminEmail,
    sendEmail: mail.sendEmail,
  });
  assert.equal(result.body.sync_status, "error");
  assert.equal(result.body.sync_errors_text, "syncAllPrices kastet: TypeError");
  assert.equal(result.body.notified, true);

  const missing = normalizeSyncResult(undefined);
  assert.equal(missing.status, "error");
  assert.equal(missing.errors_text, null);
  assert.equal(alertNeeded(missing), true);
  assert.equal(alertNeeded(normalizeSyncResult({ status: "ok" })), false);
});

test("ukjent status varsles og beholdes som den er", async () => {
  const mail = harness();
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { status: "not_configured" },
    findAdminEmail: mail.findAdminEmail,
    sendEmail: mail.sendEmail,
  });
  assert.equal(result.body.sync_status, "not_configured");
  assert.equal(mail.sent[0].variables.errors_text, "Ingen feildetaljer");
});

test("avvist tilgang gir 401 og 403 uten oppslag eller utsending", async () => {
  const anonymous = harness();
  const noUser = await handleSyncAlert({
    user: null,
    sync: { status: "error", errors_text: "noe" },
    findAdminEmail: anonymous.findAdminEmail,
    sendEmail: anonymous.sendEmail,
  });
  assert.equal(noUser.httpStatus, 401);
  assert.equal(noUser.body.error, "Unauthorized");
  assert.equal(anonymous.sent.length, 0);
  assert.equal(anonymous.lookups, 0);

  const regular = harness();
  const forbidden = await handleSyncAlert({
    user: REGULAR,
    sync: { status: "error", errors_text: "noe" },
    findAdminEmail: regular.findAdminEmail,
    sendEmail: regular.sendEmail,
  });
  assert.equal(forbidden.httpStatus, 403);
  assert.equal(forbidden.body.error, "Forbidden");
  assert.equal(regular.sent.length, 0);
  assert.equal(regular.lookups, 0);
});

test("manglende mottaker rapporteres uten å miste synkresultatet", async () => {
  for (const adminEmail of [null, ""]) {
    const mail = harness({ adminEmail });
    const result = await handleSyncAlert({
      user: ADMIN,
      sync: { status: "partial", errors_text: "MENY: 520" },
      findAdminEmail: mail.findAdminEmail,
      sendEmail: mail.sendEmail,
    });
    assert.equal(result.httpStatus, 200);
    assert.equal(result.body.sync_status, "partial");
    assert.equal(result.body.sync_errors_text, "MENY: 520");
    assert.equal(result.body.notified, false);
    assert.equal(result.body.notify_reason, "missing_recipient");
    assert.ok(result.body.notify_error.includes("administrator"));
    assert.equal(mail.sent.length, 0);
  }
});

test("feil i mottakeroppslaget rapporteres særskilt", async () => {
  const mail = harness({ adminLookupThrows: true });
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { status: "error", errors_text: "Primat: 500" },
    findAdminEmail: mail.findAdminEmail,
    sendEmail: mail.sendEmail,
  });
  assert.equal(result.httpStatus, 200);
  assert.equal(result.body.sync_status, "error");
  assert.equal(result.body.notify_reason, "recipient_lookup_failed");
  assert.equal(result.body.notify_error, "oppslaget feilet");
  assert.equal(mail.sent.length, 0);
});

test("e-postfeil gir tydelig varselstatus og beholder synkresultatet", async () => {
  const mail = harness({ sendThrows: true });
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: { status: "partial", errors_text: "Nordby: ukjent prisformat" },
    findAdminEmail: mail.findAdminEmail,
    sendEmail: mail.sendEmail,
  });
  assert.equal(result.httpStatus, 200);
  assert.equal(result.body.sync_status, "partial");
  assert.equal(result.body.sync_errors_text, "Nordby: ukjent prisformat");
  assert.equal(result.body.notified, false);
  assert.equal(result.body.notify_reason, "email_failed");
  assert.equal(result.body.notify_error, "SMTP avviste meldingen");
  assert.equal(result.body.notify_to, "drift@example.com");
  assert.equal(mail.sent.length, 0);
});

test("mottaker hentes fra serveren, aldri fra kallet", async () => {
  const mail = harness();
  const result = await handleSyncAlert({
    user: ADMIN,
    sync: {
      status: "error",
      errors_text: "noe",
      to: "angriper@example.com",
      recipient: "angriper@example.com",
      email: "angriper@example.com",
      admin_email: "angriper@example.com",
      findAdminEmail: "angriper@example.com",
    },
    findAdminEmail: mail.findAdminEmail,
    sendEmail: mail.sendEmail,
  });
  assert.equal(result.body.notify_to, "drift@example.com");
  assert.equal(mail.sent.length, 1);
  assert.equal(mail.sent[0].to, "drift@example.com");
});

test("arbeidsflyten har én varslingsvei via backend-funksjonen", () => {
  const raw = readFileSync("base44/workflows/DailyPriceSync.jsonc", "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join("\n");
  const workflow = JSON.parse(raw);
  const tasks = workflow.definition.do.map((task) => {
    const [name] = Object.keys(task);
    return { name, ...task[name] };
  });
  const calls = tasks.map((task) => task.call).filter(Boolean);
  assert.deepEqual(calls.includes("send_email"), false, "arbeidsflyten skal ikke sende e-post selv");
  const alert = tasks.find((task) => task.name === "alert");
  assert.equal(alert.call, "invoke_backend_function");
  assert.equal(alert.with.function_name, "notifySyncError");
  assert.equal(alert.with.args.status, "${ .sync_all.status }");
  assert.equal(alert.with.args.errors_text, "${ .sync_all.errors_text }");
  assert.equal(alert.then, "end");
  const trigger = workflow.trigger.config;
  assert.equal(trigger.cron_expression, "0 6 * * *");
  assert.equal(trigger.timezone, "Europe/Oslo");
});