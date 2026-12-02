import { Outlet, NavLink, Link } from "react-router-dom";
import {
  Home as HomeIcon,
  Search as SearchIcon,
  ShoppingCart,
  ShieldCheck,
  Fuel as FuelIcon,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import AccountMenu from "@/components/AccountMenu";
import { useEffect, useState } from "react";

const tabs = [
  { label: "Hjem", path: "/", icon: HomeIcon },
  { label: "Matvarer", path: "/sok", icon: SearchIcon },
  { label: "Drivstoff", path: "/drivstoff", icon: FuelIcon },
  { label: "Handleliste", path: "/handleliste", icon: ShoppingCart },
];

export default function Layout() {
  const [isAdmin, setIsAdmin] = useState(false);
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    base44.auth
      .me()
      .then((u) => setIsAdmin(u?.role === "admin"))
      .catch(() => {});
  }, []);

  const items = tabs;

  return (
    <div className="min-h-screen bg-[#F9F7F2]">
      <main className="mx-auto max-w-5xl pb-[calc(6rem+env(safe-area-inset-bottom,0px))]">
        {/* Innlogget bruker: kontomeny øverst til høyre. Lukket viser den bare
            Konto-knappen; gjester ser den ikke i det hele tatt. */}
        {isAuthenticated && (
          <div className="flex items-center justify-end px-4 pt-3 sm:px-6">
            <AccountMenu />
          </div>
        )}
        <Outlet />
        <p className="px-4 pt-5 text-center text-xs text-slate-600">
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
      <nav aria-label="Hovedmeny" className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E5E0D5] bg-white/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur">
        <div
          className="mx-auto max-w-5xl grid grid-cols-4"
          style={{
            gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
          }}
        >
          {items.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={({ isActive }) =>
                "flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#165D39] " +
                (isActive
                  ? "bg-[#EBF1E6] text-[#165D39]"
                  : "text-slate-600 hover:text-[#165D39]")
              }
            >
              <Icon size={22} strokeWidth={1.6} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}