import { packageText } from "@/lib/pricing";

const BADGE = {
  identical: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  similar: "border-amber-300 bg-amber-50 text-amber-800",
};

function Row({ flag, label, product }) {
  return (
    <li className="min-w-0 rounded-xl bg-[#F9F7F2] p-2">
      <p className="text-sm font-bold uppercase tracking-wide text-[#165D39]">
        {flag} {label}
      </p>
      <p className="mt-1 break-words text-[15px] font-semibold leading-snug text-slate-900">
        {[product.brand, product.name].filter(Boolean).join(" ")}
      </p>
      <p className="break-words text-sm leading-snug text-slate-600">
        {packageText(product) || "Pakning ikke dokumentert"}
      </p>
    </li>
  );
}

// Vareparet som sammenlignes: begge varene med merke, navn og pakning, samt
// vurderingen og det som skiller dem (f.eks. fettinnhold).
export default function PairSummary({
  relation,
  noProduct,
  seProduct,
  differences,
}) {
  if (!relation || !noProduct || !seProduct) return null;
  return (
    <section className="mt-2 rounded-xl border border-[#E5E0D5] bg-white p-2.5 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full border px-2.5 py-0.5 text-sm font-semibold ${BADGE[relation.kind] || BADGE.similar}`}
        >
          {relation.label}
        </span>
        <span className="text-sm text-slate-600">
          Vareparet som sammenlignes
        </span>
      </div>
      <ul className="mt-2 grid grid-cols-1 gap-2 min-[340px]:grid-cols-2">
        <Row flag="🇳🇴" label="Norge" product={noProduct} />
        <Row flag="🇸🇪" label="Sverige" product={seProduct} />
      </ul>
      {differences.length > 0 && (
        <p className="mt-2 break-words text-xs leading-snug text-slate-600">
          {differences.join(" · ")}
        </p>
      )}
    </section>
  );
}