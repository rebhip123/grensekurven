import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { favoriteScope, readFavorites, setFavorite } from "@/lib/favorites";
import { loadAll } from "@/lib/comparisonPagination";
import { packageText } from "@/lib/pricing";
import ProductThumb from "@/components/ProductThumb";
import AddToListButton from "@/components/home/AddToListButton";

export default function Favorites() {
  const scope=favoriteScope(useAuth());
  if (!scope) return <p role="status" className="p-4">Kunne ikke kontrollere økten. Last siden på nytt.</p>;
  return <FavoriteList key={scope} scope={scope} />;
}
function FavoriteList({scope}) {
  const [ids,setIds]=useState([]);
  const [products,setProducts]=useState({});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    setLoading(true);setError("");
    (async()=>{
      const ids=readFavorites(scope);
      const rows=ids.length ? await loadAll(base44.entities.Products,{id:{$in:ids}},{limit:100}) : [];
      if(active){setIds(ids);setProducts(Object.fromEntries(rows.filter(p=>ids.includes(p.id)).map(p=>[p.id,p])));}
    })().catch(()=>{if(active)setError("Kunne ikke hente favorittene. Prøv igjen.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[scope,attempt]);
  function remove(id) {
    try {setIds(setFavorite(scope,id,false));setError("");}
    catch {setError("Kunne ikke fjerne favoritten. Prøv igjen.");}
  }
  return <div className="px-2 pt-2 sm:px-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-xl font-bold tracking-tight text-slate-900">Mine favoritter</h1>
      <Link to="/handleliste" className="flex min-h-[44px] items-center text-sm font-bold text-[#165D39]">Handleliste</Link>
    </div>
    <p className="text-xs text-slate-600">Lagres i denne nettleseren. Ingen synkronisering mellom enheter.</p>
    {loading ? <p role="status" className="py-4">Laster …</p> : <>
      {error && <div role="alert" className="mt-2 text-sm text-red-700">{error} <button onClick={()=>setAttempt(n=>n+1)} className="min-h-[44px] underline">Prøv igjen</button></div>}
      {!error && ids.length===0 && <div className="mt-3 rounded-xl border bg-white p-4 text-center">
        <Heart className="mx-auto text-[#165D39]" aria-hidden="true"/>
        <p className="mt-2 font-semibold">Ingen favoritter ennå</p>
        <p className="text-sm text-slate-600">Åpne en vare og trykk «Lagre som favoritt».</p>
        <Link to="/sok" className="mt-3 inline-flex min-h-[44px] items-center rounded-full bg-[#165D39] px-4 font-bold text-white">Finn varer</Link>
      </div>}
      <div className="mt-3 space-y-2">
        {ids.map(id=>{
          const p=products[id];
          return <article key={id} className="flex items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white p-2">
            {p ? <>
              <Link to={"/produkt/"+encodeURIComponent(id)} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 focus-visible:ring-2 focus-visible:ring-[#165D39]">
                <ProductThumb product={p} size={56}/>
                <span className="min-w-0"><span className="block break-words text-sm font-bold">{p.name}</span><span className="block break-words text-xs text-slate-600">{[p.brand,packageText(p),p.country==="NO"?"Norge":p.country==="SE"?"Sverige":null].filter(Boolean).join(" · ")}</span></span>
              </Link>
              <AddToListButton productId={p.id} productName={p.name} iconOnly/>
            </> : <p className="min-w-0 flex-1 text-sm">Varen er ikke tilgjengelig</p>}
            <button type="button" aria-label={"Fjern favoritt "+(p?.name||id)} onClick={()=>remove(id)} className="flex min-h-[44px] min-w-[44px] items-center justify-center text-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]"><Heart size={20} fill="currentColor" aria-hidden="true"/></button>
          </article>;
        })}
      </div>
    </>}
  </div>;
}
