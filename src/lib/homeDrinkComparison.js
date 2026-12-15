import { reviewedContainer } from "./drinkGroups.js";

// Presentation guard: never infer a container from litres alone. Reuse
// reviewed product identities and explicit packaging words. Unknown evidence
// remains unknown. This does not edit approved matches or price calculations.
export function homeDrinkContainer(product) {
 if(!product)return null;
 for(const key of ["pepsi","original","zero"]){
  const reviewed=reviewedContainer(key,product);
  if(reviewed)return reviewed;
 }
 const text=[product.name,product.variant_description,product.package_label].filter(Boolean).join(" ").toLowerCase();
 const can=/\b(?:boks|bokser|burk|burkar)\b/.test(text);
 const bottle=/\b(?:flaske|flasker|flaska|flaskor|pet)\b/.test(text);
 return can===bottle?null:can?"cans":"bottles";
}
export function homeDrinkPairAllowed(no,se){
 const a=homeDrinkContainer(no),b=homeDrinkContainer(se);
 return !(a&&b&&a!==b);
}
