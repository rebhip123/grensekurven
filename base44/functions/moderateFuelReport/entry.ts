import { LOCAL_FUEL_REPORTS_ENABLED } from "../../shared/fuelReportFeature.js";
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { COUNTRIES, PRICE_LIMITS, PUBLIC_SOURCE, fuelLabel, normalizeStation, validateReport } from "../../shared/fuelReportValidation.ts";

// Administratorbehandling av brukerrapporterte drivstoffpriser:
// approve = godkjenn og publiser i FuelPrices, reject = avvis (og fjern ev. publisert rad),
// update = rediger feil (synkroniserer publisert rad hvis rapporten allerede er godkjent).
export default async function(req) {
  if (!LOCAL_FUEL_REPORTS_ENABLED) return Response.json({ error: "Lokale drivstoffrapporter er midlertidig satt på pause." }, { status: 503 });
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Du må være innlogget." }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Kun administrator." }, { status: 403 });

    const body = await req.json().catch(() => null);
    const id = body?.id;
    const action = body?.action;
    if (!id || !["approve", "reject", "update"].includes(action)) {
      return Response.json({ error: "Ugyldig handling." }, { status: 400 });
    }

    let report = await base44.asServiceRole.entities.FuelReports.get(id);
    if (!report) return Response.json({ error: "Rapporten finnes ikke." }, { status: 404 });

    // Never trust a stale or malformed link to a public price. Check before
    // making any changes, including on rejection. Do not touch national rows.
    let linked = null;
    if (report.fuel_prices_id) {
      linked = await base44.asServiceRole.entities.FuelPrices.get(report.fuel_prices_id);
      if (!linked || linked.is_average !== false || linked.source !== PUBLIC_SOURCE ||
          linked.country !== report.country || linked.fuel !== report.fuel ||
          linked.currency !== COUNTRIES[report.country] ||
          normalizeStation(linked.station_or_area) !== normalizeStation(report.station_or_area) ||
          Number(linked.price) !== Number(report.price) ||
          Date.parse(linked.price_date) !== Date.parse(report.observed_at)) {
        return Response.json({ error: "Prislinken stemmer ikke med rapporten. Kontroller manuelt før behandling." }, { status: 409 });
      }
    }

    // Valgfrie feltendringer (rediger feil) – samme prisgrenser som ved innsending
    const fields = {};
    if (action !== "reject" && body.fields && typeof body.fields === "object") {
      if (body.fields.station_or_area != null && body.fields.station_or_area !== "") {
        const station = normalizeStation(body.fields.station_or_area);
        const original = String(body.fields.station_or_area).trim();
        if (!station || original.length > 100) {
          return Response.json({ error: "Ugyldig stasjon eller område." }, { status: 400 });
        }
        fields.station_or_area = original;
      }
      if (body.fields.price != null && body.fields.price !== "") {
        const price = Number(body.fields.price);
        const [min, max] = PRICE_LIMITS[report.fuel] || [1, 100];
        if (!isFinite(price) || price < min || price > max) {
          return Response.json(
            { error: `${fuelLabel(report.fuel)} må være mellom ${min} og ${max} per liter.` },
            { status: 400 }
          );
        }
        fields.price = price;
      }
      if (body.fields.observed_at != null && body.fields.observed_at !== "") {
        const d = new Date(body.fields.observed_at);
        if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 10 * 60 * 1000) {
          return Response.json({ error: "Ugyldig tidspunkt." }, { status: 400 });
        }
        fields.observed_at = d.toISOString();
      }
      report = { ...report, ...fields };
    }

    if (action !== "reject") {
      const error = validateReport(report);
      if (error || report.currency !== COUNTRIES[report.country] || report.source !== "user_report")
        return Response.json({ error: error || "Ugyldig kilde eller valuta." }, { status: 400 });
    }

    // Publiserer (eller synkroniserer) én FuelPrices-rad for en godkjent rapport.
    // Aldri landsgjennomsnitt: is_average er alltid false for brukerrapporter.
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
      let pubId = report.fuel_prices_id || null;
      if (pubId) {
        if (!linked) throw new Error("Mangler kontrollert prislink");
        await base44.asServiceRole.entities.FuelPrices.update(pubId, pub);
      }
      if (!pubId) {
        const created = await base44.asServiceRole.entities.FuelPrices.create(pub);
        pubId = created.id;
      }
      return pubId;
    };

    if (action === "approve") {
      const pubId = await publish();
      await base44.asServiceRole.entities.FuelReports.update(id, {
        ...fields,
        status: "approved",
        reviewed_at: new Date().toISOString(),
        fuel_prices_id: pubId,
      });
      return Response.json({ status: "ok", message: "Rapporten er godkjent og publisert." });
    }

    if (action === "reject") {
      if (report.fuel_prices_id) {
        await base44.asServiceRole.entities.FuelPrices.delete(report.fuel_prices_id);
      }
      await base44.asServiceRole.entities.FuelReports.update(id, {
        status: "rejected",
        reviewed_at: new Date().toISOString(),
        fuel_prices_id: null,
      });
      return Response.json({ status: "ok", message: "Rapporten er avvist." });
    }

    // action === "update": hvis rapporten allerede er godkjent, synkroniser publisert rad
    if (report.status === "approved") {
      const pubId = await publish();
      await base44.asServiceRole.entities.FuelReports.update(id, { ...fields, fuel_prices_id: pubId });
    } else if (Object.keys(fields).length) {
      await base44.asServiceRole.entities.FuelReports.update(id, fields);
    }
    return Response.json({ status: "ok", message: "Rapporten er oppdatert." });
  } catch (error) {
    console.error("moderateFuelReport failed", error);
    return Response.json({ error: "Rapporten kunne ikke behandles. Kontroller status før nytt forsøk." }, { status: 500 });
  }
}