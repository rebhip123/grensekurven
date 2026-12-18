// History can grow without one country/fuel type crowding other types out of
// a single unpartitioned 100-row response. Read at most 100 rows in total.
const types=["bensin95","diesel"];
export async function loadRecentFuelPrices(entity) {
  const groups=["NO","SE"].flatMap(country=>types.map(fuel=>({country,fuel})));
  const responses=await Promise.all(groups.map(group=>entity.filter(group,{sort:"-price_date",limit:25})));
  return responses.flatMap((response,index)=>{
    const rows=Array.isArray(response)?response:response?.items;
    if(!Array.isArray(rows))throw Error("Ufullstendig drivstoffliste");
    const {country,fuel}=groups[index];
    return rows.filter(row=>row.country===country&&row.fuel===fuel);
  });
}
