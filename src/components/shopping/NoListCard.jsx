import { ShoppingBasket } from "lucide-react";

// Tomtilstand: ingen liste opprettet ennå. Samme kortstil som resten av appen.
export default function NoListCard({ creating, onCreate }) {
  return (
    <div className="mt-8 rounded-3xl border border-[#E5E0D5] bg-white p-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1EEE6]">
        <ShoppingBasket className="text-[#165D39]" size={26} />
      </div>
      <p className="mt-4 text-base font-semibold text-slate-900">
        Ingen handleliste ennå
      </p>
      <p className="mt-1 break-words text-sm leading-relaxed text-slate-600">
        Lag en liste og legg til varer for å se besparelsen i Sverige.
      </p>
      <button
        type="button"
        onClick={onCreate}
        disabled={creating}
        className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#165D39] px-5 text-sm font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-2 disabled:opacity-60"
      >
        {creating ? "Oppretter …" : "Opprett handleliste"}
      </button>
    </div>
  );
}