import { LOCAL_FUEL_REPORTS_ENABLED } from "../../shared/fuelReportFeature.js";
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { COUNTRIES, validateReport, normalizeStation, recentOwnDuplicate } from "../../shared/fuelReportValidation.ts";

// Tar imot brukerrapporterte drivstoffpriser. Klienten kan aldri sette status:
// rapporten lagres alltid som "pending" og godkjennes kun av administrator.
export default async function(req) {
  if (!LOCAL_FUEL_REPORTS_ENABLED) return Response.json({ error: "Lokale drivstoffrapporter er midlertidig satt på pause." }, { status: 503 });
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Du må være innlogget." }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body) return Response.json({ error: "Ugyldig forespørsel." }, { status: 400 });

    const error = validateReport(body);
    if (error) return Response.json({ error }, { status: 400 });

    const photoUri =
      typeof body.photo_uri === "string" && body.photo_uri.length > 0 && body.photo_uri.length <= 500
        ? body.photo_uri
        : null;

    // Enkel spambeskyttelse: maks 10 rapporter per bruker per 24 timer
    const mine = await base44.asServiceRole.entities.FuelReports.filter(
      { created_by_id: user.id },
      { sort: "-created_date", limit: 15 }
    );
    const day = Date.now() - 24 * 3600 * 1000;
    const recentCount = (mine.items || []).filter((r) => new Date(r.created_date).getTime() > day).length;
    if (recentCount >= 10) {
      return Response.json(
        { error: "Du har sendt inn mange rapporter de siste 24 timene. Prøv igjen senere." },
        { status: 429 }
      );
    }

    if (recentOwnDuplicate(mine.items || [], body)) {
      return Response.json({ error: "Du har allerede rapportert denne prisen siste timen." }, { status: 429 });
    }

    // Duplikatvarsling: lignende rapport for samme drivstoff og stasjon de siste
    // 24 timene gir en advarsel, men blokkerer ikke (brukeren kan sende likevel).
    if (body.force !== true) {
      const similar = await base44.asServiceRole.entities.FuelReports.filter(
        { country: body.country, fuel: body.fuel },
        { sort: "-created_date", limit: 50 }
      );
      const target = normalizeStation(body.station_or_area);
      const dup = (similar.items || []).find(
        (r) =>
          normalizeStation(r.station_or_area) === target &&
          new Date(r.created_date).getTime() > day &&
          r.status !== "rejected"
      );
      if (dup) {
        return Response.json({
          status: "warning",
          message:
            "En lignende rapport for samme stasjon og drivstoff er nylig innsendt. Vil du sende inn likevel?",
        });
      }
    }

    const record = await base44.asServiceRole.entities.FuelReports.create({
      country: body.country,
      fuel: body.fuel,
      station_or_area: String(body.station_or_area).trim(),
      price: Number(body.price),
      currency: COUNTRIES[body.country],
      observed_at: new Date(body.observed_at).toISOString(),
      photo_uri: photoUri,
      status: "pending",
      source: "user_report",
      created_by_id: user.id,
    });

    return Response.json({
      status: "ok",
      id: record.id,
      message: "Takk! Rapporten er sendt og venter på godkjenning.",
    });
  } catch (error) {
    console.error("submitFuelReport failed", error);
    return Response.json({ error: "Rapporten kunne ikke lagres. Prøv igjen." }, { status: 500 });
  }
}