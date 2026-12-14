// Hent alle sider, men stopp med en synlig feil hvis API-et ikke kan gi et komplett resultat.
// Sikkerhetsgrensen forhindrer uendelige løkker; den returnerer aldri en umerket delliste.
export async function loadAll(entity, query, options, maxPages = 100) {
  const items = [];
  const seen = new Set();
  let cursor = null;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await entity.filter(
      query,
      cursor ? { ...options, cursor } : options,
    );
    if (!Array.isArray(result?.items)) {
      throw new Error("Ugyldig svar ved innlasting av sammenligninger");
    }
    items.push(...result.items);
    if (result.has_more === false || (!result.has_more && !result.next_cursor)) {
      return items;
    }
    const next = result.next_cursor;
    if (!next || seen.has(next)) {
      throw new Error("Ugyldig sidepeker ved innlasting av sammenligninger");
    }
    seen.add(next);
    cursor = next;
  }
  throw new Error("Sidegrensen nådd før alle sammenligninger ble hentet");
}

// Keep reviewed product queries bounded. Fail the entire load rather than
// silently using incomplete or inconsistent group data.
export async function loadReviewedRows(entity,field,ids,options,chunkSize=50){
 if(!["id","product_id"].includes(field)||!Number.isInteger(chunkSize)||chunkSize<1||chunkSize>100)
  throw new Error("Ugyldig varegruppeforespørsel");
 const unique=[...new Set(ids)];
 if(unique.some(id=>typeof id!=="string"||!id))throw new Error("Ugyldig vare-ID");
 const all=[],seen=new Set();
 for(let i=0;i<unique.length;i+=chunkSize){
  const chunk=unique.slice(i,i+chunkSize),expected=new Set(chunk);
  const rows=await loadAll(entity,{[field]:{$in:chunk}},options);
  for(const row of rows){
   if(!row?.id||!expected.has(row[field])||seen.has(row.id))
    throw new Error("Ufullstendig eller motstridende varegruppedata");
   seen.add(row.id);all.push(row);
  }
  if(field==="id"&&rows.length!==chunk.length)
   throw new Error("En eller flere kontrollerte varer mangler");
 }
 return all;
}
