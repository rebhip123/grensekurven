import ProductThumb from "@/components/ProductThumb";

// Eget bilde først; ProductThumb kan vise en særskilt merket, kontrollert
// referanse. Kilde og lisens finnes i ShoppingRow sine detaljer.
export default function ShoppingItemThumb({ product }) {
  return <ProductThumb product={product} size={44} alt="" comparisonCaption />;
}