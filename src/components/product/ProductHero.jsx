import ProductImage from "@/components/ProductImage";
import { packageText } from "@/lib/pricing";

// Toppen av produktsiden: varens eget bilde (ellers kategoriikon), navn, merke
// og den faktiske pakningen. Navn og vilkår bryter linjer i stedet for å bli
// kuttet, også på smale skjermer.
export default function ProductHero({ product }) {
  return (
    <>
      <div className="mt-3 flex items-start gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#F1F4EB]">
          <ProductImage product={product} className="h-20 w-20" alt={product.name} iconSize={34} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl font-bold leading-tight tracking-tight text-slate-900">
            {product.name}
          </h1>
          <p className="mt-1 break-words text-[15px] leading-snug text-slate-600">
            {[product.brand, packageText(product)].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      {product.is_variant_group && (
        <p className="mt-3 break-words rounded-2xl bg-[#F1EEE6] px-3 py-2 text-sm leading-snug text-slate-700">
          Tilbudet omfatter flere varianter eller størrelser. Kontroller pakken i
          butikken.
        </p>
      )}
    </>
  );
}