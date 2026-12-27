import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { handleSubmitFuelReport } from "../../shared/fuelReportHandlers.js";

// Tar imot brukerrapporterte drivstoffpriser. Klienten kan aldri sette status:
// rapporten lagres alltid som "pending" og godkjennes kun av administrator.
export default async function(req) {
  return handleSubmitFuelReport(req, { createClientFromRequest });
}
