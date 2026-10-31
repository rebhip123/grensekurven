import { Image } from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import { productIconGroup } from "@/lib/productIcon";

// Varens eget bilde, rundt 64 px. Det norske bildet brukes aldri for den
// svenske varianten – hver vare viser sitt eget bilde, ellers kategoriikon.
export default function ShoppingItemThumb({ product }) {
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#F9F7F2]">
      {product?.image_url ? (
        <Image
          src={product.image_url}
          alt=""
          className="h-16 w-16"
          fittingType="fit"
        />
      ) : (
        <CategoryIcon
          category={productIconGroup(product)}
          size={26}
          className="text-[#165D39]"
        />
      )}
    </span>
  );
}