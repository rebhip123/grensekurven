// Én fremhevet prisforskjell. Fargen og merkingen følger sammenligningens
// status: bekreftet er grønn, veiledende/betinget er dempet gul, uten grunnlag
// er nøytral. Teksten kommer fra den felles enhetsforskjellen og sier selv om
// Sverige eller Norge er billigst, eller at prisene er like.
const TONE_BOX = {
  confirmed: "bg-[#EEF4E4]",
  guided: "border border-amber-200 bg-amber-50",
  none: "bg-[#F9F7F2]",
};
const TONE_LABEL = {
  confirmed: "text-[#165D39]",
  guided: "text-amber-800",
  none: "text-slate-600",
};

export default function PairDiffBox({ pair }) {
  const tone = TONE_BOX[pair.tone] ? pair.tone : "none";
  return (
    <span data-testid="search-price-difference" className={`mt-2 block rounded-xl px-2.5 py-1.5 ${TONE_BOX[tone]}`}>
      {tone === "confirmed" && pair.diffText && <span className="sr-only">Bekreftet prisforskjell</span>}
      <span
        className={`block break-words text-base font-bold leading-snug ${TONE_LABEL[tone]}`}
      >
        {pair.diffText || "Ingen beregnet prisforskjell"}
      </span>
      {pair.note && (
        <span className="mt-1 block break-words text-sm font-medium leading-snug text-amber-800">
          {pair.note}
        </span>
      )}
    </span>
  );
}