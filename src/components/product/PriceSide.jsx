// Én side av prisene på produktsiden. Enhetsprisen i NOK er hovedtallet, og
// alt som gjelder nettopp denne prisen – pakkepris, svensk originalpris, kilde,
// vilkår og dato – bryter linjer i stedet for å bli kuttet.
export default function PriceSide({ view }) {
  return (
    <div className="min-w-0 rounded-xl bg-[#F9F7F2] p-2">
      <p className="text-sm font-bold uppercase tracking-wide text-[#165D39]">
        {view.label}{view.storageLabel ? ` · ${view.storageLabel}` : ""}
      </p>
      {!view.available ? (
        <>
          <p className="mt-1 text-[15px] font-semibold leading-snug text-slate-700">
            Ingen dokumentert pris
          </p>
          <p className="mt-1 break-words text-sm leading-snug text-slate-500">
            {view.emptyNote}
          </p>
        </>
      ) : (
        <>
          {view.unitText && (
            <p className="mt-1 break-words text-base font-bold leading-snug text-slate-900">
              {view.unitText}
            </p>
          )}
          <p
            className={`break-words text-[15px] leading-snug ${
              view.unitText
                ? "font-medium text-slate-600"
                : "font-bold text-slate-900"
            }`}
          >
            {view.amountText}
            <span className="text-sm font-medium text-slate-500">
              {view.amountSuffix}
            </span>
          </p>
          {view.original && (
            <p className="break-words text-sm font-medium leading-snug text-slate-600">
              {view.original}
            </p>
          )}
          {view.statusText && (
            <p className="mt-1 break-words text-sm font-semibold leading-snug text-amber-800">
              {view.statusText}
            </p>
          )}
          <p className="mt-1 break-words text-sm font-medium leading-snug text-slate-600">
            {view.sourceLine}
          </p>
          <p className="break-words text-[13px] leading-snug text-slate-500">
            {view.dateLine}
          </p>
          {view.priceTypeLine && (
            <p className="break-words text-[13px] font-semibold leading-snug text-slate-700">
              {view.priceTypeLine}
            </p>
          )}
          {view.notice && (
            <p className="break-words text-[13px] font-medium leading-snug text-amber-800">
              {view.notice}
            </p>
          )}
          {view.conditions.length > 0 && (
            <p className="break-words text-[13px] font-medium leading-snug text-amber-800">
              {view.conditions.join(" · ")}
            </p>
          )}
          {view.alternative && (
            <p className="break-words text-[13px] leading-snug text-amber-800">
              {view.alternative}
            </p>
          )}
          {view.basisNote && (
            <p className="break-words text-[13px] font-semibold leading-snug text-amber-800">
              {view.basisNote}
            </p>
          )}
          {view.foreignNote && (
            <p className="break-words text-[13px] font-medium leading-snug text-amber-800">
              {view.foreignNote}
            </p>
          )}
          {view.noNokNote && (
            <p className="break-words text-[13px] leading-snug text-slate-500">
              {view.noNokNote}
            </p>
          )}
          {view.demonstratedUnit && (
            <p className="break-words text-[13px] leading-snug text-slate-500">
              Dokumentert {view.demonstratedUnit}
            </p>
          )}
        </>
      )}
    </div>
  );
}