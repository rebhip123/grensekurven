import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import AccountMenu from "@/components/AccountMenu";
import { useAuth } from "@/lib/AuthContext";

export default function CatalogHeader({ title }) {
  const { isAuthenticated } = useAuth();
  return <header data-testid="catalog-heading" className="flex min-h-[44px] min-w-0 items-center gap-1.5">
    <h1 className="min-w-0 flex-1 break-words text-xl font-bold tracking-tight leading-tight text-slate-900">{title}</h1>
    <Link to="/favoritter" aria-label="Favoritter" title="Favoritter"
      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-full px-1.5 text-sm font-bold text-[#165D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39]">
      <Heart size={20} strokeWidth={1.8} aria-hidden="true" />
      <span className="hidden min-[375px]:inline">Favoritter</span>
    </Link>
    {isAuthenticated && <AccountMenu />}
  </header>;
}
