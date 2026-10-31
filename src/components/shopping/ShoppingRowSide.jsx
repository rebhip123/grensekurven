import ShoppingSideFacts from "./ShoppingSideFacts";

const CAPTION =
  "text-[13px] font-semibold uppercase tracking-wide text-slate-500";

// Én side av en vare i handlelisten. Enhetsprisen i NOK er hovedtallet,
// utlegget gjelder de hele pakkene du må kjøpe, og sammenligningen gjelder
// nøyaktig den mengden du har valgt. Tallene kommer uendret fra buildShoppingRows.
export default function ShoppingRowSide({ country, side }) {
  if (!side.available)
    return (
      <div className="min-w-0 rounded-2xl bg-[#F9F7F2] p-3">
        <p className="text-sm font-bold uppercase tracking-wide text-[#165D39]">
          {country}
        </p>
        <p className="mt-1 break-words text-sm font-semibold leading-snug text-amber-800">
          Ingen dokumentert pris
        </p>
        <p className="mt-1 break-words text-sm leading-snug text-slate-600">
          {side.emptyNote}
        </p>
      </div>
    );
  const suffix = "text-[13px] font-medium text-slate-500";
  return (
    <div className="min-w-0 rounded-2xl bg-[#F9F7F2] p-3">
      <p className="text-sm font-bold uppercase tracking-wide text-[#165D39]">
        {country}
      </p>
      {side.productNote && (
        <p className="mt-1 break-words text-sm leading-snug text-slate-600">
          {side.productNote}
        </p>
      )}
      {side.unitText && (
        <p className="mt-1 break-words text-base font-bold leading-snug text-slate-900">
          {side.unitText}
        </p>
      )}
      {side.outlayText ? (
        <div className="mt-2">
          <p className={CAPTION}>Utlegg hele pakker</p>
          <p className="break-words text-[15px] font-bold leading-snug text-slate-900">
            {side.outlayText} <span className={suffix}>{side.outlayNote}</span>
          </p>
          {side.original && (
            <p className="break-words text-sm leading-snug text-slate-600">
              {side.original}
            </p>
          )}
          {side.packageLine && (
            <p className="mt-1 break-words text-sm leading-snug text-slate-600">
              Pakkepris: {side.packageLine}
            </p>
          )}
        </div>
      ) : side.priceText ? (
        <div className="mt-2">
          <p className={CAPTION}>Pris</p>
          <p className="break-words text-[15px] font-bold leading-snug text-slate-900">
            {side.priceText} <span className={suffix}>{side.priceSuffix}</span>
          </p>
        </div>
      ) : null}
      {side.referenceText ? (
        <div className="mt-2">
          <p className={CAPTION}>Samme valgte mengde</p>
          <p className="break-words text-[15px] font-semibold leading-snug text-slate-900">
            {side.referenceText} <span className={suffix}>{side.referenceNote}</span>
          </p>
        </div>
      ) : (
        !side.priceText && (
          <p className="mt-2 break-words text-sm font-medium leading-snug text-amber-800">
            Mangler grunnlag for valgt mengde
          </p>
        )
      )}
      <ShoppingSideFacts side={side} />
    </div>
  );
}