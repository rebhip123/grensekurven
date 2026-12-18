import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { handleExchangePreview } from "../../shared/exchangePreviewHandler.js";

export default async function(req: Request): Promise<Response> {
  return handleExchangePreview(req,{createClientFromRequest});
}
