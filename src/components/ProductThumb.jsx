import { useState } from "react";
import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import GroceryIllustration from "@/components/GroceryIllustration";
import { productIconGroup } from "@/lib/productIcon";
import { productImageChoice } from "@/lib/productIllustration";
import { illustrationImage } from "@/lib/illustrationImages";
import { referenceImageFor } from "@/lib/referenceImages";

// Ekte produktbilde er alltid førstevalg. Mangler varen bilde, vises et eget,
// merkevarefritt varebilde av typen som fyller hele flaten. Finnes ikke det,
// brukes den lokale vektortegningen, og til slutt kategoriikonet. Illustrasjonen
// merkes diskret her; forklaringen står på produktsiden. Ingenting lagres på
// produktposten.
const SIZES = {
  36: { box: "h-9 w-9", icon: 16, badge: "h-3 w-3 text-[7px]" },
  40: { box: "h-10 w-10", icon: 18, badge: "h-3 w-3 text-[7px]" },
  44: { box: "h-11 w-11", icon: 20, badge: "h-3.5 w-3.5 text-[8px]" },
  48: { box: "h-12 w-12", icon: 22, badge: "h-3.5 w-3.5 text-[8px]" },
  56: { box: "h-14 w-14", icon: 24, badge: "h-3.5 w-3.5 text-[8px]" },
  64: { box: "h-16 w-16", icon: 26, badge: "h-3.5 w-3.5 text-[8px]" },
  72: { box: "h-[72px] w-[72px]", icon: 30, badge: "h-3.5 w-3.5 text-[8px]" },
  96: { box: "h-24 w-24", icon: 34, badge: "h-4 w-4 text-[9px]" },
};

const MARKER_TITLE =
  "Illustrasjonsbilde – et generelt bilde av varetypen, ikke den faktiske varen eller emballasjen.";

export default function ProductThumb({
  product,
  size = 64,
  alt,
  className = "",
  referenceCaption = false,
  comparisonCaption = false,
}) {
  const [failedSource, setFailedSource] = useState(null);
  const [failedIllustration, setFailedIllustration] = useState(null);
  const { box, icon, badge } = SIZES[size] || SIZES[64];
  const radius = size >= 72 ? "rounded-2xl" : "rounded-xl";
  const label = (
    alt ??
    `${product?.brand || ""} ${product?.name || ""}`.trim()
  ).trim();
  const reference = referenceImageFor(product);
  const showingReference = Boolean(reference && reference.url !== failedSource);
  const choice = showingReference ? { kind: "photo", url: reference.url } : productImageChoice(product, failedSource);
  const referenceLabel = showingReference ? `Referansebilde: ${reference.label}. ${reference.exactPackage ? "Samme navngitte pakning." : "Annen emballasje eller størrelse."} ${reference.credit} · ${reference.license}` : null;
  const generic =
    choice.kind === "illustration" ? illustrationImage(choice.type) : null;
  const showGeneric = Boolean(generic) && generic !== failedIllustration;
  const showComparisonCaption = comparisonCaption && (showingReference || choice.kind === "illustration");
  const image = (
    <span
      title={referenceLabel || undefined}
      className={`relative flex ${box} shrink-0 items-center justify-center overflow-hidden ${radius} bg-[#F9F7F2] ${className}`}
    >
      {choice.kind === "photo" ? (
        <Image
          key={choice.url}
          src={choice.url}
          alt={referenceLabel || label}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className={`${box} object-contain`}
          fittingType="fit"
          onError={() => setFailedSource(choice.url)}
        />
      ) : showGeneric ? (
        <Image
          key={generic}
          src={generic}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailedIllustration(generic)}
        />
      ) : choice.kind === "illustration" ? (
        <GroceryIllustration type={choice.type} className="h-full w-full" />
      ) : (
        <CategoryIcon
          category={productIconGroup(product)}
          size={icon}
          className="text-[#165D39]"
        />
      )}
      {showingReference && !referenceCaption && !showComparisonCaption && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-white/95 px-0.5 text-center text-[9px] font-bold leading-tight text-slate-700" aria-hidden="true">
          {size >= 56 ? "Ref.bilde" : "Ref."}
        </span>
      )}
      {choice.kind === "illustration" && !showComparisonCaption && (
        <span
          role="img"
          aria-label="Illustrasjonsbilde"
          title={MARKER_TITLE}
          className={`pointer-events-none absolute bottom-0.5 right-0.5 flex ${badge} items-center justify-center rounded-full bg-white/90 font-bold leading-none text-slate-500 ring-1 ring-black/5`}
        >
          i
        </span>
      )}
    </span>
  );
  if (showComparisonCaption) return (
    <span className="flex min-w-0 flex-col items-center gap-0.5" style={{ width: size }}>
      {image}
      <span data-testid="comparison-image-caption" title={showingReference ? referenceLabel : MARKER_TITLE} className={`w-full text-center text-[10px] leading-tight text-slate-600 ${size <= 48 ? "whitespace-nowrap" : "break-words"}`}>
        {showingReference ? (size <= 48 ? "Ref.bilde" : <>Referanse&shy;bilde</>) : (size <= 48 ? "Ill.bilde" : "Illustrasjon")}
      </span>
    </span>
  );
  return referenceCaption && showingReference ? (
    <span className="flex min-w-0 flex-col items-center gap-0.5">
      {image}
      <span data-testid="offer-reference-caption" className="w-full break-words text-center text-[9px] leading-tight text-slate-600">Referanse&shy;bilde</span>
    </span>
  ) : image;
}