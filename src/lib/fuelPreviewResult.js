const actions=new Set(["create","unchanged","skip_older","review_revision","review_duplicate","review_source_conflict"]);
export function checkFuelPreview(data){
  if(!data||typeof data!=="object")throw Error("Base44 returnerte tomt eller uleselig resultat. Ingen kontroll bekreftet.");
  if(data.status==="error"||data.error)throw Error([data.stage,data.error||"Kontrollen feilet"].filter(Boolean).join(": "));
  if(!["ok","review_required"].includes(data.status)||data.mode!=="preview"||!Array.isArray(data.created)||data.created.length!==0||!Array.isArray(data.plan)||data.plan.length!==4)throw Error("Uventet svar fra Base44. Ingen kontroll bekreftet.");
  const seen=new Set();
  for(const p of data.plan){
    const r=p?.row,key=r?.country+"|"+r?.fuel;
    if(!actions.has(p?.action)||!["NO","SE"].includes(r?.country)||!["bensin95","diesel"].includes(r?.fuel)||seen.has(key)||r.currency!==(r.country==="NO"?"NOK":"SEK")||typeof r.price!=="number"||!Number.isFinite(r.price)||r.price<5||r.price>60||!/^\d{4}-\d{2}-\d{2}$/.test(r.price_date)||r.is_average!==true)throw Error("Ugyldig prisplan. Ingen kontroll bekreftet.");
    seen.add(key);
  }
  if(data.status==="ok"&&data.plan.some(p=>p.action.startsWith("review_")))throw Error("Prisplan har uavklart avvik.");
  return data;
}
