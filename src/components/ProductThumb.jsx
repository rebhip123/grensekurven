import { useState } from "react";
import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import GroceryIllustration from "@/components/GroceryIllustration";
import { productIconGroup } from "@/lib/productIcon";
import { productImageChoice } from "@/lib/productIllustration";

// Existing product photos always take priority. Original, local illustrations
// are only a visual fallback, explicitly labelled, never stored on Products.
const SIZES = {
  36: { box: "h-9 w-9", icon: 16 },
  64: { box: "h-16 w-16", icon: 26 },
  72: { box: "h-[72px] w-[72px]", icon: 30 },
  96: { box: "h-24 w-24", icon: 34 },
};

export default function ProductThumb({
  product,
  size = 64,
  alt,
  className = "",
}) {
  const [failedSource, setFailedSource] = useState(null);
  const { box, icon } = SIZES[size] || SIZES[64];
  const radius = size >= 72 ? "rounded-2xl" : "rounded-xl";
  const label = (
    alt ??
    `${product?.brand || ""} ${product?.name || ""}`.trim()
  ).trim();
  const choice = productImageChoice(product, failedSource);
  // A tiny 36px slot has no space for a readable disclaimer.
  const illustrated = choice.kind === "illustration" && size !== 36;
  return (
    <span
      className={`flex ${box} shrink-0 items-center justify-center overflow-hidden ${radius} bg-[#F9F7F2] ${className} ${illustrated ? "flex-col px-0.5 py-0.5" : ""}`}
    >
      {choice.kind === "photo" ? (
        <Image
          key={choice.url}
          src={choice.url}
          alt={label}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className={`${box} object-contain`}
          fittingType="fit"
          onError={() => setFailedSource(choice.url)}
        />
      ) : illustrated ? (
        <>
          <GroceryIllustration type={choice.type} className="min-h-0 w-full flex-1" />
          <span
            className="w-full text-center text-[9px] font-medium leading-[10px] text-slate-700"
            title="Illustrasjonsbilde – viser ikke den faktiske varen eller emballasjen."
          >Illustrasjons<wbr/>bilde</span>
        </>
      ) : (
        <CategoryIcon
          category={productIconGroup(product)}
          size={icon}
          className="text-[#165D39]"
        />
      )}
    </span>
  );
}
