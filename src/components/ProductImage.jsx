import {useState} from "react";
import {Image} from "@/components/ui/image";
import CategoryIcon from "@/components/CategoryIcon";
import {productIconGroup} from "@/lib/productIcon";
import {productImageUrl} from "@/lib/productImage";

// Consistent product-specific fallback. No generic external placeholder on failure.
// Key by both SKU and URL: a changed product or corrected URL can be tried again.
function ProductImageContent({product,src,className,alt,iconSize}){
  const [failed,setFailed]=useState(false);
  if(!src||failed)return <span className={`flex items-center justify-center ${className}`} aria-label="Mangler produktbilde"><CategoryIcon category={productIconGroup(product)} size={iconSize} className="text-[#165D39]"/></span>;
  return <Image src={src} alt={alt} className={`${className} object-contain`} fittingType="fit" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>;
}
export default function ProductImage({product,className="",alt="",iconSize=26}){
  const src=productImageUrl(product);
  return <ProductImageContent key={JSON.stringify([product?.id,src])} product={product} src={src} className={className} alt={alt} iconSize={iconSize}/>;
}
