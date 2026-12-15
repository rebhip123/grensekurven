export const FEEDBACK_REASONS = Object.freeze({
  wrong_price: "Prisen stemmer ikke",
  expired_offer: "Tilbudet er avsluttet",
  wrong_package: "Feil pakning eller vare",
  wrong_store: "Feil butikk",
  missing_terms: "Vilkår mangler",
});
const validId = id => typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
const fail = (httpStatus, error) => ({httpStatus, body:{error}});

// Reports are private signals, never prices. Do not accept user price values,
// user IDs, status, free text or attachments. The snapshot is server-derived.
export async function submitGroceryPriceFeedback({user, body, reports, observations, now=Date.now()}) {
  if (!user?.id || !validId(user.id)) return fail(401,"Logg inn for å melde fra.");
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length !== 2 || !validId(body.observation_id) ||
      typeof body.reason !== "string" || !Object.hasOwn(FEEDBACK_REASONS,body.reason))
    return fail(400,"Velg en pris og årsak.");
  const page=await reports.filter({reporter_id:user.id},{sort:"-created_date",limit:6});
  if (!Array.isArray(page?.items) || page.items.length>6 || (page.next_cursor && page.items.length<5) ||
      page.items.some(r=>r.reporter_id!==user.id || !Number.isFinite(Date.parse(r.created_date))))
    return fail(503,"Rapportkontrollen er utilgjengelig.");
  const recent=page.items.filter(r=>Date.parse(r.created_date)>now-86400000);
  if (recent.some(r=>r.observation_id===body.observation_id && r.reason===body.reason))
    return {httpStatus:200,body:{status:"already_reported"}};
  if (recent.length>=5) return fail(429,"Maks fem rapporter per døgn.");
  const obs=await observations.get(body.observation_id);
  if (!obs || obs.id!==body.observation_id || obs.is_current!==true || obs.is_demo || obs.is_sample ||
      !validId(obs.product_id) || !validId(obs.store_id) ||
      !["SEK","NOK"].includes(obs.currency) ||
      typeof obs.price!=="number" || !Number.isFinite(obs.price) || obs.price<=0)
    return fail(404,"Denne prisposten kan ikke rapporteres.");
  // The service layer has no update access to price observations here.
  await reports.create({reporter_id:user.id,observation_id:obs.id,product_id:obs.product_id,
    store_id:obs.store_id,store_name:String(obs.store_name||"").slice(0,150),
    currency:obs.currency,reported_price:obs.price,price_basis:String(obs.price_basis||"").slice(0,30),
    confirmed_at_snapshot:String(obs.confirmed_at||"").slice(0,40),
    reason:body.reason,status:"pending"});
  return {httpStatus:200,body:{status:"ok"}};
}
