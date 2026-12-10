import { freshnessStatus, rateGuard, convertSekToNok, sideUnitPrice } from "./pricing.js";

// Exact identities reviewed from the owner's Dec 10 export. Mixed variants,
// caffeine-free and flavoured cola, ambiguous counts, and bundle-only rows
// are deliberately not assigned to a single-flavour group.
const rows={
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
export const DRINK_GROUPS=[
 {key:"pepsi",title:"Pepsi Max",imageName:"Pepsi Max",category:"Drikke"},
 {key:"original",title:"Coca-Cola Original",imageName:"Coca-Cola Original",category:"Drikke"},
 {key:"zero",title:"Coca-Cola Zero",imageName:"Coca-Cola Zero",category:"Drikke"}
].map(g=>({...g,note:"Literpris for registrerte enkeltpakker. Pant kan komme i tillegg. Flerkjøp og blandede varianter vises fortsatt i enkeltvareoversikten."}));
const norm=x=>String(x??"").trim().toLowerCase();
const variant=x=>norm(x).replace(/ - [\d,.]+ kr \| meny$/, " - pris | meny");
export function reviewedDrink(key,p){
 const r=rows[key]?.find(x=>x[0]===p?.id);
 if(!r||p.is_demo||p.is_sample||p.package_uncertain||p.is_variant_group||p.sold_by_weight||
 p.country!==r[1]||norm(p.name)!==norm(r[2])||norm(p.brand)!==norm(r[3])||
 Number(p.quantity)!==Number(r[4])||norm(p.unit)!==r[5]||norm(p.barcode)!==r[6]||
 variant(p.variant_description)!==variant(r[7])||norm(p.pack_count)!==r[8])return null;
 return {detail:p.variant_description?.startsWith("8x1,5")?"8 × 1,5 l":null};
}
// Exact, already reviewed source notes, not purchase requirements.
const notes=[
 ["6b19c298ae52078ba52503ea","6b1301cd2a5d16d0b3f89c34","6adcd4d57ea641c2daf52b2c","oda","2026-12-09T21:05:28.305Z",94.9,"NOK","https://oda.com/no/products/12592-pepsi-pepsi-max-4-x-15l/","Pant 12,00 kr kommer i tillegg og er ikke med i prisen eller literprisen.",12],
 ["6b19c3cb694198869c9ccd70","6ae819cfd381e556767a0ca0","6b12c90ced0dfd03307d522e","mathem","2026-12-09T21:10:32.089Z",16.5,"SEK","https://www.mathem.se/se/products/4496-coca-cola-coca-cola/","Nettpris hos Mathem, 500 ml. Pant 2,00 kr kommer i tillegg. Ikke en fysisk grensebutikkpris.",2],
 ["6b19c3cacb1b81fd68ee7a80","6add04310d48451d913300af","6b12c90ced0dfd03307d522e","mathem","2026-12-09T21:10:32.089Z",22.5,"SEK","https://www.mathem.se/se/products/4955-coca-cola-coca-cola-zero-sugar/","Nettpris hos Mathem, 1,5 l. Pant 3,00 kr kommer i tillegg. Mathem har også «2 för 35 kr» t.o.m. 12. desember. Ikke en fysisk grensebutikkpris.",3]
];
function noteFor(o){
 return notes.find(r=>["id","product_id","store_id","source","confirmed_at","price","currency","source_url","conditions"].every((k,i)=>o[k]===r[i])&&o.channel==="online"&&o.price_type==="regular"&&o.price_basis==="package"&&o.deposit_extra===true);
}
function eligible(o,p,now){
 return o?.id&&o.product_id===p.id&&o.store_id&&o.store_country===p.country&&o.currency===(p.country==="NO"?"NOK":"SEK")&&o.is_current===true&&!o.is_demo&&!o.is_sample&&
 ["regular","offer"].includes(o.price_type)&&o.price_basis==="package"&&!o.membership_required&&Number(o.min_packages??1)===1&&!o.max_packages&&(!o.conditions||noteFor(o))&&
 Number.isFinite(Date.parse(o.confirmed_at))&&Date.parse(o.confirmed_at)<=new Date(now).getTime()&&freshnessStatus(o,new Date(now).getTime()).key==="fresh";
}
export function drinkGroup(key,products,observations,rate,now=new Date()){
 const alternatives={NO:[],SE:[]};
 for(const p of Object.values(products||{})){
  const identity=reviewedDrink(key,p);if(!identity)continue;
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
   const deposit=noteFor(o)?.[9];
   alternatives[p.country].push({product:p,obs:o,unitPrice:unit.value,depositKnown:o.deposit_extra===true,depositLabel:o.deposit_extra===true?(deposit!=null?"+"+deposit.toLocaleString("nb-NO")+" "+o.currency+" pant/pakke":"Pant i tillegg · beløp ikke oppgitt"):"Pantgrunnlag uavklart",...identity});
  }
 }
 for(const list of Object.values(alternatives))list.sort((a,b)=>a.unitPrice-b.unitPrice||a.obs.id.localeCompare(b.obs.id));
 const no=alternatives.NO[0]||null,se=alternatives.SE[0]||null,guard=rateGuard(rate,now);
 const seNok=se&&guard.key==="valid"?convertSekToNok(se.unitPrice,guard,now):null;
 const percent=no?.depositKnown&&se?.depositKnown&&seNok!=null?Math.round((no.unitPrice-seNok)/no.unitPrice*100):null;
 return {no,se,seNok,percent,alternatives,rate:guard,unit:"l",missingReason:no&&se&&(!no.depositKnown||!se.depositKnown)?"Ingen spareprosent: pantgrunnlag uavklart.":null};
}
