import ProductImage from "@/components/ProductImage";

// Varens eget bilde, rundt 64 px. Det norske bildet brukes aldri for den
// svenske varianten – hver vare viser sitt eget bilde, ellers kategoriikon.
export default function ShoppingItemThumb({ product }) {
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#F9F7F2]">
      <ProductImage product={product} className="h-16 w-16" alt="" iconSize={26} />
    </span>
  );
}