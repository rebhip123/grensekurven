import { reviewedMince } from "./minceGroup.js";
import { MEAT_GROUPS, reviewedMeat } from "./meatGroups.js";
import { PANTRY_GROUPS, reviewedPantry } from "./pantryGroups.js";
import { reviewedUnitGroup } from "./reviewedKgGroup.js";
import { colaGroups } from "./colaPacks.js";
import { EXTRA_CATALOG_GROUPS, extraCatalogIdentity } from "./extraCatalogGroups.js";

const reviewed = [
  {key:"mince",title:"Kjøttdeig av storfe",note:"Kjøttdeig og karbonadedeig av storfe. Ulike fettprosenter, merker og pakninger. Pris per kg av varen.",identity:reviewedMince},
  ...MEAT_GROUPS.map(g=>({...g,identity:p=>reviewedMeat(g.key,p)||extraCatalogIdentity(g.key,p)})),
  ...PANTRY_GROUPS.map(g=>({...g,identity:p=>reviewedPantry(g.key,p)||extraCatalogIdentity(g.key,p)})),
  ...EXTRA_CATALOG_GROUPS.filter(g=>!["brie","chicken","coffee"].includes(g.key)).map(g=>({...g,identity:p=>extraCatalogIdentity(g.key,p)}))
];

// Use the same reviewed snapshot validators and price guard as Varegrupper.
// Only the current loaded search results and selected store may compete.
// A non-reviewed item is never inferred from its name or category.
export function catalogGroups(rows, observations, rate, country, storeFilter="", now=new Date(), related={}) {
  const storeId=typeof storeFilter==="string"?storeFilter:storeFilter?.id;
  const storeName=typeof storeFilter==="object"?storeFilter?.name:null;
  const eligible=rows.filter(vm=>vm.product?.country===country && !vm.demo);
  const groups=new Map();
  const allowed=new Set();
  for (const vm of eligible) {
    const spec=reviewed.find(g=>g.identity(vm.product));
    if(!spec) continue;
    let group=groups.get(spec.key);
    if(!group){group={spec,items:[]};groups.set(spec.key,group);}
    group.items.push(vm);
  }
  const byItem=new Map();
  for (const {spec,items} of groups.values()) {
    if(items.length<2) continue;
    const ids=new Set(items.map(vm=>vm.product.id));
    // The server already filters by displayed store name. Match that rule
    // for multiple source IDs sharing the same name; never include a different name.
    const obs=(observations||[]).filter(o=>ids.has(o.product_id) && (!storeId || (storeName ? (o.store_name||"Ukjent butikk")===storeName : o.store_id===storeId)));
    const unit=spec.unit||"kg";
    const result=reviewedUnitGroup(items.map(vm=>vm.product),obs,rate,spec.identity,unit,now);
    const winner=result[country==="SE"?"se":"no"];
    // Only approved, already loaded links may contribute an opposite-country
    // reference; the chosen domestic store filter never applies across the border.
    const opposite=country==="SE"?"NO":"SE";
    const oppositeIds=new Set((related.matches||[]).filter(m=>m.status==="approved"&&ids.has(country==="SE"?m.se_product_id:m.no_product_id)).map(m=>country==="SE"?m.no_product_id:m.se_product_id));
    const otherProducts=(related.products||[]).filter(p=>p.country===opposite&&oppositeIds.has(p.id));
    const otherPrices=(related.observations||[]).filter(o=>oppositeIds.has(o.product_id));
    const otherResult=reviewedUnitGroup(otherProducts,otherPrices,rate,spec.identity,unit,now);
    const reference=otherResult[opposite==="NO"?"no":"se"];
    // Keep reviewed variants together even without an eligible fresh price;
    // never rank or quick-add an expired, conditional or missing price.
    const cluster={kind:"reviewed",key:spec.key,title:spec.title,note:spec.note,items,winner,reference,unit,country};
    for(const vm of items){byItem.set(vm.product.id,cluster);allowed.add(vm.product.id);}
  }
  // Preserve existing cola group behavior and the underlying search order.
  const remainder=colaGroups(rows.filter(vm=>!allowed.has(vm.product.id)));
  const byRemaining=new Map();
  for(const group of remainder){
    const cluster={...group,kind:group.items.length>1?"cola":"item",key:group.variant||group.items[0].product.id};
    for(const vm of group.items)byRemaining.set(vm.product.id,cluster);
  }
  const out=[], seen=new Set();
  for(const vm of rows){
    const group=byItem.get(vm.product.id)||byRemaining.get(vm.product.id);
    if(group&&!seen.has(group)){seen.add(group);out.push(group);}
  }
  return out;
}
