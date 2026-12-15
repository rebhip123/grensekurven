import { reviewedKgGroup } from "./reviewedKgGroup.js";
import { campaignStatus, freshnessStatus } from "../../base44/shared/pricePolicy.js";

// Exact reviewed snapshots from Products_export (20).csv, 10 Dec 2026.
// Separate store-specific records are preserved. No new products or matches.
const groups = {
 diced: [
 ["6b129cb5db099757738796c1","NO","Ternet bacon","Nordfjord",250,"g","","","","86 % svinekjøtt (tidligere kildekontroll)"],
 ["6b03c9531e0c3518a474a8c4","SE","Baconterninger","Majesty",500,"g","","Majesty, 500 g","","Kjøttinnhold ikke oppgitt"],
 ["6af15458e97fffe652df51f6","SE","Baconterninger","Majesty",500,"g","","Majesty, 500 g","","Kjøttinnhold ikke oppgitt"],
 ["6af154576e8a94c2739bbe16","SE","Baconterninger","Majesty",500,"g","","Majesty, 500 g","","Kjøttinnhold ikke oppgitt"],
 ["6add04183bc06e0c9aca4f0b","SE","Bacontärningar","XTRA",120,"g","7300156596109","","",null],
 ["6add04183bc06e0c9aca4f0a","SE","Bacontärningar ojämna","Pärsons",350,"g","7330797088077","","","Ujevne terninger"],
 ["6add04183bc06e0c9aca4f09","SE","Bacontärningar Ekonomipack","MAJESTY",500,"g","5707196060515","","",null],
 ],
 sliced: [
 ["6ae3416c92f7b4d0f7cffa56","NO","Stjernebacon","Gilde",140,"g","7037204303258","Kjøp Stjernebacon. skivet 140g Gilde hos MENY - 43,90 kr | MENY","1",null],
 ["6ae576df15f349849f7c656c","SE","Bacon Skivat","GARANT",420,"g","7340083497353","","",null],
 ],
 turkeyBacon: [
 ["6ae2d397cf27009fc7bf960c","NO","Kalkunbacon","Prior",140,"g","7039610026233","Kjøp Kalkunbacon. skivet 140g Prior hos MENY - 46,90 kr | MENY","1","92 % kalkunkjøtt"],
 ["6add04183bc06e0c9aca4f08","SE","Kalkonbacon","INGELSTAKALKON",100,"g","7331044002839","","","Kalkunbacon i skiver"],
 ["6add04183bc06e0c9aca4f0c","SE","Kalkonbacon","TULIP",110,"g","5707196171938","","","Røkt kalkunbacon"],
 ["6b1249256797ebdaaf746305","SE","Kalkonbacon 3-pack","Ingelsta Kalkon",300,"g","7331044080394","","3","86 % kalkunkjøtt · 3 × 100 g"],
 ],
 chicken: [
 ["6b1301ebb0d71fdc6627c88f","NO","Kyllingfilet naturell, saktevoksende","Ytterøy",1400,"g","","","1","Naturell · kyllingfilet uten lake (tidligere kildekontroll)"],
 ["6b1301d781eda406cbdc5d1d","NO","Kyllingfilet naturell, saktevoksende","Ytterøy",750,"g","","","1","Naturell · kjøttinnhold ikke oppgitt"],
 ["6b1301d63863486ed422eb8d","NO","Saktevoksende kyllingfilet","Eng Fugl",1100,"g","","","1","Kjøttinnhold ikke oppgitt"],
 ["6ae576f3008310ea9e36dc17","NO","Kyllingfilet","Prior",250,"g","7039610014001","Kjøp Kyllingfilet. Naturell 250g Prior hos MENY - 54,90 kr | MENY","1","Naturell · kjøttinnhold ikke oppgitt"],
 ["6ae3416c92f7b4d0f7cffa54","NO","Kyllingfilet","Prior",460,"g","7039610012823","Kjøp Kyllingfilet. 460g Prior hos MENY - 99,00 kr | MENY","1","Kjøttinnhold ikke oppgitt"],
 ["6b163df0f3832bbe70fd341e","SE","Kyllingbrystfilet","Guldfågeln",2,"kg","","Guldfågeln, fryst, 2 kg","","Fryst · kjøttinnhold ikke oppgitt"],
 ["6b0d03b49da4133af3668186","SE","Kyllingbrystfilet","Guldfågeln",2,"kg","","Guldfågeln, fryst, 2 kg","","Fryst · kjøttinnhold ikke oppgitt"],
 ["6b03c95694320956e95e9fd8","SE","Kyllingbrystfilet","Guldfågeln",2,"kg","","Guldfågeln, fryst, 2 kg","","Fryst · kjøttinnhold ikke oppgitt"],
 ["6add04183bc06e0c9aca4f22","SE","Kycklingfilé Svensk Fryst","Garant",1000,"g","7340083434716","","","Fryst · kjøttinnhold ikke oppgitt"],
 ["6add04183bc06e0c9aca4f20","SE","Kycklingfilé Fryst","Kalas",800,"g","7350013137020","","","Fryst · kjøttinnhold ikke oppgitt"],
 ["6add04183bc06e0c9aca4f16","SE","Kycklingfilé mörad","Kronfågel",2000,"g","7300322624001","Kronfågel Kycklingfilé mörad, fryst, 2 kg. Ingredienser: kycklingbröstfilé 87 %, vatten, salt. Svensk kyckling (född, uppväxt och slaktad i Sverige). EAN 7300322624001. Verifisert mot kronfagel.se 10.12.2026.","","Fryst · 87 % kylling, vann og salt"],
 ["6add04183bc06e0c9aca4f15","SE","Kycklingfilé Fryst","Kronfågel",1000,"g","7300322544002","","","Fryst · kjøttinnhold ikke oppgitt"],
 ["6ae0305b1fc35792e80085c2","SE","Kycklingfilé 100%","Lindströms",1800,"g","7350004662647","","","100 % ifølge varenavn · frysetilstand ikke oppgitt"],
 ],
};
export const MEAT_GROUPS = [
 {key:"diced",title:"Baconterninger",imageName:"Baconterninger",note:"Ulike merker, kjøttinnhold og pakninger. Ikke identiske varer."},
 {key:"sliced",title:"Bacon i skiver",imageName:"Bacon i skiver",note:"Ulike merker og pakninger. Kjøttinnhold kan variere."},
 {key:"turkeyBacon",title:"Kalkunbacon",imageName:"Kalkunbacon",note:"Ulike merker, kjøttandel og pakninger. Kun kalkunbacon, ikke svine- eller kyllingbacon."},
 {key:"chicken",title:"Kyllingfilet",imageName:"Kyllingfilet",note:"Fersk/fryst og kjøttinnhold kan variere. Pris per kg av varen, ikke rent kjøtt. Ikke identiske varer."},
];
export const MEAT_IDS = Object.values(groups).flat().map(r=>r[0]);
const norm = x=>String(x??"").trim().toLowerCase();
// Ignore only the changing price in a known MENY title, not its product description.
const variant = x=>norm(x).replace(/ - [\d,.]+ kr \| meny$/, " - pris | meny");
export function reviewedMeat(key,p) {
 const r=groups[key]?.find(row=>row[0]===p?.id);
 if(!r||p.is_demo||p.is_sample||p.package_uncertain||p.is_variant_group||p.sold_by_weight||
 p.country!==r[1]||norm(p.name)!==norm(r[2])||norm(p.brand)!==norm(r[3])||
 Number(p.quantity)!==r[4]||norm(p.unit)!==r[5]||norm(p.barcode)!==r[6]||
 variant(p.variant_description)!==variant(r[7])||norm(p.pack_count)!==r[8]) return null;
 return {detail:r[9]||"Kjøttinnhold ikke oppgitt"};
}
// Existing, manually reviewed Mathem offer, verified again 15 Dec 2026.
// Display only; never admitted to the ordinary price comparison, quick-add,
// or savings ranking. The original control timestamp is not changed.
const SLICED_OFFER=Object.freeze({
 id:"6b1d3d6e0b76166fdd00378b",product_id:"6ae576df15f349849f7c656c",
 store_id:"6b12c90ced0dfd03307d522e",store_name:"Mathem",store_country:"SE",
 source:"mathem",channel:"online",location_verified:false,currency:"SEK",
 price:37.95,price_type:"offer",price_basis:"package",min_packages:1,
 membership_required:false,deposit_extra:false,valid_until:"2026-12-31",
 confirmed_at:"2026-12-12T12:26:22.367Z",
 source_url:"https://www.mathem.se/se/products/64338-garant-bacon-skivat-3x140g/",
 conditions:"Kampanje til 31.12.2026 eller så lenge lageret rekker."
});
function slicedOffer(products,observations,now){
 const items=Object.values(products||{}).filter(p=>p?.id===SLICED_OFFER.product_id);
 if(items.length!==1||!reviewedMeat("sliced",items[0]))return null;
 const rows=(observations||[]).filter(o=>o.product_id===SLICED_OFFER.product_id&&o.store_id===SLICED_OFFER.store_id&&o.price_type==="offer"&&o.is_current===true&&!o.is_demo&&!o.is_sample&&campaignStatus(o,now)!=="expired");
 if(rows.length!==1)return null;
 const o=rows[0],at=new Date(now).getTime();
 if(!Object.entries(SLICED_OFFER).every(([k,v])=>o[k]===v)||o.max_packages||o.valid_from||
 !Number.isFinite(at)||Date.parse(o.confirmed_at)>at||freshnessStatus(o,at).key!=="fresh")return null;
 return {product:items[0],obs:o,kg:o.price/0.42,packageDisplay:"3 × 140 g (420 g)"};
}
export function meatGroup(key,products,observations,rate,now=new Date()){
 const result=reviewedKgGroup(products,observations,rate,p=>reviewedMeat(key,p),now);
 return key==="sliced"?{...result,conditionalOffer:slicedOffer(products,observations,now)}:result;
}
