// Én tydelig prisforskjell per vare. Grønt når begge priser er bekreftet,
// dempet gult når prisen eller kursen er veiledende eller et eksempel, og
// nøytralt når grunnlaget mangler. Retningen kommer fra sammenligningen.
const TONE = {
  confirmed: "bg-[#EEF4E4] text-[#17482E]",
  guided: "border border-amber-200 bg-amber-50 text-amber-900",
  demo: "border border-amber-200 bg-amber-100 text-amber-900",
  neutral: "bg-[#F1EEE6] text-slate-700",
};

export default function ShoppingRowDiff({ diff }) {
  return (
    <div className={`mt-3 rounded-2xl p-3 ${TONE[diff.tone] || TONE.neutral}`}>
      <p className="break-words text-[15px] font-bold leading-snug">
        {diff.text}
      </p>
      {diff.note && (
        <p className="mt-1 break-words text-sm leading-snug">{diff.note}</p>
      )}
    </div>
  );
}