import { reviewedKgGroup } from "./reviewedKgGroup.js";

// Reviewed exact snapshots in Products_export (20).csv, 2026-12-10.
// These are existing catalogue IDs, not new records or approved exact pairs.
const rows={
 // Reviewed from Products_export (29).csv, 14 December 2026.
 lasagne:[
  ["6ade5d04eea9ca7edf2a697a","NO","Lasagneplater","Eldorado",500,"g","7035620041624","Kjøp Lasagneplater. 500g Eldorado hos MENY - 33,90 kr | MENY","1","Vanlige lasagneplater"],
  ["6ade5d04eea9ca7edf2a6973","NO","Lasagne Gul","Barilla",500,"g","8076809523738","Kjøp Lasagne Gul. 500g Barilla hos MENY - 46,90 kr | MENY","1","Vanlige lasagneplater"],
  ["6b1c7a6579aa55ae358a8b2e","SE","Lasagneplattor","Barilla",500,"g","","Lasagneplattor 500 g, Barilla","1","Vanlige lasagneplater"],
 ],
 basilSauce:[
  ["6b12f9ae38054a59bfaad906","NO","Pastasaus basilikum","Barilla",400,"g","","Basilico pastasaus, 400 g","1","Tomat og basilikum"],
  ["6add044aa1bbb99de4fbced4","SE","Pastasås Basilika","Barilla",400,"g","8076809513739","","","Tomat og basilikum"],
 ],
 // 15 existing identities, Products_export (29).csv, 14 Dec 2026.
 brie:[
  ["6ae3416c92f7b4d0f7cffa59","NO","Brie","Dovre ysteri",150,"g","7038010020698","Kjøp Brie. 150g Dovre Ysteri hos MENY - 49,90 kr | MENY","1","Brie"],
  ["6b1d426bb55eb9e11b978ffb","SE","Brie Vitmögelost 30%","Garant",500,"g","","Fransk brie, 30 % fett, tillverkad i Frankrike. Ingredienser: pastöriserad mjölk, pastöriserad grädde, salt, syrningskultur, mikrobiellt ystenzym.","","30 % fett"],
  ["6b1d426b93b1fb948f968133","SE","Brie Vitmögelost 31%","Président",200,"g","","Klassisk fransk brie, 31 % fett, tillverkad i Frankrike. Ingredienser: vitmögelost av pastöriserad komjölk.","","31 % fett"],
  ["6b1d426b5b58640ba94ba682","SE","Brie Vitmögelost 31%","Fraiche D'or",200,"g","","Klassisk fransk brie, 31 % fett, tillverkad i Frankrike. Ingredienser: pastöriserad mjölk, salt, syrningskultur, mikrobiellt ystenzym.","","31 % fett"],
 ],
 spaghetti:[
  ["6b1d4abcfbc0bf426bfb9737","SE","Spaghetti","Barilla",1800,"g","","Barilla Spaghetti n.5, durumvetepasta i storpack 1,8 kg. Tillverkad i Italien.","1","Vanlig tørket spaghetti"],
  ["6ade5d04eea9ca7edf2a697e","NO","Spaghetti","La molsiana",500,"g","8004690051573","Kjøp Spaghetti. 500g La Molisana hos MENY - 35,90 kr | MENY","1","Vanlig spaghetti"],
  ["6ade5d04eea9ca7edf2a6979","NO","Spaghetti","First price",1,"kg","7311041013519","Kjøp Spaghetti. 1kg First Price hos MENY - 19,90 kr | MENY","1","Vanlig spaghetti"],
  ["6ade5d04eea9ca7edf2a6978","NO","Spaghetti","Barilla",1,"kg","8076800105056","Kjøp Spaghetti. 1kg Barilla hos MENY - 34,90 kr | MENY","1","Vanlig spaghetti"],
  ["6ade5d04eea9ca7edf2a6977","NO","Spaghetti","Sopps",500,"g","7044416013110","Kjøp Spaghetti. 500g Sopps hos MENY - 15,50 kr | MENY","1","Vanlig spaghetti"],
 ],
 wholegrainSpaghetti:[
  ["6ade5d04eea9ca7edf2a697b","NO","Spaghetti Fullkorn","Barilla",1,"kg","8076809531382","Kjøp Spaghetti Fullkorn. 1kg Barilla hos MENY - 56,90 kr | MENY","1","Fullkorn"],
  ["6b1c7a6579aa55ae358a8b2d","SE","Spaghetti Fullkorn","Barilla",1000,"g","","Spaghetti Fullkorn 1000 g, Barilla","1","Fullkorn"],
 ],
 peanutCrunchy:[
  ["6b1d4abb7c89808d736e6235","NO","Peanøttsmør Crunchy","Skippy",340,"g","","Skippy Crunchy peanøttsmør, 340 g. Peanøtter 91 %, sukker, rapsolje, bomullsfrøolje, salt. Produsert i Nederland.","1","Med biter"],
  ["6b1d4abb6cf6c0cda9e49ded","SE","Jordnötssmör Crunchy","Skippy",340,"g","","Skippy Jordnötssmör Crunchy, 340 g. Jordnötter 91 %, socker, rapsolja, bomullsfröolja, salt. Tillverkad i Nederländerna.","1","Med biter"],
 ],
 peanutSmooth:[
  ["6b1d4abab0a60fff2312f6b6","NO","Peanøttsmør Creamy","Skippy",340,"g","","Skippy Creamy peanøttsmør, 340 g. Peanøtter 90 %, sukker, rapsolje, bomullsfrøolje, salt. Produsert i Nederland.","1","Uten biter"],
  ["6adcd49ad03ba28fbf3783f8","SE","Jordnötssmör Creamy","Skippy",340,"g","0037600160421","","","Uten biter"],
 ],
 mozzarella:[
  ["6b1c20e577d87aa7c2e7b08a","NO","Revet Mozzarella","Delivida",500,"g","","","1","Revet mozzarella · 20,6 % fett"],
  ["6b1c20e6e3ffa2eec376ca7e","SE","Mozzarella Riven Ost","Delivida",500,"g","","","1","Revet mozzarella · 20,6 % fett"],
 ],
 philadelphia:[
  ["6b17310bfd48f4950a991bcc","NO","Philadelphia Original","Philadelphia",200,"g","","Original, 200 g, Philadelphia","","Original · naturell kremost"],
  ["6b17310bfd48f4950a991bd0","SE","Färskost Original 21%","Philadelphia",200,"g","","200 g, färskost 21 %, Philadelphia","","Original · 21 % fett"],
 ],
 oats:[
  ["6ae3416c92f7b4d0f7cffa5c","NO","Havregryn","Axa",1.1,"kg","7044416013172","Kjøp Havregryn. Store 1,1kg Bjørn hos MENY - 34,90 kr | MENY","1","Store gryn"],
  ["6ae3416c92f7b4d0f7cffa5b","NO","Havregryn","Urkraft",1.2,"kg","7020655841165","Kjøp Havregryn. Lettkokte 1,2kg Urkraft hos MENY - 29,90 kr | MENY","1","Lettkokte gryn"],
  ["6add044aa1bbb99de4fbcec2","SE","Havregryn","ICA",1500,"g","7318690034308","","","Flakstørrelse ikke oppgitt"],
  ["6add044aa1bbb99de4fbcebe","SE","Havregryn","GARANT",1500,"g","7311043026838","","","Flakstørrelse ikke oppgitt"],
  ["6add044aa1bbb99de4fbcebd","SE","Havregryn","GYLLENHAMARS",500,"g","7310130007453","","","Flakstørrelse ikke oppgitt"],
  ["6add044aa1bbb99de4fbcebc","SE","Havregryn","ICA",750,"g","7318690056577","","","Flakstørrelse ikke oppgitt"],
  ["6add044aa1bbb99de4fbceba","SE","Havregryn","Coop",750,"g","7300156599445","","","Flakstørrelse ikke oppgitt"],
  ["6add044aa1bbb99de4fbceb9","SE","Havregryn","AXA",1500,"g","7310130321085","","","Flakstørrelse ikke oppgitt"],
  ["6add044aa1bbb99de4fbceb8","SE","Havregryn","Gyllenhammars",1000,"g","7310130321283","","","Flakstørrelse ikke oppgitt"],
  ["6add044aa1bbb99de4fbceb7","SE","Havregryn","Coop",1500,"g","7300156599452","","","Flakstørrelse ikke oppgitt"],
  ["6add044aa1bbb99de4fbceb6","SE","Havregryn","AXA",750,"g","7310130321122","","","Flakstørrelse ikke oppgitt"],
 ],
 jarlsberg:[
  ["6b129f4ebea9e04792c1a940","NO","Jarlsberg","TINE",700,"g","","Hel bit, 700 g","1","Hel bit",false],
  ["6b0d03b77e79729d475b2eff","SE","Jarlsberg","Tine",1,"kg","","Tine, hel bit","","Hel bit · veievare",true],
  ["6b03c95443a0f2fbf0762c34","SE","Jarlsberg","Tine",1,"kg","","Tine, hel bit (ca. 830 g)","","Hel bit · veievare (ca. 830 g)",true],
  ["6adedeb8fdd13aa8acf4243a","SE","Jarlsberg","Tine",1,"kg","","Tine, hel bit","","Hel bit · veievare",true],
 ],
 coffee:[
  ["6b129cb5db099757738796bf","NO","Kharisma filtermalt","Löfbergs",450,"g","","","","Mørkbrent · filtermalt"],
  ["6b129cb5db099757738796be","NO","Mellanrost filtermalt","Löfbergs",450,"g","","","","Mellombrent · filtermalt"],
  ["6b17310bfd48f4950a991bcf","SE","Bryggkaffe Mellanrost","Löfbergs",450,"g","","450 g, mellanrost, bryggkaffe","","Mellom-/mediumbrent · filtermalt"],
  ["6b17310bfd48f4950a991bce","SE","Bryggkaffe Kharisma","Löfbergs",450,"g","","450 g, mörkrost, bryggkaffe","","Mørkbrent · filtermalt"],
  ["6ade5f5d0dd372777cb21edd","NO","Costa Rica Tres","Jacobs utvalgte",200,"g","7040913336936","Kjøp Costa Rica Tres. Rios Filtermalt 200g Jacobs hos MENY - 105,00 kr | MENY","1","Filtermalt · brenningsgrad ikke oppgitt"],
 ],
 feta:[
  ["6b1d4abb34e6dbd6f7a6d0fd","NO","Fetaost","REMA 1000",200,"g","","Gresk fetaost av pasteurisert sauemelk og geitemelk, 200 g. Fett 23 g per 100 g. Produsert i Hellas.","1","Gresk feta · 23 g fett per 100 g"],
  ["6b1d4abc82fe0cbb0eba19d3","SE","Fetaost Original 23%","Fontana",150,"g","","Grekisk fetaost av pastöriserad får- och getmjölk, 150 g. Fett 23 g per 100 g. Tillverkad i Grekland.","1","Gresk feta · 23 g fett per 100 g"],
  ["6b1d4abba5474cc1b121b723","SE","Fetaost 25%","Garant",150,"g","","Grekisk fetaost av pastöriserad får- och getmjölk, 150 g. Namnet anger 25 % fett i torrsubstansen, næringsdeklarasjonen oppgir 23 g fett per 100 g. Tillverkad i Grekland.","1","Gresk feta · 23 g fett per 100 g"],
  ["6ae3416c92f7b4d0f7cffa5a","NO","Fetaost Gresk","Jacobs utvalgte",150,"g","7035620059087","Kjøp Fetaost Gresk. Pdo 150g Jacobs Utvalgte hos MENY - 65,50 kr | MENY","1","Gresk feta · PDO ifølge varebeskrivelsen"],
  ["6add8d7bacf929552cd7f154","SE","Fetaost","Olympus",100,"g","5202178005060","","","Feta · fettinnhold ikke oppgitt"],
  ["6add04183bc06e0c9aca4f33","SE","Fetaost","Kassos",100,"g","5202277806131","","","Feta · fettinnhold ikke oppgitt"],
  ["6add04183bc06e0c9aca4f31","SE","Fetaost","Kassos",150,"g","5202277806124","","","Feta · fettinnhold ikke oppgitt"],
 ],
};
// The export stores this non-purchase source note in the conditions field.
const OATS_NOTE=Object.freeze({
  "id": "6b19c3cb94552536f907376e",
  "product_id": "6add044aa1bbb99de4fbcebe",
  "store_id": "6b12c90ced0dfd03307d522e",
  "source": "mathem",
  "channel": "online",
  "source_url": "https://www.mathem.se/se/products/47859-garant-havregryn/",
  "price_type": "regular",
  "price_basis": "package",
  "confirmed_at": "2026-12-09T21:10:32.089Z",
  "price": 20.77,
  "currency": "SEK",
  "conditions": "Ordinær nettpris hos Mathem, 1,5 kg. Ikke en fysisk grensebutikkpris."
});
// Verified store listings and owner-relayed import receipt, 2026-12-11.
const MOZZARELLA_SOURCE={
 "6b1c20e577d87aa7c2e7b08a":["oda","69650","https://oda.com/no/products/69650-delivida-revet-mozzarella/"],
 "6b1c20e6e3ffa2eec376ca7e":["mathem","69744","https://www.mathem.se/se/products/69744-delivida-mozzarella-riven-ost/"],
};
export const PANTRY_GROUPS=[
 {"key":"lasagne","title":"Lasagneplater","imageName":"Lasagneplater","category":"Tørrvarer","aliases":["lasagne","lasagneplattor","pasta"],"note":"Vanlige tørkede lasagneplater fra ulike produsenter."},
 {"key":"basilSauce","title":"Pastasaus – tomat og basilikum","imageName":"Pastasaus","category":"Tørrvarer","aliases":["basilico","basilika","basilikum","pastasås","barilla"],"note":"Tomatbasert pastasaus med basilikum. Kjøttsaus og andre smaker holdes utenfor."},
 {"key":"brie","title":"Brie","imageName":"Brie","category":"Meieri","aliases":["ost","vitmögelost","dovre","garant","président"],"note":"Vanlig brie fra ulike produsenter. Fettinnhold og pakningsstørrelse kan variere."},
 {"key":"spaghetti","title":"Spaghetti","imageName":"Spaghetti","category":"Tørrvarer","aliases":["pasta","spagetti","barilla","first price","sopps"],"note":"Vanlig tørket spaghetti. Fersk, glutenfri og fullkorn holdes utenfor."},
 {"key":"wholegrainSpaghetti","title":"Fullkornsspaghetti","imageName":"Spaghetti","category":"Tørrvarer","aliases":["pasta","spaghetti","fullkorn","barilla"],"note":"Fullkornsspaghetti, sammenlignet per kg."},
 {"key":"peanutCrunchy","title":"Peanøttsmør – med biter","imageName":"Peanøttsmør","category":"Tørrvarer","aliases":["jordnötssmör","skippy","crunchy"],"note":"Crunchy peanøttsmør. Glatt peanøttsmør er en egen gruppe."},
 {"key":"peanutSmooth","title":"Peanøttsmør – uten biter","imageName":"Peanøttsmør","category":"Tørrvarer","aliases":["jordnötssmör","skippy","creamy","smooth"],"note":"Glatt peanøttsmør. Med biter er en egen gruppe."},
 {key:"mozzarella",title:"Revet mozzarella",imageName:"Revet mozzarella",category:"Meieri",note:"Revet mozzarella. Fersk mozzarella i lake og osteblandinger holdes utenfor. Delivida har samsvarende deklarasjon, GTIN ikke bekreftet."},
 {key:"philadelphia",title:"Philadelphia Original",imageName:"Kremost",category:"Meieri",note:"Naturell Philadelphia Original. Samme merke og pakningsvekt; andre smaker og Light holdes utenfor."},
 {key:"oats",title:"Havregryn",imageName:"Havregryn",category:"Tørrvarer",note:"Vanlige havregryn, ulike flakstørrelser og pakninger. Spesialvarianter, økologiske og glutenfrie gryn holdes utenfor."},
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
 if(key==="mozzarella"){
  const source=MOZZARELLA_SOURCE[p.id];
  if(!source||p.source!==source[0]||p.source_product_id!==source[1]||p.source_url!==source[2]||p.dedup_key!==source[0]+":"+source[1]||p.package_label!=="500 g")return null;
 }
 return {detail:r[9],variableWeight:r[10]===true,...(p.id===OATS_NOTE.product_id ? {reviewedInfoNote:OATS_NOTE} : {})};
}
export function pantryGroup(key,products,observations,rate,now=new Date()){
 return reviewedKgGroup(products,observations,rate,p=>reviewedPantry(key,p),now);
}
