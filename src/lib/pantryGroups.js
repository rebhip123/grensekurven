import { reviewedKgGroup } from "./reviewedKgGroup.js";

// Reviewed exact snapshots in Products_export (20).csv, 2026-12-10.
// These are existing catalogue IDs, not new records or approved exact pairs.
const rows={
 jarlsberg:[
  ["6b129f4ebea9e04792c1a940","NO","Jarlsberg","TINE",700,"g","","Hel bit, 700 g","1","Hel bit",false],
  ["6b0d03b77e79729d475b2eff","SE","Jarlsberg","Tine",1,"kg","","Tine, hel bit","","Hel bit · veievare",true],
  ["6b03c95443a0f2fbf0762c34","SE","Jarlsberg","Tine",1,"kg","","Tine, hel bit (ca. 830 g)","","Hel bit · veievare (ca. 830 g)",true],
  ["6adedeb8fdd13aa8acf4243a","SE","Jarlsberg","Tine",1,"kg","","Tine, hel bit","","Hel bit · veievare",true],
 ],
 coffee:[
  ["6b129cb5db099757738796be","NO","Mellanrost filtermalt","Löfbergs",450,"g","","","","Mellombrent · filtermalt"],
  ["6b17310bfd48f4950a991bcf","SE","Bryggkaffe Mellanrost","Löfbergs",450,"g","","450 g, mellanrost, bryggkaffe","","Mellom-/mediumbrent · filtermalt"],
  ["6b17310bfd48f4950a991bce","SE","Bryggkaffe Kharisma","Löfbergs",450,"g","","450 g, mörkrost, bryggkaffe","","Mørkbrent · filtermalt"],
  ["6ade5f5d0dd372777cb21edd","NO","Costa Rica Tres","Jacobs utvalgte",200,"g","7040913336936","Kjøp Costa Rica Tres. Rios Filtermalt 200g Jacobs hos MENY - 105,00 kr | MENY","1","Filtermalt · brenningsgrad ikke oppgitt"],
 ],
 feta:[
  ["6ae3416c92f7b4d0f7cffa5a","NO","Fetaost Gresk","Jacobs utvalgte",150,"g","7035620059087","Kjøp Fetaost Gresk. Pdo 150g Jacobs Utvalgte hos MENY - 65,50 kr | MENY","1","Gresk feta · PDO ifølge varebeskrivelsen"],
  ["6add8d7bacf929552cd7f154","SE","Fetaost","Olympus",100,"g","5202178005060","","","Feta · fettinnhold ikke oppgitt"],
  ["6add04183bc06e0c9aca4f33","SE","Fetaost","Kassos",100,"g","5202277806131","","","Feta · fettinnhold ikke oppgitt"],
  ["6add04183bc06e0c9aca4f31","SE","Fetaost","Kassos",150,"g","5202277806124","","","Feta · fettinnhold ikke oppgitt"],
 ],
};
export const PANTRY_GROUPS=[
 {key:"jarlsberg",title:"Jarlsberg – hel bit",imageName:"Jarlsberg",category:"Meieri",note:"Fast pakning og veievare sammenlignes per kg. Faktisk pris for veievare avhenger av vekten. Skivet ost holdes utenfor."},
 {key:"coffee",title:"Filterkaffe",imageName:"Filterkaffe",category:"Kaffe",note:"Ulike brenningsgrader og merker. Kapsler, hele bønner og variantgruppetilbud holdes utenfor."},
 {key:"feta",title:"Fetaost",imageName:"Fetaost",category:"Meieri",note:"Ulike merker og pakningsstørrelser. Salatost holdes utenfor."},
];
export const PANTRY_IDS=Object.values(rows).flat().map(r=>r[0]);
const norm=x=>String(x??"").trim().toLowerCase();
const variant=x=>norm(x).replace(/ - [\d,.]+ kr \| meny$/, " - pris | meny");
export function reviewedPantry(key,p){
 const r=rows[key]?.find(row=>row[0]===p?.id);
 if(!r||p.is_demo||p.is_sample||p.package_uncertain||p.is_variant_group||
 (r[10]===true ? p.sold_by_weight!==true : Boolean(p.sold_by_weight))||
 p.country!==r[1]||norm(p.name)!==norm(r[2])||norm(p.brand)!==norm(r[3])||
 Number(p.quantity)!==r[4]||norm(p.unit)!==r[5]||norm(p.barcode)!==r[6]||
 variant(p.variant_description)!==variant(r[7])||norm(p.pack_count)!==r[8])return null;
 return {detail:r[9],variableWeight:r[10]===true};
}
export function pantryGroup(key,products,observations,rate,now=new Date()){
 return reviewedKgGroup(products,observations,rate,p=>reviewedPantry(key,p),now);
}
