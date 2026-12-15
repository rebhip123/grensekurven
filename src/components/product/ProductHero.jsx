import ReferenceCredit from "@/components/ReferenceCredit";
import { colaPack, colaLabel, drinkTitle } from "@/lib/colaPacks";
import ProductThumb from "@/components/ProductThumb";
import { productImageChoice, isReviewedImageConflict } from "@/lib/productIllustration";
import { packageText } from "@/lib/pricing";
import { referenceImageFor } from "@/lib/referenceImages";

const SOURCE_NAMES = {
  openfoodfacts: "Open Food Facts",
  openproductsfacts: "Open Products Facts",
};

// Toppen av produktsiden: varens eget bilde, ellers et generelt varebilde (med
// forklaring under), navn, merke og den faktiske pakningen. Navn og vilkår
// bryter linjer i stedet for å bli kuttet, også på smale skjermer. Et ekte
// produktbilde vises i full høyde uten beskjæring, og krediteringen er tilgjengelig
// ved vareinformasjonen når bildet kommer fra en åpen kilde.
export default function ProductHero({ product, showCredits = true }) {
  // Vises bare når varen mangler eget bilde og vi derfor bruker et generelt
  // varebilde i stedet. Ekte produktbilde gir ingen slik merknad.
  const pack = colaPack(product);
  const known = pack && !pack.shared;
  const reference = referenceImageFor(product);
  const illustrated = !reference && productImageChoice(product).kind === "illustration";
  return (
    <>
      <div data-testid="product-hero" className="mt-1 flex items-start gap-3">
        <ProductThumb product={product} size={64} alt={product.name} />
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl font-bold leading-tight tracking-tight text-slate-900">
            {known ? drinkTitle(pack.variant) : product.name}
          </h1>
          <p className="mt-1 break-words text-sm leading-snug text-slate-600">
            {known ? colaLabel(pack) : [product.brand, packageText(product)].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      {reference && <p className="mt-1 break-words text-xs leading-snug text-slate-600">Referansebilde – {reference.exactPackage ? "strekkode ikke verifisert." : "faktisk pakning kan avvike."}</p>}
      {showCredits && <ProductImageCredit product={product} />}
      {illustrated && (
        <p className="mt-2 break-words text-[12px] leading-snug text-slate-500">
          Illustrasjonsbilde: et generelt bilde av varetypen, ikke den faktiske
          varen eller emballasjen.
        </p>
      )}
      {product.is_variant_group && (
        <p className="mt-3 break-words rounded-2xl bg-[#F1EEE6] px-3 py-2 text-sm leading-snug text-slate-700">
          Tilbudet omfatter flere varianter eller størrelser. Kontroller pakken i
          butikken.
        </p>
      )}
    </>
  );
}

// Credit and full reference information are available below the main shopping actions.
export function ProductImageCredit({ product }) {
  const reference = referenceImageFor(product);
  return <>
      {product.image_url && product.image_credit && !isReviewedImageConflict(product) && (
        <details className="mt-1 text-sm text-slate-600">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-medium text-[#165D39]">Bildekreditering</summary>
          <p className="break-words text-sm leading-snug">
          Bilde:{" "}
          {product.image_source_url ? (
            <a
              href={product.image_source_url}
              target="_blank"
              rel="noreferrer noopener"
              className="underline decoration-slate-300 underline-offset-2 hover:text-[#165D39]"
            >
              {SOURCE_NAMES[product.image_source] || "åpen kilde"}
            </a>
          ) : (
            SOURCE_NAMES[product.image_source] || "åpen kilde"
          )}
          {product.image_license && (
            <>
              {" · "}
              {product.image_license.trim().toUpperCase() === "CC BY-SA 3.0" ? (
                <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer noopener" className="underline decoration-slate-300 underline-offset-2 hover:text-[#165D39]">
                  {product.image_license}
                </a>
              ) : product.image_license}
            </>
          )}
          {product.image_credit ? ` · ${product.image_credit}` : ""}
        </p>
        </details>
      )}
      {reference && (
        <div className="mt-1 text-xs leading-snug text-slate-600">
          <p>Referansebilde: {reference.label}. {reference.exactPackage ? "Samme navngitte pakning; strekkode ikke verifisert." : "Faktisk pakning kan avvike."}</p>
          <details>
            <summary className="flex min-h-[44px] cursor-pointer items-center font-medium text-[#165D39]">Bildekreditering</summary>
            <p className="break-words"><ReferenceCredit reference={reference} /></p>
          </details>
        </div>
      )}
  </>;
}
