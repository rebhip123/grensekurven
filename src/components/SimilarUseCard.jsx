import ProductThumb from "@/components/ProductThumb";
import { fmtDate, formatKr } from "@/lib/pricing";
import { Link } from "react-router-dom";
const money=n=>Number(n).toLocaleString("nb-NO",{minimumFractionDigits:2,maximumFractionDigits:2});
function Price({row,country}){
 if(!row)return <p className="text-sm">Mangler kontrollert pris</p>;
 const {product:p,obs:o,kg}=row;
 return <div className="min-w-0">
  <p className="text-xs break-words">{p.brand} · {p.name}</p>
  <p className="text-base font-bold">{money(kg)} {o.currency}/kg</p>
  <p className="text-xs">{p.sold_by_weight?"Veievare":money(o.price)+" "+o.currency+" / "+p.quantity+" "+p.unit}</p>
  <p className="text-xs text-slate-600">{country==="NO"?"Norsk nettpris":o.store_name}</p>
  {o.max_packages&&<p className="text-xs font-semibold">Maks {o.max_packages} per kunde</p>}
  {o.valid_until&&<p className="text-xs">Til {fmtDate(o.valid_until)}{country==="NO"?" eller utsolgt":""}</p>}
 </div>;
}
export default function SimilarUseCard({definition,result}){
 const {no,SE,seNok,estimatePercent}=result;
 return <article className="mt-2 rounded-xl border border-[#E5E0D5] bg-white p-2 text-slate-900" data-testid="similar-use-card">
  <div className="flex items-center gap-2">
   <ProductThumb product={{name:definition.imageName,category:definition.category}} size={56} alt={"Illustrasjon av "+definition.title}/>
   <div className="min-w-0"><h2 className="text-base font-bold">{definition.title}</h2><p className="text-xs">Lignende varer · tilbudssammenligning</p>
   {estimatePercent!=null&&<p className="text-sm font-semibold">{estimatePercent>0?"Ca. "+estimatePercent+" % lavere kilopris i Sverige":estimatePercent<0?"Ca. "+Math.abs(estimatePercent)+" % høyere kilopris i Sverige":"Omtrent lik kilopris"}</p>}</div>
  </div>
  <div className="mt-2 grid grid-cols-2 gap-2">
   <div className="rounded-lg bg-[#F9F7F2] p-2"><p className="text-xs font-bold">Norge</p><Price row={no} country="NO"/></div>
   <div className="rounded-lg bg-[#F9F7F2] p-2"><p className="text-xs font-bold">Sverige</p><Price row={SE[0]} country="SE"/>{seNok!=null&&<p className="text-xs">Ca. {formatKr(seNok)}/kg</p>}</div>
  </div>
  <p className="mt-1 text-xs text-slate-600">{definition.note}</p>
  <details className="mt-1"><summary className="min-h-[44px] cursor-pointer text-xs font-bold text-[#165D39]">Se svenske priser ({SE.length})</summary>
   {SE.map(row=><div key={row.obs.id} className="border-t py-2"><Price row={row} country="SE"/><Link className="text-xs underline" to={"/produkt/"+row.product.id}>Se varen</Link></div>)}
   <p className="text-xs text-slate-600">Ikke med i ordinær rangering. Anslag for lik mengde, ikke garantert kassabesparelse.</p>
  </details>
 </article>;
}
