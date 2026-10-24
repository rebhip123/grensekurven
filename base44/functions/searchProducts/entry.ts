import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const q = (typeof body.q === "string" ? body.q : "").trim();
    if (!q) return Response.json({ items: [], rate: null });
    const products = (await base44.entities.Products.filter(
      { name: { $regex: q, $options: "i" } },
      { limit: 40 }
    )).items || [];
    const ids = products.map((p) => p.id);
    const observations = ids.length
      ? (await base44.entities.PriceObservations.filter(
          { product_id: { $in: ids }, is_current: true },
          { limit: 400 }
        )).items || []
      : [];
    const matches = ids.length
      ? (await base44.entities.ProductMatches.filter(
          { $or: [{ no_product_id: { $in: ids } }, { se_product_id: { $in: ids } }], status: "approved" },
          { limit: 200 }
        )).items || []
      : [];
    const relatedIds = matches
      .map((m) => (ids.includes(m.no_product_id) ? m.se_product_id : m.no_product_id))
      .filter((rid) => rid && !ids.includes(rid));
    const relatedProducts = relatedIds.length
      ? (await base44.entities.Products.filter({ id: { $in: relatedIds } }, { limit: 100 })).items || []
      : [];
    const relatedObservations = relatedIds.length
      ? (await base44.entities.PriceObservations.filter(
          { product_id: { $in: relatedIds }, is_current: true },
          { limit: 400 }
        )).items || []
      : [];
    const rate = (await base44.entities.ExchangeRates.filter({ currency: "SEK" }, { limit: 1 })).items?.[0] || null;
    return Response.json({
      items: products,
      observations,
      matches,
      related_products: relatedProducts,
      related_observations: relatedObservations,
      rate,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}