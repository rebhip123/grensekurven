// Display only valid HTTPS product image links. Do not guess another SKU's image.
export function productImageUrl(product){
  if(typeof product?.image_url!=="string"||!product.image_url.trim())return null;
  try {
    const url=new URL(product.image_url.trim());
    if(url.protocol!=="https:"||url.username||url.password||(url.port&&url.port!=="443"))return null;
    return url.href;
  } catch { return null; }
}
