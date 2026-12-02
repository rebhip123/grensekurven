import {useEffect,useMemo,useState} from "react";
import {Link} from "react-router-dom";
import {base44} from "@/api/base44Client";
import ProductImage from "@/components/ProductImage";
import {formatAmount} from "@/lib/comparisonPreview";
import {buildHighValueSavings,loadSavingsSource} from "@/lib/highValueSavings";
import {useTabActiveTick} from "@/lib/useTabActiveTick";

export default function HighValueSavings(){
  const [source,setSource]=useState(null);
  const [failed,setFailed]=useState(false);
  const tick=useTabActiveTick();
  useEffect(()=>{let cancelled=false;loadSavingsSource(base44.entities).then(s=>{if(!cancelled)setSource(s)}).catch(()=>{if(!cancelled)setFailed(true)});return()=>{cancelled=true}},[]);
  const rows=useMemo(()=>source?buildHighValueSavings(source.matches,source.products,source.observations,source.rate):[],[source,tick]);
  return <section className="mt-6" aria-label="Mest å spare">
    <h2 className="text-base font-bold text-slate-900">Mest å spare i kroner</h2>
    <p className="mt-1 text-sm text-slate-600">Godkjente sammenligninger med nylig kontrollerte priser. Samme mengde som én svensk pakke.</p>
    {failed?<p role="status" className="mt-2 text-sm text-slate-600">Kunne ikke hente hele sammenligningsgrunnlaget.</p>:!source?<p role="status" className="mt-2 text-sm text-slate-600">Henter sammenligninger …</p>:!rows.length?<p className="mt-2 text-sm text-slate-600">Ingen bekreftede besparelser i dette utvalget akkurat nå.</p>:<div className="mt-3 grid gap-2 md:grid-cols-2">{rows.map(row=><Link key={row.matchId} to={`/produkt/${row.product.id}`} className="flex items-center gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <ProductImage product={row.product} className="h-16 w-16 shrink-0" iconSize={24}/>
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-bold text-slate-900">{row.product.name}</p>
        <p className="text-xs text-slate-600">{row.amountLabel}{row.store? ` · ${row.store}${row.locationVerified?"":" (kjedereferanse)"}`:""}</p>
        <p className="mt-1 text-sm text-slate-700">Norsk referanse{row.sameAmount?"":" for samme mengde"}: {formatAmount(row.reference)} · Sverige: ca. {formatAmount(row.cost)}</p>
        <p className="font-bold text-[#165D39]">Ca. {formatAmount(row.saving)} lavere · {row.percent} %</p>
        {!row.sameAmount&&<p className="text-xs text-slate-500">Omregnet mengde, ikke norsk pakkeutlegg.</p>}
      </div>
    </Link>)}</div>}
    <p className="mt-2 text-xs text-slate-500">Før reise og valutapåslag. Medlemspriser, flerkjøp og kjente panttillegg er ikke med. Babyvarer inngår foreløpig ikke i rangeringen.</p>
  </section>
}
