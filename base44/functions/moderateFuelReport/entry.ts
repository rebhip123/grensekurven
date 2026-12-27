import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { handleModerateFuelReport } from "../../shared/fuelReportHandlers.js";

// Administratorbehandling av brukerrapporterte drivstoffpriser.
export default async function(req) {
  return handleModerateFuelReport(req, { createClientFromRequest });
}
