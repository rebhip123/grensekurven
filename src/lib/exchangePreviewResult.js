export function checkExchangePreview(result){
  if(!result||result.status!=="ok"||result.mode!=="preview"||!["create","update","unchanged"].includes(result.action)||
      result.currency!=="SEK"||result.source!=="norges-bank"||typeof result.rate!=="number"||
      !Number.isFinite(result.rate)||result.rate<30||result.rate>200||!(/^\d{4}-\d{2}-\d{2}$/.test(result.rate_date))||
      !Number.isFinite(Date.parse(result.rate_date))||new Date(result.rate_date).toISOString().slice(0,10)!==result.rate_date)
    throw Error("Uventet svar. Kurskontroll ikke bekreftet.");
  return result;
}
