// Public, read-only diagnostic. Never connects to Base44.
import { readNbRate } from "../base44/shared/exchangeSafety.js";
const result=await readNbRate(async(url,options)=>{
  const response=await fetch(url,options);
  if(response.ok){
    const json=await response.clone().json();
    const data=json?.data;
    const raw=data?.dataSets?.[0]?.series?.["0:0:0:0"]?.observations?.["0"]?.[0];
    console.log(JSON.stringify({topLevel:Object.keys(json||{}),dataKeys:Object.keys(data||{}),
      series:Object.keys(data?.dataSets?.[0]?.series||{}),observationType:typeof raw,
      observation:raw,date:data?.structure?.dimensions?.observation?.[0]?.values?.[0]?.id,
      dateDimensions:data?.structure?.dimensions?.observation?.map(d=>({id:d.id,values:d.values?.length}))}));
  }
  return response;
});
console.log("Verified public source:",JSON.stringify(result));
