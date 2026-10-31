// Egen norsk pris for samme pakke. Feltet er valgfritt, lagres bare i brukerens
// egen liste, og merkes som brukerens referanse – ikke som en butikkpris.
export default function ShoppingOwnPrice({
  id,
  unitLabel,
  value,
  onChange,
  onBlur,
  recorded,
}) {
  return (
    <div className="mt-3 border-t border-[#F1EEE6] pt-3">
      <label
        htmlFor={`own-no-${id}`}
        className="block text-sm font-semibold leading-snug text-slate-700"
      >
        Din norske pris per {unitLabel} (NOK)
      </label>
      <input
        id={`own-no-${id}`}
        inputMode="decimal"
        value={value}
        placeholder="Valgfritt"
        onChange={onChange}
        onBlur={onBlur}
        className="mt-1 block min-h-[44px] w-40 rounded-xl border border-[#E5E0D5] px-3 text-sm font-bold text-slate-900 outline-none focus-visible:border-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39] focus-visible:ring-offset-1"
      />
      <p className="mt-1 break-words text-[13px] leading-snug text-slate-500">
        {recorded
          ? "Din norske referansepris – bare din liste. Ikke en kontrollert butikkpris."
          : "Valgfritt. Lagres bare i din liste."}
      </p>
    </div>
  );
}