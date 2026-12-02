import {Link} from "react-router-dom";
import CategoryIcon from "@/components/CategoryIcon";
import {BORDER_SHOPPING_LINKS,borderShoppingUrl} from "@/lib/borderShoppingLinks";
export default function BorderShoppingLinks(){
  return <section className="mt-5" aria-labelledby="border-shopping-title">
    <h2 id="border-shopping-title" className="text-base font-bold text-slate-900">Typiske grensehandelsvarer</h2>
    <p className="mt-1 text-sm text-slate-600">Snarveier til varesøk – se hvilke priser som finnes nå.</p>
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {BORDER_SHOPPING_LINKS.map(item=><Link key={item.query} to={borderShoppingUrl(item.query)} className="flex min-h-[52px] items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] hover:border-[#ACC9B8]"><CategoryIcon category={item.icon} size={20} className="shrink-0 text-[#165D39]"/><span className="break-words">{item.label}</span></Link>)}
    </div>
  </section>;
}
