import { Outlet, NavLink, Link, useLocation } from "react-router-dom";
import {
  Home as HomeIcon,
  Search as SearchIcon,
  ShoppingCart,
  ShieldCheck,
  Tag,
  PiggyBank,
  Fuel,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import AccountMenu from "@/components/AccountMenu";
import { Image } from "@/components/ui/image";
import { useEffect, useState } from "react";

const tabs = [
  { label: "Hjem", path: "/", icon: HomeIcon },
  { label: "Matvarer", path: "/sok", icon: SearchIcon },
  { label: "Tilbud", path: "/tilbud", icon: Tag },
  { label: "Handleliste", path: "/handleliste", icon: ShoppingCart },
  { label: "Drivstoff", path: "/drivstoff", icon: Fuel },
];

// The existing brand asset is reused; neither image data nor attribution changes.
const PIG_URL = "https://media.base44.com/images/public/6adcbd4790fd01b211662fbc/65a0e71fe_Rosasparegrismedmyntogstrikkelue.png";

function HomeHeader({ isAuthenticated }) {
  const [logoFailed, setLogoFailed] = useState(false);
  return (
    <header data-testid="app-home-header" className="flex min-h-[48px] items-center justify-between gap-2 px-2 pt-1 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {logoFailed ? (
          <span data-testid="home-logo-fallback" aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF1E6] text-[#165D39]">
            <PiggyBank size={27} strokeWidth={1.7} />
          </span>
        ) : (
          <Image src={PIG_URL} alt="" className="h-10 w-10 shrink-0" fittingType="fit" onError={() => setLogoFailed(true)} />
        )}
        <h1 className="min-w-0 text-xl font-bold leading-tight tracking-tight text-slate-900">Grensekurven</h1>
      </div>
      {isAuthenticated && (
        <AccountMenu />
      )}
    </header>
  );
}

// Keep the relevant section visible in navigation even on related detail pages.
function sectionPath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/sammenligninger" || path === "/favoritter" || path.startsWith("/produkt/")) return "/sok";
  return path;
}

export default function Layout() {
  const [isAdmin, setIsAdmin] = useState(false);
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const activeSection = sectionPath(pathname);

  useEffect(() => {
    base44.auth
      .me()
      .then((u) => setIsAdmin(u?.role === "admin"))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F9F7F2] antialiased">
      <main className="mx-auto max-w-2xl pb-[calc(5rem+env(safe-area-inset-bottom))]">
        {isHome ? (
          <HomeHeader isAuthenticated={isAuthenticated} />
        ) : isAuthenticated && pathname.replace(/\/+$/, "") !== "/sok" ? (
          <div className="flex items-center justify-end px-2 pt-1 sm:px-4">
            <AccountMenu />
          </div>
        ) : null}
        <Outlet />
        <p className="px-4 pt-5 text-center text-[10px] text-slate-400">
          Deler av matutvalget:{" "}
          <a
            href="https://primat.nu"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            Prisdata från primat.nu
          </a>
          {isAdmin && (
            <>
              {" · "}
              <Link
                to="/admin"
                className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[#165D39]"
              >
                <ShieldCheck size={11} />
                Admin
              </Link>
            </>
          )}
        </p>
      </main>
      <nav aria-label="Hovedmeny" className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E0D5] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-3px_18px_rgba(30,41,59,0.06)]">
        <div className="mx-auto grid max-w-2xl grid-cols-5 gap-0.5 px-1 py-1">
          {tabs.map(({ label, path, icon: Icon }) => {
            const highlighted = activeSection === path;
            return (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                data-section-active={highlighted ? "true" : "false"}
                className={
                  "flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-center text-[11px] leading-tight min-[375px]:text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#165D39] " +
                  (highlighted
                    ? "font-bold text-[#165D39]"
                    : "font-medium text-slate-600 hover:bg-[#F9F7F2] hover:text-slate-900")
                }
              >
                <span aria-hidden="true" className={"flex h-7 w-12 items-center justify-center rounded-full " + (highlighted ? "bg-[#EBF1E6]" : "")}>
                  <Icon size={21} strokeWidth={highlighted ? 2.1 : 1.7} />
                </span>
                <span className="whitespace-nowrap">{label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
