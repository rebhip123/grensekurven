import { categoryFor } from "../../base44/shared/catalogPolicy.js";

// Bare en entydig svensk salgspakning. Veievarer, usikre pakninger,
// eksempeldata og babyvarer går via produktsiden i første utrulling.
export function quickAddProduct(vm) {
  if (!vm || vm.demo) return null;
  const product = vm.pair ? vm.pair.se?.product : vm.product;
  const available = vm.pair ? vm.pair.se?.available : Boolean(vm.display);
  if (!available || !product?.id || product.country !== "SE" ||
      product.is_demo || product.is_variant_group || product.package_uncertain ||
      product.sold_by_weight || categoryFor(product) === "baby" ||
      !Number.isFinite(Number(product.quantity)) || Number(product.quantity) <= 0 ||
      !["g", "kg", "ml", "l", "stk"].includes(product.unit)) return null;
  return product;
}
