import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { previewMmeSources } from "../../shared/mmeSourcePreview.js";

// Manuell, admin-beskyttet lesekontroll. Ingen service-rolle, entitetsskriving,
// import, kursinnhenting, e-post eller kobling til den planlagte jobben.
export default async function (req) {
  if (req.method !== "POST")
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } });
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me()
      .catch((e) => e?.status === 401 ? null : Promise.reject(e));
    // Ingen URL, søkeord eller annen input fra kallet brukes i kildeprøven.
    const result = await previewMmeSources({ user });
    return Response.json(result.body, { status: result.httpStatus });
  } catch {
    return Response.json({ error: "Kildekontrollen kunne ikke gjennomføres" }, { status: 500 });
  }
}
