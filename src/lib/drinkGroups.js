import { freshnessStatus, rateGuard, convertSekToNok, sideUnitPrice } from "./pricing.js";

// Exact identities reviewed from the owner's Dec 10 export. Mixed variants,
// caffeine-free and flavoured cola, ambiguous counts, and bundle-only rows
// are deliberately not assigned to a single-flavour group.
const rows={
 pepsiLime:[["6b1d66ca79b4b2d3fc2a08e2","NO","Pepsi Max Lime","Pepsi","1.5","l","","Sukkerfri cola med limesmak, 1,5 l. Ingredienser: kullsyreholdig vann, fargestoff (karamell E150d), syrer (fosforsyre, sitronsyre), aromaer (inkludert naturlig limearoma med andre naturlige aromaer, koffein), søtstoffer (aspartam, acesulfam K), surhetsregulerende middel (natriumsitrat). Pant 3 kr. Tappet av Ringnes AS i Norge.","1"],["6b1d66ca377408103180ddd2","SE","Pepsi Max Lime","Pepsi","1.5","l","","Sukkerfri cola med limesmak, 1,5 l. Ingredienser: kolsyrat vatten, färgämne (E150d), aromer (koffein, naturlig citron- och limearom med andra naturliga aromer), syror (citronsyra, fosforsyra), sötningsmedel (aspartam, acesulfam K), surhetsregulerande medel (natriumcitrater). Pant 3 kr. Tillverkad av Carlsberg Sverige AB i Sverige.","1"]],
 tonicZero:[["6b171cb0e717a1a288447814","NO","Schweppes Tonic Zero","Schweppes","1","l","","1 l, Schweppes – sukkerfri tonic med kinin","1"],["6b17178c80b9185499566f34","SE","Schweppes Indian Tonic Zero","Schweppes","1.5","l","","Sockerfri tonic med kinin, 1,5 l flaske","1"]],
 monsterOriginal:[["6b1336dddc1eefa8470fb089","NO","Monster Energy","Monster","0.5","l","","","1"],["6b17077191d9941196faf017","SE","Monster Energy","Monster","0.5","l","","Energidryck Green, 500 ml – Mathem","1"]],
 monsterWhite:[["6b1336e0cbf9dd2f7dad6885","NO","Monster Ultra White","Monster","2","l","","","4"],["6b1336dff161886384397076","NO","Monster Ultra White","Monster","0.5","l","","","1"],["6b17077191d9941196faf018","SE","Monster Ultra White","Monster","2","l","","Energidryck Ultra Zero 4x500ml, 2000 ml – Mathem","4"],["6b17077191d9941196faf016","SE","Monster Ultra White","Monster","0.5","l","","Energidryck Ultra Zero, 500 ml – Mathem","1"]],
 sprite:[["6b171bf02881bfb1f4ba6529","NO","Sprite","Sprite","1.5","l","","1,5 l, Sprite – sitrusbrus","1"],["6b17178c80b9185499566f32","SE","Sprite","Sprite","1.5","l","","Kolsyrad läsk med sitron og lime, 1,5 l flaske","1"]],
 exoticZero:[["6b171f45da6fee35093112f2","NO","Fanta Exotic Zero Sugar","Fanta","0.5","l","","0,5 l, Fanta – sukkerfri Exotic med tropisk fruktsmak","1"],["6b17178c80b9185499566f31","SE","Fanta Zero Sugar Exotic","Fanta","1.5","l","","Sockerfri kolsyrad läsk med tropisk fruktsmak, 1,5 l flaska","1"]],
 pepsi:[
 ["6b163df272ae8f61a58947e6","SE","Pepsi Max","","12","l","","8x1,5 liter",""],
 ["6b0d03b5ffa5c9afdef1e6c2","SE","Pepsi Max","","12","l","","8x1,5 liter",""],
 ["6af15455262933aa958af544","SE","Pepsi Max","","12","l","","8x1,5 liter",""],
 ["6b1301cd2a5d16d0b3f89c34","NO","Pepsi Max 4 x 1,5 l","Pepsi","6","l","","","1"],
 ["6ae1829f5510754a93d43049","NO","Pepsi Max","Pepsi","3.3","l","7044614876173","Kjøp Pepsi Max. 0,33lx10 boks hos MENY - 109,00 kr | MENY","10"],
 ["6addd4150af6d1b60f868ff9","NO","Pepsi Max","Pepsi","0.33","l","7044610876290","Kjøp Pepsi Max. 0,33l boks hos MENY - 22,50 kr | MENY","1"],
 ["6addd4150af6d1b60f868ff8","NO","Pepsi Max","Pepsi","6","l","7044618874687","Kjøp Pepsi Max. 1,5lx4 flaske hos MENY - 109,00 kr | MENY","4"],
 ["6addd4150af6d1b60f868ff2","NO","Pepsi Max","Pepsi","1.5","l","7044610874685","Kjøp Pepsi Max. 1,5l flaske hos MENY - 44,90 kr | MENY","1"],
 ["6addd4150af6d1b60f868fef","NO","Pepsi Max","Pepsi","0.5","l","7044610874661","Kjøp Pepsi Max. 0,5l flaske hos MENY - 32,90 kr | MENY","1"],
 ],
 original:[
 ["6b1301d9b52c2dee241cdab8","NO","Coca-cola 0,33 l × 10","Coca-cola","3.3","l","","","1"],
 ["6ae96ab9a2a212db20f07458","SE","Coca-Cola Original","COCA-COLA","1980","ml","5000112697674","","6"],
 ["6ae819cfd381e556767a0ca0","SE","Coca-Cola","Coca-Cola","500","ml","0000073513513","",""],
 ["6ade5f4368f17840d106c251","NO","Coca-cola","Coca-cola","6","l","7090000248093","Kjøp Coca-cola. 1,5lx4 flaske hos MENY - 109,00 kr | MENY","4"],
 ["6ade5f4368f17840d106c24f","NO","Coca-cola","Coca-cola","3.3","l","5449000273536","Kjøp Coca-cola. 0,33lx10 boks Sleek hos MENY - 119,00 kr | MENY","10"],
 ["6addd63f08825ef58d5e5edb","NO","Coca Cola","Coca-cola","0.33","l","54490703","Kjøp Coca Cola. 0,33l flaske hos MENY - 29,90 kr | MENY","1"],
 ["6addd63f08825ef58d5e5ed9","NO","Coca Cola","Coca cola","0.5","l","5000112691696","Kjøp Coca Cola. 0,5l boks hos MENY - 30,90 kr | MENY","1"],
 ["6addd63f08825ef58d5e5ed6","NO","Coca-cola","Coca-cola","0.33","l","5000112637380","Kjøp Coca-cola. 0,33l boks Sleek hos MENY - 22,90 kr | MENY","1"],
 ["6addd4150af6d1b60f868ffe","NO","Coca-cola","Coca-cola","1.32","l","5000112664331","Kjøp Coca-cola. 0,33lx4 boks hos MENY - 62,50 kr | MENY","4"],
 ["6addd4150af6d1b60f868ff4","NO","Coca-cola","Coca-cola","1.5","l","5000112636864","Kjøp Coca-cola. 1,5l flaske hos MENY - 36,90 kr | MENY","1"],
 ["6addd4150af6d1b60f868ff1","NO","Coca-cola","Coca-cola","0.5","l","5000112636833","Kjøp Coca-cola. 0,5l flaske hos MENY - 32,90 kr | MENY","1"],
 ["6add04310d48451d913300b6","SE","Coca-Cola","COCA-COLA","1000","ml","5000112689853","",""],
 ["6add04310d48451d913300b2","SE","10-pack","Coca-Cola","3300","ml","5449000273536","","10"],
 ],
 zero:[
 ["6ade5f4368f17840d106c254","NO","Coca-cola Zero","Coca-cola","0.33","l","90375408","Kjøp Coca-cola Zero. 0,33l flaske hos MENY - 29,50 kr | MENY","1"],
 ["6ade5f4368f17840d106c250","NO","Coca-cola Zero","Coca-cola","6","l","7090000248123","Kjøp Coca-cola Zero. 1,5lx4 flaske hos MENY - 99,00 kr | MENY","4"],
 ["6ade5f4368f17840d106c24e","NO","Coca-cola Zero","Coca-cola","3.3","l","5449000273543","Kjøp Coca-cola Zero. 0,33lx10 boks Sleek hos MENY - 115,00 kr | MENY","10"],
 ["6addf29866984aaed7dbaa0d","NO","Coca-cola Zero","Coca-cola","1.32","l","5000112664379","Kjøp Coca-cola Zero. Sugar 0,33lx4 boks hos MENY - 55,50 kr | MENY","4"],
 ["6addd63f08825ef58d5e5ed8","NO","Coca-Cola Zero","Coca cola","0.5","l","5000112691719","Kjøp Coca Cola. Zero 0,5l boks hos MENY - 29,90 kr | MENY","1"],
 ["6addd63f08825ef58d5e5ed7","NO","Coca-cola Zero","Coca-cola","0.33","l","5000112637397","Kjøp Coca-cola Zero. 0,33l boks hos MENY - 21,90 kr | MENY","1"],
 ["6addd4150af6d1b60f868ff5","NO","Coca-cola Zero","Coca-cola","1.5","l","5000112636871","Kjøp Coca-cola Zero. 1,5l flaske hos MENY - 35,90 kr | MENY","1"],
 ["6addd4150af6d1b60f868ff0","NO","Coca-cola Zero","Coca-cola","0.5","l","5000112636840","Kjøp Coca-cola Zero. 0,5l flaske hos MENY - 30,90 kr | MENY","1"],
 ["6add04310d48451d913300b0","SE","Coca-Cola Zero","Coca-Cola Zero Sugar","200","ml","5000112690255","",""],
 ["6add04310d48451d913300af","SE","Coca-Cola Zero","Coca-Cola","1500","ml","5000112689792","",""],
 ["6add04310d48451d913300ad","SE","Coca-Cola Zero","COCA-COLA ZERO","1000","ml","5000112689839","",""],
 ["6add04310d48451d913300ab","SE","Coca-Cola Zero","COCA-COLA ZERO","500","ml","5000112695588","",""],
 ["6add04310d48451d913300aa","SE","Coca-Cola Zero","COCA-COLA ZERO","330","ml","5000112696677","",""],
 ["6add04310d48451d913300a8","SE","Coca-Cola Zero","Coca-Cola zero","500","ml","5449000131836","",""],
 ["6add04310d48451d913300a7","SE","Coca-Cola Zero","Coca-Cola zero","330","ml","5000112637939","33 cl boks (Coop, via Primat)",""],
 ]
};
export const DRINK_IDS=Object.values(rows).flat().map(r=>r[0]);
// Review hold 2026-12-11: Mattilsynet recall 2026-12-10 and Mathem
// ingredient declarations for Green and Ultra White list L-carnitine L-tartrate.
// Keep identities for later review, but never promote these comparisons.
// https://www.mattilsynet.no/tilbakekallinger/tilbakekalling-av-monster-med-innhold-av-stoffet-l-karnitin-l-tartrat
export const HELD_DRINK_GROUPS=Object.freeze(["monsterOriginal","monsterWhite"]);
export const DRINK_GROUPS=[
 {key:"pepsiLime",title:"Pepsi Max Lime – flasker",imageName:"Pepsi Max Lime",category:"Drikke",aliases:["pepsi","lime","brus","cola"]},
 {key:"pepsi",title:"Pepsi Max",imageName:"Pepsi Max",category:"Drikke"},
 {key:"original",title:"Coca-Cola Original",imageName:"Coca-Cola Original",category:"Drikke"},
 {key:"zero",title:"Coca-Cola Zero",imageName:"Coca-Cola Zero",category:"Drikke"},
 {key:"sprite",title:"Sprite",imageName:"Sprite",category:"Drikke"},
 {key:"exoticZero",title:"Fanta Exotic Zero",imageName:"Fanta Exotic Zero",category:"Drikke"},
 {key:"tonicZero",title:"Schweppes Tonic Zero",imageName:"Schweppes Tonic Zero",category:"Drikke"},
 {key:"monsterOriginal",title:"Monster Energy Original",imageName:"Monster Energy",category:"Drikke"},
 {key:"monsterWhite",title:"Monster Ultra White",imageName:"Monster Energy Ultra White",category:"Drikke"}
].filter(g=>!HELD_DRINK_GROUPS.includes(g.key)).map(g=>({...g,note:"Literpris for registrerte enkeltpakker. Pant kan komme i tillegg. Flerkjøp er separate tilbud og påvirker ikke ordinær sammenligning."}));
// Keep the legacy reviewed identity set, but separate physical containers in
// the optional group view. Unknown containers remain available as single items.
const SPLIT_VARIANTS = new Set(["pepsi","original","zero"]);
export const DRINK_DISPLAY_GROUPS = DRINK_GROUPS.flatMap(g =>
 SPLIT_VARIANTS.has(g.key) ? [
  {...g,key:g.key+"-cans",baseKey:g.key,title:g.title+" – bokser",note:g.note+" Kun dokumenterte bokser."},
  {...g,key:g.key+"-bottles",baseKey:g.key,title:g.title+" – flasker",note:g.note+" Kun dokumenterte flasker."}
 ] : [g]);
