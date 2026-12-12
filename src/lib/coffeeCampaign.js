import { freshnessStatus, rateGuard, convertSekToNok } from "./pricing.js";
import { reviewedPantry } from "./pantryGroups.js";

// Exact reviewed local campaign from PriceObservations_export (17).csv.
// The variant-group identity is only loaded for this display, never for pantryGroup.
export const COFFEE_CAMPAIGN_ID="6b03c9531e0c3518a474a8c5";
const SE={
 id:"6b1bdc1791b28341743fe388",product_id:COFFEE_CAMPAIGN_ID,
 store_id:"6addf2a324ba790c4ed98a82",store_name:"Nordby Supermarket",store_country:"SE",
 source:"store_offers",channel:"store",location_verified:true,currency:"SEK",
 price:49.95,price_type:"offer",price_basis:"package",max_packages:6,min_packages:1,
 membership_required:false,deposit_extra:false,valid_until:"2026-12-13",
 confirmed_at:"2026-12-11T11:18:46.710Z",source_url:"https://www.nordbysupermarket.se/ukens-tilbud",
 conditions:"Maks 6 pakker per husholdning; ulike varianter av Löfbergs filtermalt, 450 g."
};
const NO=[
 ["6b129cb6ce2d4c04fe531fbe","6b129cb5db099757738796be",95.12,"https://oda.com/no/products/68499-lofbergs-mellanrost-filtermalt/","Mellanrost"],
 ["6b129cb6ce2d4c04fe531fbf","6b129cb5db099757738796bf",99.2,"https://oda.com/no/products/68503-lofbergs-kharisma-filtermalt-morkbrent/","Kharisma"]
].map(([id,product_id,price,source_url,name])=>({name,expected:{id,product_id,price,source_url,store_id:"6adcd4d57ea641c2daf52b2c",store_name:"Oda",store_country:"NO",source:"oda",channel:"online",currency:"NOK",price_type:"offer",price_basis:"package",max_packages:10,valid_until:"2026-12-19",confirmed_at:"2026-12-07T22:19:50.279Z",conditions:"Maks 10 per kunde. Salget varer til 19. desember eller så lenge beholdningen rekker."}}));
function matchOffer(expected,observations,now){
 const active=(observations||[]).filter(o=>o.product_id===expected.product_id&&o.store_id===expected.store_id&&o.price_type==="offer"&&o.is_current===true&&!o.is_demo&&!o.is_sample);
 if(active.length!==1)return null;
 const o=active[0];
 if(!Object.entries(expected).every(([k,v])=>o[k]===v)||o.membership_required||o.deposit_extra||Number(o.min_packages??1)!==1||o.valid_from||
 !Number.isFinite(Date.parse(o.confirmed_at))||Date.parse(o.confirmed_at)>new Date(now).getTime()||
 freshnessStatus(o,new Date(now).getTime()).key!=="fresh")return null;
 return o;
}
export function reviewedCoffeeCampaign(products,observations,rate,now=new Date()){
 const all=Object.values(products||{});
 const items=all.filter(p=>p?.id===COFFEE_CAMPAIGN_ID);
 if(items.length!==1)return null;
 const p=items[0];
 if(p.country!=="SE"||p.name!=="Kaffe"||p.brand!=="Löfbergs"||p.category!=="coffee"||
 p.quantity!==450||p.unit!=="g"||p.is_variant_group!==true||p.is_demo||p.is_sample||p.package_uncertain||p.sold_by_weight||
 p.source!=="store_offers"||p.source_url!==SE.source_url||p.barcode||p.pack_count||
 p.variant_description!=="Löfbergs, filtermalt, ulike smaker, 450 g")return null;
 const se=matchOffer(SE,observations,now);
 if(!se)return null;
 const norwegian=NO.flatMap(({name,expected})=>{
  const matches=all.filter(v=>v?.id===expected.product_id);
  if(matches.length!==1||!reviewedPantry("coffee",matches[0]))return [];
  const obs=matchOffer(expected,observations,now);
  return obs?[{name,obs}]:[];
 });
 const guard=rateGuard(rate,now);
 const nok=guard.key==="valid"?convertSekToNok(se.price,guard,now):null;
 return {product:p,obs:se,norwegian,nok,kg:se.price/0.45};
}
