import { freshnessStatus, toBaseUnit, sideUnitPrice } from "./pricing.js";

// Quick-add stores a product and one real sale package, not a shop or a price.
// Do not silently replace a cheaper but non-addable winner with another product.
export function groupQuickAdd(row, now=Date.now()) {
 const p=row?.product, o=row?.obs;
 if(!p?.id || p.country!=="SE" || p.is_demo || p.is_sample || p.package_uncertain ||
 p.is_variant_group || p.sold_by_weight || row.variableWeight || !o?.id ||
 o.product_id!==p.id || !o.store_id || o.store_country!=="SE" || o.currency!=="SEK" ||
 o.is_current!==true || o.is_demo || o.is_sample || o.price_basis!=="package" ||
 !["regular","offer"].includes(o.price_type) || o.membership_required ||
 Number(o.min_packages??1)!==1 || o.max_packages || o.conditions || o.deposit_extra ||
 !Number.isFinite(Date.parse(o.confirmed_at)) || Date.parse(o.confirmed_at)>new Date(now).getTime() ||
 freshnessStatus(o,new Date(now).getTime()).key!=="fresh") return null;
 const amount=toBaseUnit(p.quantity,p.unit);
 const unit=sideUnitPrice(Number(o.price),o,{qty:p.quantity,unit:p.unit});
 if(amount?.unit!=="kg" || unit?.unit!=="kg" || !Number.isFinite(unit.value) ||
 !Number.isFinite(row.kg) || Math.abs(unit.value-row.kg)>1e-8) return null;
 return {productId:p.id,productName:[p.brand,p.name].filter(Boolean).join(" ")};
}
