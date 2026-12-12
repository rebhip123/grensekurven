import ProductThumb from "@/components/ProductThumb";
import { fmtDate } from "@/lib/pricing";
const money=n=>Number(n).toLocaleString("nb-NO",{minimumFractionDigits:2,maximumFractionDigits:2});
export default function ColaLocalOfferCard({offer}){
 return <article data-testid="cola-local-offer" className="mt-2 min-w-0 rounded-xl border border-[#E5E0D5] bg-white p-2 text-slate-900">
  <div className="flex min-w-0 items-center gap-2">
   <ProductThumb product={{name:"Coca-Cola",category:"Drikke"}} size={56} alt="Illustrasjon av Coca-Cola"/>
   <div className="min-w-0"><h2 className="break-words text-base font-bold">Coca-Cola / Zero</h2><p className="text-xs">Lokalt brettilbud · 24 × 0,33 l (7,92 l)</p>
   <p className="text-lg font-bold">{money(offer.obs.price)} SEK + pant</p><p className="text-sm">{money(offer.unitPrice)} SEK/l før pant</p></div>
  </div>
  <p className="mt-1 text-xs">Nordby Supermarket · til {fmtDate(offer.obs.valid_until)}</p>
  <p className="text-xs font-semibold">Maks {offer.obs.max_packages} brett per husholdning</p>
  <p className="text-xs text-slate-600">Original eller Zero. Pantbeløp ikke oppgitt. Ikke med i ordinær spareliste.</p>
 </article>;
}