const norm=x=>String(x??"").trim().toLowerCase();
export function reviewedContainer(key,p){
 if(!SPLIT_VARIANTS.has(key)||!reviewedDrink(key,p))return null;
 const row=rows[key].find(r=>r[0]===p.id);
 // The existing reviewed snapshots document the container explicitly or
 // identify it via reviewed GTIN. No inference from liquid volume alone.
 const desc=String(row[7]||"").toLowerCase();
 const can=/\b(?:boks|bokser|burk|burkar)\b/.test(desc);
 const bottle=/\b(?:flaske|flasker|flaska|flaskor)\b/.test(desc);
 if(can&&bottle)return null;
 if(can)return "cans";
 if(bottle)return "bottles";
 // Previously reviewed Coca-Cola codes, and the exact verified 8 x 1.5 l
 // Pepsi offer identities. The reviewed product snapshot must still match.
 const cans=new Set(["5000112697674","5449000273536","5000112637380","5000112664331","5449000273543","5000112664379","5000112691719","5000112637397","5000112696677","5000112637939"]);
 const bottles=new Set(["0000073513513","7090000248093","5000112636864","5000112636833","7090000248123","5000112636871","5000112636840","5000112689792","7044618874687"]);
 if(cans.has(row[6])||p.id==="6b1301d9b52c2dee241cdab8")return "cans";
 if(bottles.has(row[6])||["6b163df272ae8f61a58947e6","6b0d03b5ffa5c9afdef1e6c2","6af15455262933aa958af544","6b1301cd2a5d16d0b3f89c34"].includes(p.id))return "bottles";
 return null;
}
const variant=x=>norm(x).replace(/ - [\d,.]+ kr \| meny$/, " - pris | meny");
export function reviewedDrink(key,p){
 const r=rows[key]?.find(x=>x[0]===p?.id);
 if(!r||p.is_demo||p.is_sample||p.package_uncertain||p.is_variant_group||p.sold_by_weight||
 p.country!==r[1]||norm(p.name)!==norm(r[2])||norm(p.brand)!==norm(r[3])||
 Number(p.quantity)!==Number(r[4])||norm(p.unit)!==r[5]||norm(p.barcode)!==r[6]||
 variant(p.variant_description)!==variant(r[7])||norm(p.pack_count)!==r[8])return null;
 // Display verified physical bottle counts without changing the stored sale-package
 // count (legacy rows use 1 or null) or treating one bottle as a purchasable unit.
 const packageDisplay=key==="pepsi"&&p.id==="6b1301cd2a5d16d0b3f89c34"?"4 × 1,5 l (6 l)":
 key==="pepsi"&&p.id==="6b163df272ae8f61a58947e6"?"8 × 1,5 l (12 l)":null;
 return {detail:!packageDisplay&&p.variant_description?.startsWith("8x1,5")?"8 × 1,5 l":null,packageDisplay};
}
// Exact, already reviewed source notes, not purchase requirements.
const notes=[
 ["6b1d66cbd84c6cc9612d81f8","6b1d66ca79b4b2d3fc2a08e2","6adcd4d57ea641c2daf52b2c","oda","2026-12-12T15:22:49.373Z",40.5,"NOK","https://oda.com/no/products/28391-pepsi-pepsi-max-lime/","Pant 3,00 kr kommer i tillegg.",3],
 ["6b1d66cbe840b2badf13fb62","6b1d66ca377408103180ddd2","6b12c90ced0dfd03307d522e","mathem","2026-12-12T15:22:49.373Z",17.95,"SEK","https://www.mathem.se/se/products/4788-pepsi-pepsi-max-lime/","Pant 3,00 kr kommer i tillegg. Mathem merker prisen som prismatch; én flaske kan kjøpes uten medlemskap eller mengdekrav.",3],
 ["6b171cb02cd3fd248ccfcc24","6b171cb0e717a1a288447814","6adcd4d57ea641c2daf52b2c","oda","2026-12-07T20:53:04.010Z",44.5,"NOK","https://oda.com/no/products/25361-schweppes-tonic-zero/","Nettpris hos Oda. Pant 3,00 NOK kommer i tillegg. Lokal lagerstatus er ikke verifisert.",3],
 ["6b17178c93cb62e51fac6012","6b17178c80b9185499566f34","6b12c90ced0dfd03307d522e","mathem","2026-12-07T20:31:06.856Z",26.5,"SEK","https://www.mathem.se/se/products/64129-schweppes-indian-tonic-zero/","Pant 3,00 SEK per enhet – kommer i tillegg",3],
 ["6b1707716b1e6097c1e8363f","6b17077191d9941196faf017","6b12c90ced0dfd03307d522e","mathem","2026-12-07T19:22:25.316Z",21.5,"SEK","https://www.mathem.se/se/products/5171-monster-energy-energidryck-green/","Pant 2,00 SEK per burk – kommer i tillegg",2],
 ["6b1707716b1e6097c1e83640","6b17077191d9941196faf018","6b12c90ced0dfd03307d522e","mathem","2026-12-07T19:22:25.316Z",64.5,"SEK","https://www.mathem.se/se/products/11143-monster-energy-energidryck-ultra-zero-4x500ml/","Pant 4,00 SEK for firepakningen – kommer i tillegg",4],
 ["6b1707716b1e6097c1e8363e","6b17077191d9941196faf016","6b12c90ced0dfd03307d522e","mathem","2026-12-07T19:22:25.316Z",21.5,"SEK","https://www.mathem.se/se/products/5176-monster-energy-energidryck-ultra-zero/","Pant 1,00 SEK per burk – kommer i tillegg",1],
 ["6b171bf0f4b88c1cb34a05cb","6b171bf02881bfb1f4ba6529","6adcd4d57ea641c2daf52b2c","oda","2026-12-07T20:49:52.448Z",41.5,"NOK","https://oda.com/no/products/484-sprite-sprite/","Nettpris hos Oda. Pant 3,00 NOK kommer i tillegg. Lokal lagerstatus er ikke verifisert.",3],
 ["6b17178c93cb62e51fac6010","6b17178c80b9185499566f32","6b12c90ced0dfd03307d522e","mathem","2026-12-07T20:31:06.856Z",22.5,"SEK","https://www.mathem.se/se/products/4954-sprite-sprite/","Pant 3,00 SEK per enhet – kommer i tillegg",3],
 ["6b171f458a7c2032e3ef87cd","6b171f45da6fee35093112f2","6adcd4d57ea641c2daf52b2c","oda","2026-12-07T21:04:04.541Z",30.5,"NOK","https://oda.com/no/products/66569-fanta-fanta-exotic-zero-sugar/","Nettpris hos Oda. Pant 2,00 NOK kommer i tillegg. Lokal lagerstatus er ikke verifisert.",2],
 ["6b17178c93cb62e51fac600f","6b17178c80b9185499566f31","6b12c90ced0dfd03307d522e","mathem","2026-12-07T20:31:06.856Z",22.5,"SEK","https://www.mathem.se/se/products/4961-fanta-fanta-zero-sugar-exotic/","Pant 3,00 SEK per enhet – kommer i tillegg",3],
 ["6b19c298ae52078ba52503ea","6b1301cd2a5d16d0b3f89c34","6adcd4d57ea641c2daf52b2c","oda","2026-12-09T21:05:28.305Z",94.9,"NOK","https://oda.com/no/products/12592-pepsi-pepsi-max-4-x-15l/","Pant 12,00 kr kommer i tillegg og er ikke med i prisen eller literprisen.",12],
 ["6b19c3cb694198869c9ccd70","6ae819cfd381e556767a0ca0","6b12c90ced0dfd03307d522e","mathem","2026-12-09T21:10:32.089Z",16.5,"SEK","https://www.mathem.se/se/products/4496-coca-cola-coca-cola/","Nettpris hos Mathem, 500 ml. Pant 2,00 kr kommer i tillegg. Ikke en fysisk grensebutikkpris.",2],
 ["6b19c3cacb1b81fd68ee7a80","6add04310d48451d913300af","6b12c90ced0dfd03307d522e","mathem","2026-12-09T21:10:32.089Z",22.5,"SEK","https://www.mathem.se/se/products/4955-coca-cola-coca-cola-zero-sugar/","Nettpris hos Mathem, 1,5 l. Pant 3,00 kr kommer i tillegg. Mathem har også «2 för 35 kr» t.o.m. 12. desember. Ikke en fysisk grensebutikkpris.",3]
];
// Narrow reviewed successor of the December 9 Pepsi observation.
// No schema change: an admin-reviewed source snapshot is stored in existing raw.
// Never interpret arbitrary conditions as an informational note.
function reviewedPepsiSuccessor(o){
 if(o?.id!=="6b1bfe0139d44db71cf27b45"||
 o.product_id!=="6b1301cd2a5d16d0b3f89c34"||o.store_id!=="6adcd4d57ea641c2daf52b2c"||
 o.source!=="oda"||o.store_country!=="NO"||o.channel!=="online"||o.currency!=="NOK"||
 o.price_type!=="regular"||o.price_basis!=="package"||o.price!==95.9||o.deposit_extra!==true||
 o.source_url!=="https://oda.com/no/products/12592-pepsi-pepsi-max-4-x-15l/"||
 o.conditions!=="Pant 12,00 kr kommer i tillegg og er ikke med i prisen eller literprisen."||
 o.membership_required||o.max_packages||Number(o.min_packages??1)!==1||
 o.valid_from||o.valid_until||typeof o.confirmed_at!=="string"||
 o.confirmed_at!=="2026-12-11T13:43:26.828Z"||typeof o.raw!=="string")return null;
 try{
  const wrapper=JSON.parse(o.raw);
  if(!wrapper||Object.keys(wrapper).length!==1)return null;
  const proof=wrapper.reviewed_deposit_v1;
  const expected={product_id:o.product_id,store_id:o.store_id,source_url:o.source_url,confirmed_at:o.confirmed_at,price:o.price,currency:o.currency,deposit_amount:12,deposit_extra:true,package_litres:6};
  if(!proof||Object.keys(proof).length!==Object.keys(expected).length||
    !Object.entries(expected).every(([key,value])=>proof[key]===value))return null;
  return 12;
 }catch{return null;}
}
function noteFor(o){
 const existing=notes.find(r=>["id","product_id","store_id","source","confirmed_at","price","currency","source_url","conditions"].every((k,i)=>o[k]===r[i])&&o.channel==="online"&&o.price_type==="regular"&&o.price_basis==="package"&&o.deposit_extra===true);
 if(existing)return existing;
 const deposit=reviewedPepsiSuccessor(o);
 return deposit==null?null:[null,null,null,null,null,null,null,null,null,deposit];
}
function eligible(o,p,now){
 return o?.id&&o.product_id===p.id&&o.store_id&&o.store_country===p.country&&o.currency===(p.country==="NO"?"NOK":"SEK")&&o.is_current===true&&!o.is_demo&&!o.is_sample&&
 ["regular","offer"].includes(o.price_type)&&o.price_basis==="package"&&!o.membership_required&&Number(o.min_packages??1)===1&&!o.max_packages&&(!o.conditions||noteFor(o))&&
 Number.isFinite(Date.parse(o.confirmed_at))&&Date.parse(o.confirmed_at)<=new Date(now).getTime()&&freshnessStatus(o,new Date(now).getTime()).key==="fresh";
}

