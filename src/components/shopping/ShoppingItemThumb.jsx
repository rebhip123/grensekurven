import ProductThumb from "@/components/ProductThumb";

// Varens eget bilde, rundt 64 px. Det norske bildet brukes aldri for den
// svenske varianten – hver vare viser sitt eget bilde, ellers kategoriikon.
export default function ShoppingItemThumb({ product }) {
  return <ProductThumb product={product} size={64} alt="" />;
}