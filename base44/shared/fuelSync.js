import { planImport } from "./fuelImport.js";
const bad=new Set(["review_duplicate","review_revision","review_source_conflict"]);
export function rowsFromResponse(response){
  const rows=Array.isArray(response)?response:response?.items;
  if(!Array.isArray(rows)||rows.length>=200||response?.has_more||response?.next_cursor)throw Error("Ufullstendig prisgrunnlag; stopp");
  return rows;
}
export async function syncNationalFuel({incoming,read,create,apply=false,now=Date.now()}){
  if(incoming.length!==4||new Set(incoming.map(r=>r.country+"|"+r.fuel)).size!==4)throw Error("Forventer fire landsgjennomsnitt");
  const existing=(await Promise.all(incoming.map(r=>read(r)))).flatMap(rowsFromResponse);
  const plan=planImport(incoming,existing,now);
  if(plan.some(p=>bad.has(p.action)))return {status:"review_required",mode:apply?"apply":"preview",created:[],plan};
  const result={status:"ok",mode:apply?"apply":"preview",created:[],plan};
  if(!apply)return result;
  // One scheduled writer only. Re-read immediately before every append.
  // No database transaction/unique constraint is assumed.
  for(const entry of plan.filter(p=>p.action==="create")){
    let stage="read_before_write";
    try{
    const latest=planImport([entry.row],rowsFromResponse(await read(entry.row)),now)[0];
    if(latest.action==="unchanged"||latest.action==="skip_older")continue;
    if(latest.action!=="create"){result.status="review_required";return result}
    stage="create";
    const created=await create(entry.row);
    if(!created?.id)throw Error("Opprettelse ikke bekreftet; kontroller manuelt før ny kjøring");
    result.created.push({id:created.id,country:entry.row.country,fuel:entry.row.fuel,price_date:entry.row.price_date});
    stage="read_after_write";
    const checked=planImport([entry.row],rowsFromResponse(await read(entry.row)),now)[0];
    if(checked.action!=="unchanged"){result.status="review_required";return result}
    }catch{
      // A failed response may conceal a committed write. Stop the batch and
      // preserve confirmed IDs; do not retry a potentially completed append.
      return {...result,status:"review_required",failure:{stage,country:entry.row.country,fuel:entry.row.fuel,price_date:entry.row.price_date,write_may_have_committed:stage!=="read_before_write"}};
    }
  }
  return result;
}
