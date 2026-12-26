import {
  COUNTRIES,
  PRICE_LIMITS,
  PUBLIC_SOURCE,
  fuelLabel,
  normalizeStation,
  validatePhotoUri,
  validateReport,
} from "./fuelReportValidation.ts";
import { readLinkedUserFuelPrice, FuelPriceLinkConflict } from "./fuelReportLink.js";

const DAY_MS = 24 * 3600 * 1000;
const MAX_REPORTS_PER_DAY = 10;

async function readAuthenticatedUser(base44) {
  try {
    return await base44.auth.me();
  } catch (error) {
    if (error?.status === 401 || error?.response?.status === 401) return null;
    throw error;
  }
}

// Tar imot brukerrapporterte drivstoffpriser. Klienten kan aldri sette status,
// source eller currency: rapporten lagres alltid som "pending" med serverstyrt valuta.
export async function handleSubmitFuelReport(
  req,
  { createClientFromRequest, clock = Date.now }
) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await readAuthenticatedUser(base44);
    if (!user) return Response.json({ error: "Du må være innlogget." }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "Ugyldig forespørsel." }, { status: 400 });
    }

    const now = clock();
    const error = validateReport(body, now);
    if (error) return Response.json({ error }, { status: 400 });

    const photoError = validatePhotoUri(body.photo_uri);
    if (photoError) return Response.json({ error: photoError }, { status: 400 });

    const photoUri =
      typeof body.photo_uri === "string" && body.photo_uri.trim().length > 0
        ? body.photo_uri.trim()
        : null;

    // Enkel spambeskyttelse: maks 10 rapporter per bruker per 24 timer
    const mine = await base44.asServiceRole.entities.FuelReports.filter(
      { created_by_id: user.id },
      { sort: "-created_date", limit: 15 }
    );
    const dayAgo = now - DAY_MS;
    const recentCount = (mine.items || []).filter(
      (r) => new Date(r.created_date).getTime() > dayAgo
    ).length;
    if (recentCount >= MAX_REPORTS_PER_DAY) {
      return Response.json(
        { error: "Du har sendt inn mange rapporter de siste 24 timene. Prøv igjen senere." },
        { status: 429 }
      );
    }

    // Duplikatvarsling: lignende rapport for samme drivstoff og stasjon de siste
    // 24 timene gir en advarsel, men blokkerer ikke (brukeren kan sende likevel).
    if (!body.force) {
      const similar = await base44.asServiceRole.entities.FuelReports.filter(
        { country: body.country, fuel: body.fuel },
        { sort: "-created_date", limit: 50 }
      );
      const target = normalizeStation(body.station_or_area);
      const dup = (similar.items || []).find(
        (r) =>
          normalizeStation(r.station_or_area) === target &&
          new Date(r.created_date).getTime() > dayAgo &&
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

    const stationClean = String(body.station_or_area).replace(/\s+/g, " ").trim();
    const record = await base44.asServiceRole.entities.FuelReports.create({
      country: body.country,
      fuel: body.fuel,
      station_or_area: stationClean,
      price: Number(String(body.price).trim().replace(",", ".")),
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
    return Response.json({ error: error.message }, { status: 500 });
  }
}

// Administratorbehandling av brukerrapporterte drivstoffpriser:
// approve = godkjenn og publiser i FuelPrices (alltid is_average: false),
// reject = avvis (og fjern ev. egen koblet brukerrapport-rad),
// update = rediger feil (synkroniserer publisert rad hvis rapporten allerede er godkjent).
export async function handleModerateFuelReport(
  req,
  { createClientFromRequest, clock = Date.now }
) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await readAuthenticatedUser(base44);
    if (!user) return Response.json({ error: "Du må være innlogget." }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Kun administrator." }, { status: 403 });

    const body = await req.json().catch(() => null);
    const id = body?.id;
    const action = body?.action;
    if (!id || typeof id !== "string" || !["approve", "reject", "update"].includes(action)) {
      return Response.json({ error: "Ugyldig handling." }, { status: 400 });
    }

    let report = await base44.asServiceRole.entities.FuelReports.get(id);
    if (!report) return Response.json({ error: "Rapporten finnes ikke." }, { status: 404 });

    let linkedPrice;
    try {
      linkedPrice = await readLinkedUserFuelPrice(base44.asServiceRole.entities.FuelPrices, report);
    } catch (error) {
      if (error instanceof FuelPriceLinkConflict) {
        return Response.json({ error: error.message }, { status: 409 });
      }
      throw error;
    }

    const now = clock();
    const fields = {};
    if (body.fields && typeof body.fields === "object") {
      if (body.fields.station_or_area != null && body.fields.station_or_area !== "") {
        const raw = String(body.fields.station_or_area);
        const original = raw.replace(/\s+/g, " ").trim();
        if (!normalizeStation(original) || original.length > 100 || /[\x00-\x1f\x7f]/.test(raw)) {
          return Response.json({ error: "Ugyldig stasjon eller område." }, { status: 400 });
        }
        fields.station_or_area = original;
      }
      if (body.fields.price != null && body.fields.price !== "") {
        const price = Number(String(body.fields.price).trim().replace(",", "."));
        const [min, max] = PRICE_LIMITS[report.fuel] || [1, 100];
        if (!Number.isFinite(price) || price < min || price > max) {
          return Response.json(
            { error: `${fuelLabel(report.fuel)} må være mellom ${min} og ${max} per liter.` },
            { status: 400 }
          );
        }
        fields.price = price;
      }
      if (body.fields.observed_at != null && body.fields.observed_at !== "") {
        const d = new Date(body.fields.observed_at);
        if (Number.isNaN(d.getTime()) || d.getTime() > now + 10 * 60 * 1000) {
          return Response.json({ error: "Ugyldig tidspunkt." }, { status: 400 });
        }
        fields.observed_at = d.toISOString();
      }
      if (Object.keys(fields).length) {
        await base44.asServiceRole.entities.FuelReports.update(id, fields);
        report = { ...report, ...fields };
      }
    }

    const publish = async () => {
      const pub = {
        country: report.country,
        fuel: report.fuel,
        price: Number(report.price),
        currency: COUNTRIES[report.country],
        station_or_area: report.station_or_area || null,
        is_average: false,
        source: PUBLIC_SOURCE,
        price_date: report.observed_at,
      };
      let pubId = linkedPrice?.id || null;
      if (pubId) await base44.asServiceRole.entities.FuelPrices.update(pubId, pub);
      if (!pubId) {
        const created = await base44.asServiceRole.entities.FuelPrices.create(pub);
        pubId = created.id;
      }
      return pubId;
    };

    if (action === "approve") {
      const pubId = await publish();
      await base44.asServiceRole.entities.FuelReports.update(id, {
        status: "approved",
        reviewed_at: new Date(now).toISOString(),
        fuel_prices_id: pubId,
      });
      return Response.json({ status: "ok", message: "Rapporten er godkjent og publisert." });
    }

    if (action === "reject") {
      if (linkedPrice) {
        await base44.asServiceRole.entities.FuelPrices.delete(linkedPrice.id);
      }
      await base44.asServiceRole.entities.FuelReports.update(id, {
        status: "rejected",
        reviewed_at: new Date(now).toISOString(),
        fuel_prices_id: null,
      });
      return Response.json({ status: "ok", message: "Rapporten er avvist." });
    }

    if (report.status === "approved") {
      const pubId = await publish();
      await base44.asServiceRole.entities.FuelReports.update(id, { fuel_prices_id: pubId });
    }
    return Response.json({ status: "ok", message: "Rapporten er oppdatert." });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
