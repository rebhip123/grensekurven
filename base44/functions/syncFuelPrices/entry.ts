import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { fetchSsb } from "../../shared/fuelImport.js";
import { fetchSweden } from "../../shared/fuelEuSource.ts";
import { handleFuelPreview } from "../../shared/fuelPreviewHandler.js";

// Preview only. Deliberately no write adapter, flag or scheduled workflow.
export default async function(req: Request): Promise<Response> {
  return handleFuelPreview(req, { createClientFromRequest, fetchSsb, fetchSweden });
}
