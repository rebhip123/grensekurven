// Kildelinje, kontrolldato og vilkår for én side av varen. Merkingen er den
// samme som ellers i appen: norsk referansepris uten butikknavn, svensk
// nettpris/kjedereferanse/dokumentert butikkpris, og status også uten motpart.
export default function ShoppingSideFacts({ side }) {
  const amber = "break-words text-sm font-medium leading-snug text-amber-800";
  return (
    <div className="mt-2 space-y-0.5">
      {side.sourceLine && (
        <p className="break-words text-sm font-medium leading-snug text-slate-600">
          {side.sourceLine}
        </p>
      )}
      {side.dateLine && (
        <p className="break-words text-[13px] leading-snug text-slate-500">
          {side.dateLine}
        </p>
      )}
      {side.priceTypeLine && <p className={amber}>{side.priceTypeLine}</p>}
      {side.statusText && (
        <p className="break-words text-sm font-semibold leading-snug text-amber-800">
          {side.statusText}
        </p>
      )}
      {side.notice && <p className={amber}>{side.notice}</p>}
      {side.conditions.length > 0 && (
        <p className={amber}>{side.conditions.join(" · ")}</p>
      )}
      {side.alternative && <p className={amber}>{side.alternative}</p>}
      {side.foreignNote && <p className={amber}>{side.foreignNote}</p>}
      {side.noNokNote && <p className={amber}>{side.noNokNote}</p>}
      {side.basisNote && <p className={amber}>{side.basisNote}</p>}
      {side.extraNote && (
        <p className="break-words text-[13px] leading-snug text-slate-600">
          {side.extraNote}
        </p>
      )}
    </div>
  );
}