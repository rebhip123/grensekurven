import { LogOut, UserRound } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

// Kontomeny: e-post og utlogging. Ingen ny profilside, ingen egne data.
// Utlogging går gjennom den eksisterende logout fra useAuth, kalt nøyaktig én
// gang når «Logg ut» velges – samme opprydding og offentlige retur som før.
export default function AccountMenu() {
  const { user, logout } = useAuth();
  const email = user?.email || "Innlogget";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white px-2.5 py-2 text-[13px] sm:px-3.5 font-bold text-[#165D39] transition-colors hover:border-[#ACC9B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F9F7F2]"
        >
          <UserRound size={16} strokeWidth={1.8} />
          Konto
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-[min(18rem,calc(100vw-2rem))] rounded-2xl border-[#E5E0D5] bg-white p-2 shadow-lg"
      >
        <DropdownMenuLabel className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
          Innlogget som
        </DropdownMenuLabel>
        {/* Lange adresser brytes på egne linjer i stedet for å bli kuttet. */}
        <p className="max-w-full whitespace-normal break-words px-2 pb-2 text-sm font-semibold leading-snug text-slate-900">
          {email}
        </p>
        <DropdownMenuSeparator className="bg-[#E5E0D5]" />
        <DropdownMenuItem
          onSelect={() => logout()}
          className="min-h-[44px] cursor-pointer rounded-xl px-2 text-sm font-bold text-slate-700 focus:bg-[#EBF1E6] focus:text-[#165D39] data-[highlighted]:bg-[#EBF1E6] data-[highlighted]:text-[#165D39] data-[highlighted]:outline-none"
        >
          <LogOut size={15} />
          Logg ut
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}