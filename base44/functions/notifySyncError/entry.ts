import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { handleSyncAlert } from "../../shared/syncAlert.js";

// Sender feilvarsel for den daglige prissynkroniseringen. Kalles av arbeidsflyten
// etter synken, og er den eneste varslingsveien – synkfunksjonen sender selv
// ingen e-post.
//
// Endepunktet er admin-beskyttet fordi hvem som helst kan nå URL-en. Mottakeren
// slås opp på serveren fra administratorkontoene; en adresse i kallet ignoreres.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e?.status === 401 ? null : Promise.reject(e)));
    const payload = await req.json().catch(() => ({}));

    const result = await handleSyncAlert({
      user,
      sync: payload,
      findAdminEmail: async () => {
        const admins =
          (await base44.asServiceRole.entities.User.filter(
            { role: "admin" },
            "-created_date",
            10,
          )) || [];
        return (
          admins
            .map((admin) => admin?.email)
            .find((email) => typeof email === "string" && email.includes("@")) ||
          null
        );
      },
      sendEmail: (message) =>
        base44.asServiceRole.integrations.Core.SendEmail(message),
    });

    // Varselfeil skal kunne leses i Logs, ikke bare i arbeidsflytens siste steg.
    const { notified, notify_reason, notify_error } = result.body;
    if (result.httpStatus === 200 && !notified && notify_reason !== "sync_ok")
      console.error(
        `Prissynk-varsel ikke sendt (${notify_reason}): ${notify_error || "ukjent årsak"}`,
      );

    return Response.json(result.body, { status: result.httpStatus });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}