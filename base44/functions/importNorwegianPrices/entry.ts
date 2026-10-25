import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { syncMenyPrices } from "../../shared/norwegian.ts";

// Standard målvarer for norsk sammenligning (grensehandelsvarer)
const DEFAULT_KEYWORDS = [
  "cola", "pepsi", "kjottdeig", "karbonadedeig", "bacon", "kyllingfil",
  "gulost", "norvegia", "jarlsberg", "yoghurt", "skyr", "smor", "bremyk",
  "melk", "egg", "kaffe", "sjokolade", "kjempe", "potetgull", "chips",
  "appelsinjuice", "havregryn", "toalettpapir", "brunost", "polse",
];

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    const keywords = (Array.isArray(body.keywords) ? body.keywords : DEFAULT_KEYWORDS)
      .filter((k) => typeof k === "string" && k.trim())
      .map((k) => k.trim().toLowerCase())
      .slice(0, 30);
    const maxProducts = Math.min(Math.max(Number(body.max_products) || 30, 1), 60);
    const result = await syncMenyPrices(base44, { keywords, maxProducts });
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}