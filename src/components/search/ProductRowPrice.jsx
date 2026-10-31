// Prisblokken for en vare uten godkjent varepar. Pakkeprisen står i sin egen
// valuta, svensk omregning er merket «ca.», og manglende motpart sies tydelig.
export default function ProductRowPrice({ vm }) {
  return (
    <span className="mt-3 block rounded-2xl bg-[#F9F7F2] p-3">
      <span className="block break-words text-lg font-bold leading-snug text-slate-900">
        {vm.priceText}
        <span className="text-sm font-medium text-slate-500">
          {vm.amountSuffix}
        </span>
      </span>
      {vm.priceSub && (
        <span className="block break-words text-sm leading-snug text-slate-600">
          {vm.priceSub}
        </span>
      )}
      {/* Er beløpet allerede per kg/l, er enhetsprisen den samme summen. */}
      {vm.unitText && !/^\s*\//.test(vm.amountSuffix || "") && (
        <span className="block break-words text-sm leading-snug text-slate-600">
          Enhetspris {vm.unitText}
        </span>
      )}
      {vm.priceTypeLine && (
        <span className="block break-words text-sm font-medium leading-snug text-amber-800">
          {vm.priceTypeLine}
        </span>
      )}
      {vm.priceNotice && (
        <span className="block break-words text-sm font-medium leading-snug text-amber-800">
          {vm.priceNotice}
        </span>
      )}
      {vm.conditions?.length > 0 && (
        <span className="block break-words text-sm font-medium leading-snug text-amber-800">
          {vm.conditions.join(" · ")}
        </span>
      )}
      {vm.offerText && (
        <span className="mt-1 block break-words text-sm leading-snug text-amber-800">
          {vm.offerText}
        </span>
      )}
      {vm.missingNote && (
        <span className="mt-1 block break-words text-sm font-semibold leading-snug text-amber-800">
          {vm.missingNote}
        </span>
      )}
      {vm.demo && (
        <span className="mt-1 block text-sm font-semibold text-amber-700">
          Eksempeldata
        </span>
      )}
    </span>
  );
}
