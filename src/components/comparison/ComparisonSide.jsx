import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import { formatAmount, controlLabel, untilLabel } from "@/lib/comparisonPreview";
import { KILDE_LABELS, formatKr } from "@/lib/pricing";

const ICON_GROUPS = [
  [/kjøtt|kjott|kjött|kött|meat|biff|svin|kylling|bacon|farse|deig|chark/, "meat"],
  [/ost|meieri|dairy|melk|brie|fløte/, "dairy"],
  [/pasta|saus|skafferi|pantry|gryn|hermetikk|middagstilbehør/, "pantry"],
  [/frukt|grønt|gront|grønnsak|produce/, "produce"],
];

const TONE = {
  green: "bg-[#165D39]/10 text-[#165D39]",
  amber: "bg-amber-100 text-amber-800",
  slate: "bg-slate-100 text-slate-600",
};

function iconGroup(product) {
  const text = `${product.category || ""} ${product.name || ""}`.toLowerCase();
  const hit = ICON_GROUPS.find(([pattern]) => pattern.test(text));
  return hit ? hit[1] : "other";
}

function Price({ price, hasRegular }) {
  if (!price)
    return (
      <p className="mt-1 text-[11px] font-medium text-amber-800">
        Ingen pris registrert
      </p>
    );
  return (
    <>
      <p className="mt-1 text-[15px] font-bold leading-none text-slate-900">
        {formatAmount(price.nok)}
      </p>
      {price.currency === "SEK" && (
        <p className="mt-0.5 text-[10px] text-slate-500">
          {formatAmount(price.packagePrice, "SEK")}
        </p>
      )}
      {price.unitValue != null && (
        <p className="mt-0.5 text-[11px] font-medium text-slate-700">
          {formatKr(price.unitValue, 2)}/{price.unit}
        </p>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <span className="rounded bg-[#F9F7F2] px-1 py-0.5 text-[10px] font-medium text-slate-600">
          {price.label}
          {price.validUntil ? ` · ${untilLabel(price.validUntil)}` : ""}
        </span>
        <span
          className={`rounded px-1 py-0.5 text-[9px] font-semibold ${TONE[price.freshness.tone] || TONE.slate}`}
        >
          {price.freshness.label}
        </span>
      </div>
      {!hasRegular && (
        <p className="mt-0.5 text-[10px] font-medium text-amber-800">
          Ordinær pris mangler
        </p>
      )}
      {price.conditions.length > 0 && (
        <p className="mt-0.5 text-[10px] font-medium text-amber-800">
          {price.conditions.join(" · ")}
        </p>
      )}
      <p className="mt-1 text-[10px] leading-snug text-slate-500">
        {price.store}
        {price.sourceLabel !== "meny" &&
          ` · ${KILDE_LABELS[price.sourceLabel] || price.sourceLabel}`}
        <br />
        Kontrollert {controlLabel(price.confirmed)}
      </p>
    </>
  );
}

export default function ComparisonSide({ country, side, variant }) {
  const product = side.product;
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#F9F7F2]">
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt={`${product.brand || ""} ${product.name}`.trim()}
              className="h-9 w-9"
              fittingType="fit"
            />
          ) : (
            <CategoryIcon
              category={iconGroup(product)}
              size={18}
              className="text-[#165D39]"
            />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {country}
          </p>
          <p className="truncate text-[11px] font-medium text-slate-600">
            {product.brand || "Ukjent merke"}
          </p>
        </div>
      </div>
      <p className="mt-1.5 break-words text-[12px] font-semibold leading-snug text-slate-900">
        {product.name}
      </p>
      {variant && (
        <p className="text-[11px] leading-snug text-slate-600">{variant}</p>
      )}
      <p className="text-[10px] text-slate-500">
        {product.package_label || "Pakning ikke dokumentert"}
      </p>
      <Price price={side.primary} hasRegular={side.hasRegular} />
      {side.alternatives.map((alt) => (
        <p
          key={alt.obs.id}
          className="mt-1 rounded border border-dashed border-[#E5E0D5] px-1 py-0.5 text-[10px] leading-snug text-slate-600"
        >
          <span className="font-semibold text-slate-700">{alt.label}:</span>{" "}
          {formatAmount(alt.nok)}
          {alt.unitValue != null && ` (${formatKr(alt.unitValue, 2)}/${alt.unit})`}
          {alt.conditions.length > 0 && (
            <span className="text-amber-800"> · {alt.conditions.join(" · ")}</span>
          )}
        </p>
      ))}
    </div>
  );
}