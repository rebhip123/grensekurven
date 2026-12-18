import { fetchSweden } from "../base44/shared/fuelEuSource.ts";
const expected=JSON.parse(await Deno.readTextFile(Deno.args[0]));
const rows=await fetchSweden();
if(rows.length!==2||rows.some(row=>row.price_date!==expected.price_date||row.price!==expected[row.fuel]||row.source!==expected.source))throw Error("EU adapter differs from independently verified workbook");
console.log(JSON.stringify(rows,null,2));
