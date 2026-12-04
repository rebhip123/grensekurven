import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import { productIconGroup } from "@/lib/productIcon";

// Én felles bildeflate for alle varekort: hele emballasjen vises uten
// beskjæring (fittingType «fit»), flaten har alltid samme størrelse, og
// kategoriikonet tar over når bildet mangler eller ikke kan lastes.
// Bildene lastes dovent, slik at lange lister ikke henter alt på én gang.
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
  const { box, icon } = SIZES[size] || SIZES[64];
  const radius = size >= 72 ? "rounded-2xl" : "rounded-xl";
  const label = (
    alt ??
    `${product?.brand || ""} ${product?.name || ""}`.trim()
  ).trim();
  return (
    <span
      className={`flex ${box} shrink-0 items-center justify-center overflow-hidden ${radius} bg-[#F9F7F2] ${className}`}
    >
      {product?.image_url ? (
        <Image
          src={product.image_url}
          alt={label}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className={`${box} object-contain`}
          fittingType="fit"
        />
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