// Only exact reviewed mixed-variant campaign snapshots; displayed separately,
// never used to choose the cheapest single package or calculate savings.
const bundles=[["6b17178cc2055c4fcd53787f","6b17178c80b9185499566f32","https://www.mathem.se/se/products/4954-sprite-sprite/"],["6b17178cc2055c4fcd53787e","6b17178c80b9185499566f31","https://www.mathem.se/se/products/4961-fanta-fanta-zero-sugar-exotic/"]];
const bundleNote="Välj & blanda – gäller flera varianter. 2 för 35 kr t.o.m. 12.12.2026 eller så länge lagret räcker. Pant 3,00 SEK per flaska kommer i tillegg. Gäller ikke som ubetinget stykkpris.";
function reviewedBundle(o,p,now){
 if(!bundles.some(r=>o.id===r[0]&&o.product_id===r[1]&&o.source_url===r[2])||
 p.country!=="SE"||p.quantity!=1.5||p.unit!=="l"||
 o.product_id!==p.id||o.store_id!=="6b12c90ced0dfd03307d522e"||o.store_country!=="SE"||
 o.source!=="mathem"||o.channel!=="online"||o.currency!=="SEK"||
 o.price_type!=="multiprice"||o.price_basis!=="bundle"||o.price!==35||
 Number(o.min_packages)!==2||o.max_packages||o.membership_required||
 o.is_current!==true||o.is_demo||o.is_sample||o.deposit_extra!==true||
 o.conditions!==bundleNote||o.confirmed_at!=="2026-12-07T20:31:06.856Z"||
 o.valid_until!=="2026-12-12"||o.valid_from||
 Date.parse(o.confirmed_at)>new Date(now).getTime()||freshnessStatus(o,new Date(now).getTime()).key!=="fresh")return null;
 return {product:p,obs:o,packages:2,total:35,litres:3,unitPrice:35/3,pant:6};
}
// A checkout total is separate from the beverage-only ranking. Never guess a
// deposit from country, container count or a bare deposit_extra flag.
export function reviewedDrinkCheckout(row){
 const o=row?.obs;
 const deposit=o?.deposit_extra===true?noteFor(o)?.[9]:null;
 if(!o||o.price_basis!=="package"||!Number.isFinite(deposit)||deposit<0||
 !Number.isFinite(Number(o.price))||Number(o.price)<=0)return null;
 return {deposit,total:Math.round((Number(o.price)+deposit)*100)/100,currency:o.currency};
}
export function drinkGroup(key,products,observations,rate,now=new Date()){
 const split=/^(pepsi|original|zero)-(cans|bottles)$/.exec(key);
 const container=split?.[2];
 if(split)key=split[1];
 const alternatives={NO:[],SE:[]},bundleOffers=[];
 if(HELD_DRINK_GROUPS.includes(key))return {no:null,se:null,seNok:null,percent:null,alternatives,bundleOffers,rate:rateGuard(rate,now),unit:"l",missingReason:"Avventer ny ingrediens- og tilbakekallingskontroll."};
 for(const p of Object.values(products||{})){
  const identity=reviewedDrink(key,p);if(!identity||(container&&reviewedContainer(key,p)!==container))continue;
  const candidates=(observations||[]).filter(o=>o.product_id===p.id&&o.store_id==="6b12c90ced0dfd03307d522e"&&o.price_type==="multiprice"&&o.is_current===true&&!o.is_demo&&!o.is_sample);
  // Do not show an exact reviewed campaign if a different current bundle exists for the same store/product.
  if(candidates.length===1){const offer=reviewedBundle(candidates[0],p,now);if(offer)bundleOffers.push(offer);}
  const buckets=new Map();
  for(const o of observations||[]){
   if(o.product_id!==p.id||!o.store_id||!o.is_current||o.is_demo||o.is_sample||!["regular","offer"].includes(o.price_type))continue;
   const k=o.store_id+"|"+o.price_type;const b=buckets.get(k)||[];b.push(o);buckets.set(k,b);
  }
  for(const b of buckets.values()){
   b.sort((a,c)=>Date.parse(c.confirmed_at)-Date.parse(a.confirmed_at));
   const o=b[0];if(!eligible(o,p,now)||b.some(v=>!Number.isFinite(Date.parse(v.confirmed_at)))||
    b.some(v=>v!==o&&Date.parse(v.confirmed_at)===Date.parse(o.confirmed_at)&&(!eligible(v,p,now)||Number(v.price)!==Number(o.price)||v.deposit_extra!==o.deposit_extra||v.conditions!==o.conditions)))continue;
   const unit=sideUnitPrice(Number(o.price),o,{qty:p.quantity,unit:p.unit});
   if(unit?.unit!=="l"||!Number.isFinite(unit.value)||unit.value<=0)continue;
   const checkout=reviewedDrinkCheckout({obs:o});
   const deposit=checkout?.deposit;
   alternatives[p.country].push({product:p,obs:o,unitPrice:unit.value,depositKnown:o.deposit_extra===true,checkout,depositLabel:o.deposit_extra===true?(deposit!=null?"+"+deposit.toLocaleString("nb-NO")+" "+o.currency+" pant/pakke":"Pant i tillegg · beløp ikke oppgitt"):"Pantgrunnlag uavklart",...identity});
  }
 }
 for(const list of Object.values(alternatives))list.sort((a,b)=>a.unitPrice-b.unitPrice||a.obs.id.localeCompare(b.obs.id));
 const no=alternatives.NO[0]||null,se=alternatives.SE[0]||null,guard=rateGuard(rate,now);
 const seNok=se&&guard.key==="valid"?convertSekToNok(se.unitPrice,guard,now):null;
 const percent=no?.depositKnown&&se?.depositKnown&&seNok!=null?Math.round((no.unitPrice-seNok)/no.unitPrice*100):null;
 return {no,se,seNok,percent,alternatives,bundleOffers,rate:guard,unit:"l",missingReason:no&&se&&(!no.depositKnown||!se.depositKnown)?"Ingen spareprosent: pantgrunnlag uavklart.":null};
}
