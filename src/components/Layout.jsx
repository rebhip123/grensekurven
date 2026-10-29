import { Outlet, NavLink, Link } from "react-router-dom";
import {
  Home as HomeIcon,
  Search as SearchIcon,
  ShoppingCart,
  ShieldCheck,
  Fuel as FuelIcon,
  LogOut,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useEffect, useState } from "react";

const tabs = [
  { label: "Hjem", path: "/", icon: HomeIcon },
  { label: "Matvarer", path: "/sok", icon: SearchIcon },
  { label: "Drivstoff", path: "/drivstoff", icon: FuelIcon },
  { label: "Handleliste", path: "/handleliste", icon: ShoppingCart },
];

export default function Layout() {
  const [isAdmin, setIsAdmin] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    base44.auth
      .me()
      .then((u) => setIsAdmin(u?.role === "admin"))
      .catch(() => {});
  }, []);

  const items = tabs;

  return (
    <div className="min-h-screen bg-[#F9F7F2]">
      <main className="mx-auto max-w-2xl pb-24">
        {/* Innlogget bruker: hvem som er pålogget, og en tydelig utlogging */}
        {isAuthenticated && (
          <div className="flex items-center justify-end gap-2 px-4 pt-3">
            <span className="max-w-[160px] truncate text-[10px] text-slate-400">
              {user?.email || "Innlogget"}
            </span>
            <button
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white px-3.5 py-2 text-[11px] font-bold text-slate-600 transition-colors hover:border-[#ACC9B8] hover:text-[#165D39]"
            >
              <LogOut size={13} /> Logg ut
            </button>
          </div>
        )}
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
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E5E0D5] bg-white/95 backdrop-blur">
        <div
          className="mx-auto max-w-2xl grid grid-cols-4"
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
                "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors " +
                (isActive
                  ? "text-[#165D39]"
                  : "text-slate-400 hover:text-slate-600")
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