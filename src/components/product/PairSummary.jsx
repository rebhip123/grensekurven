import { packageText } from "@/lib/pricing";

const BADGE = {
  identical: "border-[#165D39]/25 bg-[#165D39]/10 text-[#165D39]",
  similar: "border-amber-300 bg-amber-50 text-amber-800",
};

function Row({ flag, label, product }) {
  return (
    <li className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {flag} {label}
      </p>
      <p className="mt-0.5 break-words text-[13px] font-semibold leading-snug text-slate-900">
        {[product.brand, product.name].filter(Boolean).join(" ")}
      </p>
      <p className="text-[12px] leading-snug text-slate-600">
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
    <div className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full border px-2 py-0.5 text-[12px] font-semibold ${BADGE[relation.kind] || BADGE.similar}`}
        >
          {relation.label}
        </span>
        <span className="text-[11px] text-slate-500">
          Vareparet som sammenlignes
        </span>
      </div>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        <Row flag="🇳🇴" label="Norge" product={noProduct} />
        <Row flag="🇸🇪" label="Sverige" product={seProduct} />
      </ul>
      {differences.length > 0 && (
        <p className="mt-2 text-[12px] leading-snug text-slate-600">
          {differences.join(" · ")}
        </p>
      )}
    </div>
  );
}