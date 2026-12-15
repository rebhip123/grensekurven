import { freshnessStatus } from "./pricing.js";
import { campaignStatus } from "../../base44/shared/pricePolicy.js";

// A local variant-group offer, not a pure Original or Zero SKU.
export const COLA_OFFER_ID="6b163deedafcbdf2cbc2162a";
const oid="6b163deeb379e39c78c7e51d",store="6addf2a324ba790c4ed98a82";
const url="https://www.nordbysupermarket.se/ukens-tilbud";
export const COLA_OFFER_DEFINITION={key:"colaLocalOffer",title:"Coca-Cola / Zero – brett",category:"Drikke",aliases:["cola","coca cola","brus","sukkerfri","original","zero","brett"]};
const empty=v=>v==null||v==="";
export function reviewedColaOffer(products,observations,now=new Date()){
 const ps=Object.values(products||{}).filter(p=>p?.id===COLA_OFFER_ID);
 if(ps.length!==1)return null;
 const p=ps[0];
 if(p.country!=="SE"||p.name!=="Coca-Cola / Cola-Cola Zero Sugar"||!empty(p.brand)||p.quantity!==7.92||p.unit!=="l"||
 p.package_label!=="24x0,33 liter"||p.variant_description!=="24x0,33 liter, Retro"||p.is_variant_group!==true||
 p.sold_by_weight||p.package_uncertain||p.is_demo||p.is_sample||!empty(p.pack_count)||!empty(p.barcode)||
 p.source!=="store_offers"||p.source_product_id!=="nordby-supermarket:coca-cola / cola-cola zero sugar:24x0,33 liter, retro"||p.source_url!==url)return null;
 // Retain historical rows but reject competing live records, including invalid dates.
 const rows=(observations||[]).filter(o=>o.product_id===p.id&&o.store_id===store&&o.is_current===true&&!o.is_demo&&!o.is_sample&&campaignStatus(o,now)!=="expired");
 if(rows.length!==1)return null;
 const o=rows[0];
 if(!o.id||o.store_name!=="Nordby Supermarket"||o.store_country!=="SE"||o.source!=="store_offers"||o.source_url!==url||
 o.channel!=="store"||o.location_verified!==true||o.currency!=="SEK"||!Number.isFinite(o.price)||o.price<=0||o.price_type!=="offer"||o.price_basis!=="package"||
 o.unit_price!==Math.round(o.price/7.92*100)/100||o.unit_price_unit!=="l"||o.deposit_extra!==true||!Number.isInteger(o.max_packages)||o.max_packages<1||o.membership_required!==false||
 o.min_packages!==1||!empty(o.conditions)||!empty(o.valid_from)||!/^\d{4}-\d{2}-\d{2}$/.test(o.valid_until||"")||
 !Number.isFinite(Date.parse(o.confirmed_at))||Date.parse(o.confirmed_at)<Date.parse("2026-12-11T05:01:16.561Z")||
 Date.parse(o.confirmed_at)>new Date(now).getTime()||freshnessStatus(o,new Date(now).getTime()).key!=="fresh")return null;
 // The legacy reviewed snapshot did not require raw evidence. Every new
 // weekly successor must match the stored feed identity and exact expiry.
 if(o.id===oid){
  if(o.valid_until!=="2026-12-13"||o.price!==79.95||o.max_packages!==5)return null;
 }else{
  const key="store_offers:df68631ef8760c2ca4616447bc223cabae589faa6e14f1ec688b034ff06ec8ec";
  if(p.dedup_key!==key||o.dedup_key!==key+":"+o.valid_until+":offer")return null;
  let raw;try{raw=JSON.parse(o.raw)}catch{return null}
  if(raw?.name!==p.name||raw.description!==p.variant_description||raw.url!==url||raw.valid_until!==o.valid_until)return null;
 }
 return {product:p,obs:o,unitPrice:o.price/7.92,percent:null};
}
