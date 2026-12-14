import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { favoriteScope, readFavorites, setFavorite } from "@/lib/favorites";

export default function FavoriteButton({ productId }) {
  const scope = favoriteScope(useAuth());
  if (!scope) return null;
  return <ScopedFavorite key={scope + ":" + productId} scope={scope} productId={productId} />;
}
function ScopedFavorite({scope,productId}) {
  const [saved,setSaved]=useState(false);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    try {setSaved(readFavorites(scope).includes(productId));setReady(true);}
    catch {setError("Kunne ikke lese favoritter.");}
  },[scope,productId]);
  function toggle() {
    try {const ids=setFavorite(scope,productId,!saved);setSaved(ids.includes(productId));setError("");}
    catch {setError("Kunne ikke lagre favoritt. Prøv igjen.");}
  }
  return <div>
    <button type="button" aria-pressed={saved} disabled={!ready} onClick={toggle}
      className="flex min-h-[44px] items-center gap-2 rounded-full border border-[#D5DFC4] bg-white px-3 text-sm font-semibold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50">
      <Heart size={18} fill={saved?"currentColor":"none"} aria-hidden="true" /> {saved?"Lagret som favoritt":"Lagre som favoritt"}
    </button>
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
  </div>;
}
