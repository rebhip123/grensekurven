import { Outlet, NavLink } from "react-router-dom";
import { Home as HomeIcon, Search as SearchIcon, ShoppingCart, ShieldCheck, Fuel as FuelIcon } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useEffect, useState } from "react";

const tabs = [
  { label: "Hjem", path: "/", icon: HomeIcon },
  { label: "Søk", path: "/sok", icon: SearchIcon },
  { label: "Handleliste", path: "/handleliste", icon: ShoppingCart },
  { label: "Drivstoff", path: "/drivstoff", icon: FuelIcon },
];

export default function Layout() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    base44.auth.me().then((u) => setIsAdmin(u?.role === "admin")).catch(() => {});
  }, []);

  const items = isAdmin
    ? [...tabs, { label: "Admin", path: "/admin", icon: ShieldCheck }]
    : tabs;

  return (
    <div className="min-h-screen bg-[#F9F7F2]">
      <main className="mx-auto max-w-2xl pb-24">
        <Outlet />
      </main>
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E5E0D5] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-2xl grid grid-cols-4" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={({ isActive }) =>
                "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors " +
                (isActive ? "text-[#165D39]" : "text-slate-400 hover:text-slate-600")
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