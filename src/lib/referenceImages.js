import { isReviewedImageConflict } from "./productIllustration.js";

// Curated, display-only references from Products_export (17).csv, 2026-12-09.
// No generic brand matching, no writes to Products, no mixed promotions.
// Each recipient must still match its reviewed identity and package snapshot.
const donors = {
  // Commons thumbnails, unchanged. General type/serving references only; no package claim.
  potatoGratin: {"label":"Tilberedt potetgrateng (serveringsfoto, oppskrift og pakning kan avvike)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Gratin-Dauphinois.jpg/330px-Gratin-Dauphinois.jpg","source":"https://commons.wikimedia.org/wiki/File:Gratin-Dauphinois.jpg","sourceLabel":"Wikimedia Commons","credit":"Benoit5656, 9. mars 2010","license":"Public domain (PD-self)","licenseUrl":"https://commons.wikimedia.org/wiki/File:Gratin-Dauphinois.jpg"},
  wingsServing: {"label":"Tilberedte kyllingvinger (serveringsfoto; ikke råtilstand, krydring eller pakning)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Home-made_chicken_wings.jpg/330px-Home-made_chicken_wings.jpg","source":"https://commons.wikimedia.org/wiki/File:Home-made_chicken_wings.jpg","sourceLabel":"Wikimedia Commons","credit":"JIP, 26. juni 2025","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},
  nuggetsServing: {"label":"Tilberedte kyllingnuggets (serveringsfoto, ikke pakning eller oppskrift)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/02023_0279_Chicken_nuggets.jpg/330px-02023_0279_Chicken_nuggets.jpg","source":"https://commons.wikimedia.org/wiki/File:02023_0279_Chicken_nuggets.jpg","sourceLabel":"Wikimedia Commons","credit":"Silar, 7. november 2023","license":"CC0 1.0","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/"},
  hamburgerPatties: {"label":"Rå hamburgerbiffer uten brød (generelt varefoto; ikke fryst tilstand, kjøttinnhold eller pakning)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Pre-formed_hamburger.JPG/330px-Pre-formed_hamburger.JPG","source":"https://commons.wikimedia.org/wiki/File:Pre-formed_hamburger.JPG","sourceLabel":"Wikimedia Commons","credit":"Ɱ, 19. april 2014","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},
  tortillaChips: {"label":"Tortillachips (generelt varefoto, ikke smak eller pakning)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Tortilla_chips.JPG/330px-Tortilla_chips.JPG","source":"https://commons.wikimedia.org/wiki/File:Tortilla_chips.JPG","sourceLabel":"Wikimedia Commons","credit":"© BrokenSphere / Wikimedia Commons","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},
  // Visually verified 330 x 248 Commons thumbnail, unchanged; no flavour, brand or carton claim.
  icedTeaServing: {"label":"Iste i glass (generelt serveringsfoto, ikke smak eller pakning)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Ice_tea_glass.jpg/330px-Ice_tea_glass.jpg","source":"https://commons.wikimedia.org/wiki/File:Ice_tea_glass.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Kanko, 10. juni 2005","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/"},
  // User-supplied front photo, cropped/resized only. Draft reference, not verified GTIN.
  hippCombiotik2: {"label":"HiPP Organic Combiotik 2, 600 g (innsendt pakningsfoto; strekkode ikke kontrollert)","url":"/illustrations/hipp-combiotik-2-600g.webp","source":null,"credit":"Eget innsendt produktfoto","license":"Bruksrett til offentlig visning må bekreftes","licenseUrl":null},
  // Commons 330 px thumbnail, visually inspected. Raw whole turkey prepared for roasting,
  // not an exact product photo, frozen state or evidence of breed, ingredients or weight.
  wholeTurkeyRaw: {"label":"Hel rå kalkun klar til steking (generelt varefoto, ikke pakningsfoto)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Heritage_turkey,_thanksgiving.jpg/330px-Heritage_turkey,_thanksgiving.jpg","source":"https://commons.wikimedia.org/wiki/File:Heritage_turkey,_thanksgiving.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: TurkZilla, 27. juni 2010","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/"},
  // Visually verified 330 x 248 Commons thumbnail, unchanged. Ordinary dry rolled oats.
  // Does not establish organic status, flake thickness, brand or packaging.
  rolledOatsBowl: {"label":"Tørre havregryn i skål (generelt varefoto, ikke merke, økologisk status eller pakning)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Rolled_oats_in_bowl_2.jpg/330px-Rolled_oats_in_bowl_2.jpg","source":"https://commons.wikimedia.org/wiki/File:Rolled_oats_in_bowl_2.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Bodhi Peace, 2. mars 2018","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},
  // Visually checked unmodified Commons thumbnail; dry muesli, not exact recipe.
  muesliDry: {"label":"Tørr müsli (generelt varefoto, ingredienser og pakning kan avvike)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/%D0%9C%D1%8E%D1%81%D0%BB%D0%B8.jpg/330px-%D0%9C%D1%8E%D1%81%D0%BB%D0%B8.jpg","source":"https://commons.wikimedia.org/wiki/File:%D0%9C%D1%8E%D1%81%D0%BB%D0%B8.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: George Shuklin, 9. juni 2007","license":"Public domain (PD-self)","licenseUrl":"https://commons.wikimedia.org/wiki/File:%D0%9C%D1%8E%D1%81%D0%BB%D0%B8.jpg"},
  // Visually inspected 330 px Commons thumbnail of herb butter on a salad leaf.
  // Serving example only; no claim that the herbs, recipe or package are identical.
  herbButterServing: {"label":"Urtesmør (generelt serveringsfoto, ikke Biggans-pakningen eller nøyaktig oppskrift)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Kr%C3%A4uterbutter_auf_einem_Salatblatt.jpg/330px-Kr%C3%A4uterbutter_auf_einem_Salatblatt.jpg","source":"https://commons.wikimedia.org/wiki/File:Kr%C3%A4uterbutter_auf_einem_Salatblatt.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: ChrisHH, 3. mai 2008","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},
  // Visually checked 330 px Commons thumbnail. Raw laminated pastry, not a branded or frozen package.
  puffPastryRaw: {"label":"Rå butterdeig (generelt varefoto, ikke ICA-pakningen)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Pate_feuilletee.jpg/330px-Pate_feuilletee.jpg","source":"https://commons.wikimedia.org/wiki/File:Pate_feuilletee.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Popo le Chien, 8. februar 2015","license":"CC0 1.0","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/"},
  // Unmodified, visually inspected Commons thumbnails. Serving references only.
  // Neither image establishes recipe, lactose status, package, brand or fat percentage.
  plainYogurt: {"label":"Naturell yoghurt i skål (generelt varefoto, ikke pakning eller fettprosent)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Plain_Yogurt.jpg/330px-Plain_Yogurt.jpg","source":"https://commons.wikimedia.org/wiki/File:Plain_Yogurt.jpg","sourceLabel":"Wikimedia Commons","credit":"Alabama Extension / Janet Guynn","license":"CC0 1.0","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/"},
  mangoBananaYogurt: {"label":"Mango- og bananyoghurtdrikk (serveringsfoto, oppskrift og pakning kan avvike)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Mango_Banana_Smoothie.jpg/250px-Mango_Banana_Smoothie.jpg","source":"https://commons.wikimedia.org/wiki/File:Mango_Banana_Smoothie.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Irma Sakul, 19. oktober 2022","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},
  // Visually inspected Commons thumbnail of ayran in a glass, not a brand or pack photo.
  ayranServing: {"label":"Ayran i glass (generelt serveringsfoto, ikke pakningsfoto)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8e/Fresh_ayran.jpg/250px-Fresh_ayran.jpg","source":"https://commons.wikimedia.org/wiki/File:Fresh_ayran.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Mavigogun, 26. desember 2009","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},
  // Visually reviewed unmodified Commons thumbnail. Serving suggestion, not dry mix.
  pancakesServing: {"label":"Tilberedte tynne pannekaker (serveringsfoto, ikke Toro-pakningen)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Thin_pancakes.jpg/330px-Thin_pancakes.jpg","source":"https://commons.wikimedia.org/wiki/File:Thin_pancakes.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Tiia Monto, 24. november 2012","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},
  // Visually inspected, unmodified Commons thumbnails; not exact brand or recipe photos.
  lasagneSheets: {"label":"Tørre lasagneplater (generelt varefoto, ikke Barilla-pakningen)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Lasagne_Bl%C3%A4tter01.jpg/330px-Lasagne_Bl%C3%A4tter01.jpg","source":"https://commons.wikimedia.org/wiki/File:Lasagne_Bl%C3%A4tter01.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: MMFE (Marc Espen)","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},
  lasagneServing: {"label":"Tilberedt lasagne (generelt serveringsfoto; oppskrift og pakning kan avvike)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Lasagne_piece.jpg/250px-Lasagne_piece.jpg","source":"https://commons.wikimedia.org/wiki/File:Lasagne_piece.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Donna Alvita","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},
  // Verified Commons 330 px thumbnails of prepared foods, unmodified.
  // Not exact frozen product appearance, brand, serving size or package.
  fishfingerServing: {"label":"Tilberedte fiskepinner (serveringsfoto, ikke pakningsfoto)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Fishfinger_classic_fried_2.jpg/330px-Fishfinger_classic_fried_2.jpg","source":"https://commons.wikimedia.org/wiki/File:Fishfinger_classic_fried_2.jpg","sourceLabel":"Wikimedia Commons","credit":"© Superbass / CC-BY-SA-4.0 (via Wikimedia Commons)","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},
  friesServing: {"label":"Tilberedte pommes frites (serveringsfoto, ikke pakningsfoto)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Schale_mit_einer_Portion_Pommes_frites.JPG/330px-Schale_mit_einer_Portion_Pommes_frites.JPG","source":"https://commons.wikimedia.org/wiki/File:Schale_mit_einer_Portion_Pommes_frites.JPG","sourceLabel":"Wikimedia Commons","credit":"Foto: 4028mdk09, 25. september 2010","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},
  // Visually checked Wikimedia thumbnail, 330 x 248. Generic falukorv,
  // not a photograph of the Scan package. Unmodified thumbnail.
  falukorvPhoto: {"label":"Falukorv, delt pølse (generelt varefoto, ikke Scan-pakningen)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/5/54/Falukorv.jpg/330px-Falukorv.jpg","source":"https://commons.wikimedia.org/wiki/File:Falukorv.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: Mario Mlynek, 6. mars 2005","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0/"},
  // Unmodified Wikimedia thumbnail of sliced jamón serrano, visually reviewed.
  // Generic serving photo, not an Espuña or Porxas product photograph.
  serranoPlate: {"label":"Serranoskinke i skiver (generelt serveringsfoto, ikke merke eller pakning)","url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/A_plate_of_Jam%C3%B3n_serrano%2C_Madrid%2C_Spain_Jam%C3%B3n_serrano_is_a_type_of_jam%C3%B3n_(dry-cured_Spanish_ham)%2C_which_is_generally_served_in_thin_slices.jpg/330px-A_plate_of_Jam%C3%B3n_serrano%2C_Madrid%2C_Spain_Jam%C3%B3n_serrano_is_a_type_of_jam%C3%B3n_(dry-cured_Spanish_ham)%2C_which_is_generally_served_in_thin_slices.jpg","source":"https://commons.wikimedia.org/wiki/File:A_plate_of_Jam%C3%B3n_serrano%2C_Madrid%2C_Spain_Jam%C3%B3n_serrano_is_a_type_of_jam%C3%B3n_(dry-cured_Spanish_ham)%2C_which_is_generally_served_in_thin_slices.jpg","sourceLabel":"Wikimedia Commons","credit":"Foto: David Adam Kess, 10. juli 2016","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/"},
  // Reviewed existing Open Food Facts references, not new exact package photos.
  // Soignon 150 g is made in Belgium; the 300 g reference is made in France.
  soignonChevre: {id:"6add04183bc06e0c9aca4f34",label:"Soignon chèvre 300 g (annen størrelse og opprinnelse)",url:"https://images.openfoodfacts.org/images/products/352/323/002/9681/front_fr.83.400.jpg",source:"https://world.openfoodfacts.org/product/3523230029681",credit:"© Open Food Facts-bidragsytere",license:"CC BY-SA 3.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0/"},
  // ICA's 300 g and 600 g are the same dessert family, but recipes differ slightly.
  icaOstkaka: {id:"6add04183bc06e0c9aca4f29",label:"ICA Ostkaka 600 g (annen størrelse og oppskrift)",url:"https://images.openfoodfacts.org/images/products/731/869/050/5013/front_sv.3.400.jpg",source:"https://world.openfoodfacts.org/product/7318690505013",credit:"© Open Food Facts-bidragsytere",license:"CC BY-SA 3.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0/"},
  // Previously verified GTIN, brand and pack in Products_export (27)(1).csv.
  // Different sizes/pack formats; reference only, never an exact pack photograph.
  garantBeef12: {id:"6af002e4938fc5b93f2134df",label:"Garant Nötfärs 12% Sverige 500 g (annen størrelse)",url:"https://images.openfoodfacts.org/images/products/734/004/550/4167/front_sv.18.400.jpg",source:"https://world.openfoodfacts.org/product/7340045504167",credit:"© Open Food Facts-bidragsytere"},
  scanBeef12: {id:"6af002e4938fc5b93f2134d8",label:"Scan Nötfärs 12% 1 kg, vakuumpakning (annen pakning)",url:"https://images.openfoodfacts.org/images/products/730/020/538/9003/front_sv.10.400.jpg",source:"https://world.openfoodfacts.org/product/7300205389003",credit:"© Open Food Facts-bidragsytere"},
  // CC0 photo of Twist in a bowl, Kjetil Ree, 2017. Reference only: neither
  // an exact package nor evidence of today's assortment or package weight.
  // The photo license does not independently clear depicted wrapper artwork.
  twistBowl: {label:"Twist i skål (2017, ikke pakningsfoto)",url:"https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/Twist-sk%C3%A5l_%282017%29.jpg/500px-Twist-sk%C3%A5l_%282017%29.jpg",source:"https://commons.wikimedia.org/wiki/File:Twist-sk%C3%A5l_(2017).jpg",sourceLabel:"Wikimedia Commons",credit:"Foto: Kjetil Ree",license:"CC0 1.0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"},
  // Existing reviewed 275 g photo; the manufacturer lists 40/160/275 g as the same Grillchips.
  // https://www.estrella.se/produkter/grillchips/
  estrellaGrill: {id:"6add04310d48451d913300d0",label:"Estrella Grillchips 275 g (ikke 160 g)",url:"https://images.openfoodfacts.org/images/products/731/053/210/6495/front_en.27.400.jpg",source:"https://world.openfoodfacts.org/product/7310532106495",credit:"© Open Food Facts-bidragsytere"},
  // Existing licensed photo from Swedish product row, same named 340 g variant.
  // Norwegian GTIN not documented: reference only, never an exact photograph claim.
  skippyCreamy: {id:"6adcd49ad03ba28fbf3783f8",label:"Skippy Creamy 340 g (svensk produktpost)",url:"https://images.openfoodfacts.org/images/products/003/760/016/0421/front_nb.19.400.jpg",source:"https://world.openfoodfacts.org/product/0037600160421",credit:"© Open Food Facts-bidragsytere"},
  // User's own photo of ordinary extra-thin oats, 1 kg; package barcode not photographed.
  // Catalogue identity: https://www.coop.se/handla/varor/skafferi/flingor-m-sli/gryn/havregryn-7310130321283/
  // The 500 g GTIN 7310130007453 is organic and is NOT the same variant.
  gyllenhammars: {label:"Gyllenhammars Havregryn 1 kg",url:"/illustrations/gyllenhammars-havregryn.webp",credit:"Eget innsendt produktfoto",license:"Bruksrett til offentlig visning må bekreftes",licenseUrl:null,source:null,exactPackage:true},
  // User-submitted photo, cropped/resized in the private draft. Public use permission
  // must be confirmed before release; do not claim a Creative Commons license.
  mollarens: {label:"Möllarens Vetemjöl 5 kg",url:"/illustrations/mollarens-hvetemel.webp",credit:"Eget innsendt produktfoto",license:"Bruksrett til offentlig visning må bekreftes",licenseUrl:null,source:null,exactPackage:true},
  colaTen: {id:"6b1301d9b52c2dee241cdab8",label:"Coca-Cola Original 10 × 330 ml (ikke sekspakningen)",url:"https://images.openfoodfacts.org/images/products/544/900/027/3536/front_nb.18.400.jpg",source:"https://world.openfoodfacts.org/product/5449000273536",credit:"Photo by openfoodfacts-contributors per Open Food Facts"},
  majesty: {id:"6af154576e8a94c2739bbe16",label:"Majesty baconterninger 500 g",url:"https://images.openfoodfacts.org/images/products/570/719/606/0515/front_sv.4.400.jpg",source:"https://world.openfoodfacts.org/product/5707196060515",credit:"Photo by macrofactor per Open Food Facts"},
  melange: {id:"6af15455262933aa958af54f",label:"Melange Original 500 g, norsk emballasje",url:"https://images.openfoodfacts.org/images/products/703/611/000/9698/front_nb.25.400.jpg",source:"https://world.openfoodfacts.org/product/7036110009698",credit:"Photo by openfoodfacts-contributors per Open Food Facts"},
  pepsi: {id:"6b1301cd2a5d16d0b3f89c34",label:"Pepsi Max 4 × 1,5 l",url:"https://images.openfoodfacts.org/images/products/704/461/887/4687/front_en.6.400.jpg",source:"https://world.openfoodfacts.org/product/7044618874687",credit:"Photo by openfoodfacts-contributors per Open Food Facts"},
  jarlsberg: {id:"6b129f4ebea9e04792c1a940",label:"Jarlsberg hel bit 700 g",url:"https://images.openfoodfacts.org/images/products/703/801/005/3368/front_en.46.400.jpg",source:"https://world.openfoodfacts.org/product/7038010053368/jarlsberg-tine",credit:"Photo by macrofactor per Open Food Facts"},
  cola: {id:"6ae819cfd381e556767a0ca0",label:"Coca-Cola 500 ml",url:"https://images.openfoodfacts.org/images/products/000/007/351/3513/front_en.4.400.jpg",source:"https://world.openfoodfacts.org/product/0000073513513",credit:"© Open Food Facts-bidragsytere"},
  zeroBottle: {id:"6add04310d48451d913300a8",label:"Coca-Cola Zero 500 ml",url:"https://images.openfoodfacts.org/images/products/544/900/013/1836/front_en.673.400.jpg",source:"https://world.openfoodfacts.org/product/5449000131836",credit:"© Open Food Facts-bidragsytere"},
  zeroCan: {id:"6add04310d48451d913300a7",label:"Coca-Cola Zero 330 ml",url:"https://images.openfoodfacts.org/images/products/500/011/263/7939/front_sv.4.400.jpg",source:"https://world.openfoodfacts.org/product/5000112637939",credit:"© Open Food Facts-bidragsytere"},
};
const recipients = new Map();
recipients.set("6add044aa1bbb99de4fbceb8",["gyllenhammars","Havregryn","Gyllenhammars",1000,"g","1kg","","7310130321283",false]);
for (const id of ["6af15458e97fffe652df51fe","6af154576e8a94c2739bbe1f","6af15455262933aa958af54c"])
  recipients.set(id,["mollarens","Hvetemel","Möllarens",5,"kg","5 kg","Möllarens, 5 kg","",false]);
// 2026-12-09 Products_export (18).csv: same named product and package
// across store-specific rows. No GTIN verification; reference only.
recipients.set("6af15458e97fffe652df51f6",["majesty","Baconterninger","Majesty",500,"g","500 g","Majesty, 500 g","",false]);
for (const id of ["6af15458e97fffe652df5201","6af154576e8a94c2739bbe22"])
  recipients.set(id,["melange","Melange","",500,"g","500 g","500 g","",false]);
for (const id of ["6b163df272ae8f61a58947e6","6b0d03b5ffa5c9afdef1e6c2","6af15455262933aa958af544"])
  recipients.set(id,["pepsi","Pepsi Max","",12,"l","8x1,5 liter","8x1,5 liter","",false]);
for (const [id,description] of [
  ["6b0d03b77e79729d475b2eff","Tine, hel bit"],
  ["6b03c95443a0f2fbf0762c34","Tine, hel bit (ca. 830 g)"],
  ["6adedeb8fdd13aa8acf4243a","Tine, hel bit"],
]) recipients.set(id,["jarlsberg","Jarlsberg","Tine",1,"kg","Pris per kg · veievare",description,"",true]);
for (const [id,donor,name,brand,qty,barcode] of [
  ["6add04310d48451d913300b6","cola","Coca-Cola","COCA-COLA",1000,"5000112689853"],
  ["6add04310d48451d913300af","zeroBottle","Coca-Cola Zero","Coca-Cola",1500,"5000112689792"],
  ["6add04310d48451d913300ad","zeroBottle","Coca-Cola Zero","COCA-COLA ZERO",1000,"5000112689839"],
  ["6add04310d48451d913300ab","zeroBottle","Coca-Cola Zero","COCA-COLA ZERO",500,"5000112695588"],
  ["6add04310d48451d913300aa","zeroCan","Coca-Cola Zero","COCA-COLA ZERO",330,"5000112696677"],
]) recipients.set(id,[donor,name,brand,qty,"ml",qty+" ml","",barcode,false]);

// Both Swedish EANs are explicitly listed as Original 6 x 33 cl by ICA.
 // Source photograph is the already reviewed Norwegian ten-pack, NOT either six-pack.
recipients.set("6ae96ab9a2a212db20f07458",["colaTen","Coca-Cola Original","COCA-COLA",1980,"ml","6 × 330 ml","","5000112697674",false,6]);
recipients.set("6add04310d48451d913300b1",["colaTen","6-pack","Coca-Cola",1980,"ml","1980 ml","","5449000259110",false,6]);

// Products_export (27)(1).csv and approved match 6b1d4abfd16b59351eeb73d2.
recipients.set("6b1d4abab0a60fff2312f6b6",["skippyCreamy","Peanøttsmør Creamy","Skippy",340,"g","340 g","Skippy Creamy peanøttsmør, 340 g. Peanøtter 90 %, sukker, rapsolje, bomullsfrøolje, salt. Produsert i Nederland.","",false,1,"NO"]);

// Reviewed catalogue snapshot; exact 160 g EAN confirmed by Coop.
// https://www.coop.se/handla/varor/godis-glass-snacks/chips/potatischips/chips-grill-7310532305959/
// Donor image was previously checked in the export, but fresh download was unavailable.
recipients.set("6add04310d48451d913300cf",["estrellaGrill","Grillchips","ESTRELLA",160,"g","160 g","","7310532305959",false]);

// Products_export (27)(1).csv, approved matches 6b1c76074cff7082cdb8269a/b.
// Same confectionery family; different sizes, assortment may differ.
recipients.set("6b1be3f4cce23353a45a4130",["twistBowl","Freia Twist","Freia",300,"g","300 g","Blandet sjokolade og karameller, 300 g","",false,1,"NO"]);
for (const id of ["6b163df272ae8f61a58947e9","6b163deedafcbdf2cbc2162c"])
  recipients.set(id,["twistBowl","Twist","Marabou",490,"g","490 g","Marabou, 490 g","",false]);

// Same brand, cut and fat percentage, per reviewed catalogue rows.
 // https://www.hemkop.se/produkt/Notfars-12procent-Sverige-101106312_ST
 // https://www.hemkop.se/produkt/Notfars-12procent-Sverige-101203634_KG
 // https://www.coop.se/handla/varor/kott-fagel-chark/notkott/notfars/notfars-12-7300206530008/
 // Source photos previously checked in the export; fresh remote fetch unavailable.
recipients.set("6af93cb41ba29b59790f283e",["garantBeef12","Nötfärs 12% Sverige","Garant",300,"g","300 g","","7340045504143",false]);
recipients.set("6af002e4938fc5b93f2134de",["garantBeef12","Nötfärs 12% Sverige","Garant",1000,"g","1kg","","2355022200005",false]);
recipients.set("6add04183bc06e0c9aca4f03",["scanBeef12","Nötfärs 12%","Scan",500,"g","500 g","","7300206530008",false]);

// Reviewed product export and manufacturer/retailer identity on 2026-12-13.
// https://www.dabas.com/productsheet/03523230062633
// https://www.dabas.com/productsheet/03523230029681
// https://www.ica.se/produkt/ostkaka-smalandsk-300g-ica-2140139/
// https://www.ica.se/produkt/ostkaka-600g-ica-2099929/
// Existing image provenance in export; fresh remote image download unavailable.
// Never use these as evidence of identity, origin, ingredients or package size.
recipients.set("6add04183bc06e0c9aca4f2c",["soignonChevre","Getost","Soignon",150,"g","150 g","","3523230062633",false]);
recipients.set("6add04183bc06e0c9aca4f2f",["icaOstkaka","Ostkaka Småländsk","ICA",300,"g","300 g","","7318690520191",false]);

// Five reviewed empty-image rows from Products_export (27)(1).csv.
recipients.set("6af154576e8a94c2739bbe1c",["serranoPlate","Serranoskinke","Espuña",250,"g","250 g","Espuña, 250 g (maks 2 stk)","",false]);
recipients.set("6adedeba2012d3943144a03b",["serranoPlate","Serranoskinke","Espuña",250,"g","250 g","Espuña, 250 g","",false]);
recipients.set("6af15455262933aa958af549",["serranoPlate","Serranoskinke","Porxas",400,"g","400 g","Porxas, 400 g (maks 2 stk)","",false]);
recipients.set("6adedeb8fdd13aa8acf4243f",["serranoPlate","Serranoskinke","Porxas",400,"g","400 g","Porxas, 400 g","",false]);
recipients.set("6addf2a70bac1ab660d132ca",["serranoPlate","Serranoskinke","Porxas",400,"g","400 g","Porxas, 400 g","",false]);

// Products_export (27)(1).csv; reviewed offer identity also listed by Coop:
 // https://www.coop.se/handla/varor/kott-fagel-chark/korv/falukorv/falukorv-ring-7300206787006/
recipients.set("6addf2a3d060b75c12a50721",["falukorvPhoto","Falukorv","Scan",800,"g","800 g","Scan, ring, 800 g","",false]);

// Three reviewed empty-image rows from Products_export (27)(1).csv.
 // Coarse-cut Opphøgde Potteter intentionally excluded.
recipients.set("6add03cda702c50eac13d653",["fishfingerServing","Fiskepinner 480 g","",480,"g","480 g","","",false,"","NO"]);
recipients.set("6b1336da9e36b8b4b11a551d",["friesServing","Pommes Express","R",450,"g","450 g","","",false,1,"NO"]);
recipients.set("6b1336d9ee40dc5c6b5321c6",["friesServing","Pommes frites","Prima Lavpris",1200,"g","1,2 kg","","",false,1,"NO"]);
 
// Exact reviewed export rows: dry pasta and prepared lasagne must remain separate.
// https://www.mathem.se/se/products/7294-barilla-lasagneplattor/
// https://www.dabas.com/productsheet/07393263084461
recipients.set("6b1c7a6579aa55ae358a8b2e",["lasagneSheets","Lasagneplattor","Barilla",500,"g","500 g","Lasagneplattor 500 g, Barilla","",false,1]);
recipients.set("6add04183bc06e0c9aca4efc",["lasagneServing","Köttfärslasagne","Nyhléns Hugosons",420,"g","420 g","","7393263084461",false,""]);

// Reviewed Swedish offer from Products_export (27)(1).csv; dry pancake mix.
recipients.set("6ae819d3cb35504ae6bd196d",["pancakesServing","Pannekaker","Toro",541,"g","541 g","Toro, familiepakning, 541 g","",false]);

// Four reviewed empty-image Ayran rows in Products_export (27)(1).csv.
recipients.set("6af2a57616d6aeaaa9465ab5",["ayranServing","Yoghurtdryck Ayran 2%","Salakis",1000,"ml","1000 ml","","4099936005070",false]);
recipients.set("6af2a57616d6aeaaa9465ab4",["ayranServing","Yoghurtdryck Ayran 2%","Salakis",500,"ml","500 ml","","4099936005056",false]);
recipients.set("6add04183bc06e0c9aca4f45",["ayranServing","Yoghurtdryck Ayran Turkisk","Larsa Foods",500,"ml","500 ml","","7350056797700",false]);
recipients.set("6add04183bc06e0c9aca4f39",["ayranServing","Turkisk Yoghurtdryck Ayran 2,4%","Larsa Foods",1000,"ml","1000 ml","","7350056796000",false]);

// Five exact empty-image rows from Products_export (27)(1).csv.
 // Salakis 10%: https://salakis.no/produkter/tyrkisk-yoghurt-10/
 // The existing 500 g photo (GTIN 7392672000468) belongs to the 17% variant:
 // https://www.dabas.com/productsheet/07392672000468 — not reused for 10%.
 // Norrmejerier: https://www.dabas.com/productsheet/07310861012917
recipients.set("6ae819d936e32d785efb1fba",["plainYogurt","Tyrkisk Yoghurt","Salakis",1,"kg","1 kg","Salakis, Naturell 10%, 1 kg (maks 2 stk)","",false,"","SE"]);
recipients.set("6addf2a3d060b75c12a5072b",["plainYogurt","Tyrkisk yoghurt","Salakis",1,"kg","1 kg","Salakis, Naturell 10%, 1 kg (maks 2 stk)","",false,"","SE"]);
recipients.set("6add04183bc06e0c9aca4f3d",["plainYogurt","Matyoghurten 10%","Norrmejerier",200,"g","200 g","","7310861012917",false,"","SE"]);
recipients.set("6add03cda702c50eac13d63f",["plainYogurt","Yoghurt naturell 150 g","",150,"g","150 g","","",false,"","NO"]);
recipients.set("6add04183bc06e0c9aca4f42",["mangoBananaYogurt","Yoghurtdryck mango banan laktosfri","Robby",200,"ml","200 ml","","4002971655407",false,"","SE"]);

// Products_export (27)(1).csv: reviewed ICA frozen puff pastry, empty image_url.
recipients.set("6adcd49ad03ba28fbf3783eb",["puffPastryRaw","Smördeg Fryst","ICA",400,"g","400 g","","7318690094562",false]);

// Exact empty-image rows from Products_export (27)(1).csv.
// Parsley butter only; do not substitute black garlic, truffle or chimichurri.
recipients.set("6adcd49ad03ba28fbf3783f6",["herbButterServing","Kryddsmör persilja","Biggans",100,"g","100 g","","0000073501756",false]);
recipients.set("6adcd49ad03ba28fbf3783ec",["herbButterServing","Persiljesmör","Biggans",65,"g","65 g","","0000073501657",false]);

// Reviewed empty image fields in Products_export (27)(1).csv.
 // Garant 800 g same named 12% variant listed at Hemköp, not exact pack.
 // Existing donor 500 g photo previously checked in export; no fresh download here.
recipients.set("6b027754a7fa3e51522231f8",["garantBeef12","Nötfärs 12% Sverige","Garant",800,"g","800 g","","7340083498893",false]);
recipients.set("6add03cda702c50eac13d654",["muesliDry","Müsli 750 g","",750,"g","750 g","","",false,"","NO"]);

// Two reviewed 500 g rows from Products_export (27)(1).csv and approved match.
 // Do not reuse the submitted 1 kg Gyllenhammars packaging for the 500 g organic variant.
recipients.set("6add03cda702c50eac13d647",["rolledOatsBowl","Havregryn 500 g","",500,"g","500 g","","",false,"","NO"]);
recipients.set("6add044aa1bbb99de4fbcebd",["rolledOatsBowl","Havregryn","GYLLENHAMARS",500,"g","500 g","","7310130007453",false,"","SE"]);

// Two reviewed variable-weight whole turkey products in Products_export (27)(1).csv.
// Keep breast roast, cooked turkey and other cuts distinct.
recipients.set("6b129f4ebea9e04792c1a941",["wholeTurkeyRaw","Frossen Hel Kalkun","Prior",5400,"g","ca. 5,4 kg","Hel kalkun med innmat, ca. 5,4 kg, variabel vekt","",true,1,"NO"]);
recipients.set("6b0d03b5ffa5c9afdef1e6be",["wholeTurkeyRaw","Hel kalkun","Ingelsta Kalkon",1,"kg","Pris per kg · veievare","Ingelsta Kalkon, fryst","",true,"","SE"]);

// Swedish 600 g stage 2 powder, not Norwegian 500 g, stage 1 or ready-to-drink.
 // https://www.mathem.se/se/products/4251-hipp-combiotik-2-tillskottsnaring-pulver-eko/
 // Before public release verify photo rights, barcode and infant/follow-on formula presentation rules.
recipients.set("6b12fe88225cb4fb8a65d04f",["hippCombiotik2","Combiotik 2 Tillskottsnäring Pulver EKO","HiPP",600,"g","600 g","","",false,1,"SE"]);

// Both reviewed Swedish Mathem 2 l Pfanner cartons, confirmed 2026-12-16.
// Generic serving reference only; different flavours and price rows stay separate.
recipients.set("6b17178c80b9185499566f37",["icedTeaServing","Pfanner Iste Persika","Pfanner",2,"l","2 l","Ferdigblandet iste av svart te med fersken, 2 l kartong","",false,1,"SE"]);
recipients.set("6b17178c80b9185499566f36",["icedTeaServing","Pfanner Iste Citron & Lime","Pfanner",2,"l","2 l","Ferdigblandet iste av svart te med sitron og lime, 2 l kartong","",false,1,"SE"]);

// Three reviewed 15 Dec empty-image rows; share already licensed general photos.
// Saltå Kvarn's Sol 600 g is rolled oats, not a fiber mix or a branded package.
// https://www.coop.se/handla/varor/skafferi/flingor-m-sli/gryn/sol-havregryn-7317731714100/
recipients.set("6add044aa1bbb99de4fbcec3",["rolledOatsBowl","Sol havregryn","Salta Kvarn",600,"g","600 g","","7317731714100",false,"","SE"]);
// Two further store-specific rows of the same already-reviewed Ingelsta frozen whole turkey.
// Generic raw whole turkey only (not frozen package or exact weight).
recipients.set("6b03c95694320956e95e9fd7",["wholeTurkeyRaw","Hel kalkun","Ingelsta Kalkon",1,"kg","Pris per kg · veievare","Ingelsta Kalkon, fryst, pr kg","",true,"","SE"]);
recipients.set("6af15455262933aa958af547",["wholeTurkeyRaw","Hel kalkun","Ingelsta Kalkon",1,"kg","Pris per kg · veievare","Ingelsta Kalkon, fryst","",true,"","SE"]);

// 2026-12-15 export: 27 individually reviewed icon-only rows.
// Generic references preserve own images and are never exact packaging or price claims.
// potatoGratin
recipients.set("6b163df0f3832bbe70fd341f",["potatoGratin","Potetgrateng","Längta",2.0,"kg","2 kg","Längta, 2 kg (maks 2 stk)","",false,"","SE"]);
recipients.set("6b03c95443a0f2fbf0762c33",["potatoGratin","Potetgrateng","Längta",2.0,"kg","2 kg","Längta, 2 kg","",false,"","SE"]);
recipients.set("6af15458e97fffe652df51fd",["potatoGratin","Potetgrateng","Längta",2.0,"kg","2 kg","Längta, 2 kg (maks 2 stk)","",false,"","SE"]);
recipients.set("6ae819d3cb35504ae6bd1964",["potatoGratin","Potetgrateng","Längta",800.0,"g","800 g","Längta, 800 g","",false,"","SE"]);
recipients.set("6addf2a70bac1ab660d132c1",["potatoGratin","Potetgrateng","Längta",800.0,"g","800 g","Längta, 800 g","",false,"","SE"]);
recipients.set("6addf2a56417dd3d0c799482",["potatoGratin","Potetgrateng","Längta",800.0,"g","800 g","Längta, 800 g","",false,"","SE"]);
recipients.set("6addf2a3d060b75c12a50724",["potatoGratin","Potetgrateng","Längta",2.0,"kg","2 kg","Längta, 2 kg","",false,"","SE"]);
// wingsServing
recipients.set("6b1336e96dc01c0ad3273a05",["wingsServing","Økologiske kyllingvinger","Hovelsrud",290.0,"g","ca. 290 g","","",false,1.0,"NO"]);
recipients.set("6b1336e8f2709edfb53113bf",["wingsServing","Grillet kyllingvingemiks","Ytterøy",1000.0,"g","1 kg","","",false,1.0,"NO"]);
recipients.set("6b1336e787f35220c1764f69",["wingsServing","Kyllingvinger grillet","Ytterøy",900.0,"g","900 g","","",false,1.0,"NO"]);
recipients.set("6b03c9531e0c3518a474a8c9",["wingsServing","Partyvinger","Kronfågel",1.5,"kg","1,5 kg","Kronfågel, fryst, 1,5 kg (maks 2 stk)","",false,"","SE"]);
recipients.set("6ae819d936e32d785efb1fb3",["wingsServing","Partyvinger","Kronfågel",1.5,"kg","1,5 kg","Kronfågel, fryst, 1,5 kg","",false,"","SE"]);
recipients.set("6addf2a3d060b75c12a50726",["wingsServing","Partyvinger","Kronfågel",1.5,"kg","1,5 kg","Kronfågel, fryst, 1,5 kg","",false,"","SE"]);
// nuggetsServing
recipients.set("6b1336e905a0ed33d38aa5bf",["nuggetsServing","Kyllingnuggets XXL","REMA 1000",900.0,"g","900 g","","",false,1.0,"NO"]);
recipients.set("6ae819d48d75b325268034cf",["nuggetsServing","Kyllingnuggets","Kronfågel",2.5,"kg","2,5 kg","Kronfågel, fryst, 2,5 kg (maks 2 stk)","",false,"","SE"]);
recipients.set("6addf2a3d060b75c12a50727",["nuggetsServing","Kyllingnuggets","Kronfågel",2.5,"kg","2,5 kg","Kronfågel, fryst, 2,5 kg","",false,"","SE"]);
// hamburgerPatties
recipients.set("6b129cb5db099757738796c0",["hamburgerPatties","Frosne hamburgere","Vår Laveste Pris",1000.0,"g","10 × 100 g","81 % storfekjøtt, fryst","",false,"","NO"]);
recipients.set("6b0d03b49da4133af3668187",["hamburgerPatties","Angusburger","Lindströms",1130.0,"g","10 x 113 g","Lindströms, 10 x 113 g, fryst","",false,"","SE"]);
recipients.set("6b03c95443a0f2fbf0762c35",["hamburgerPatties","Hamburgere","Tulip",1800.0,"g","20 x 90 g","Tulip, 20 x 90 g, fryst","",false,"","SE"]);
recipients.set("6b03c95443a0f2fbf0762c31",["hamburgerPatties","Angusburgere","Lindströms",1130.0,"g","10 x 113 g","Lindströms, 10 x 113 g, fryst (maks 2 stk)","",false,"","SE"]);
recipients.set("6ae819d936e32d785efb1fb0",["hamburgerPatties","Angusburgere","Lindströms",1130.0,"g","10 x 113 g","Lindströms, 10 x 113 g, fryst","",false,"","SE"]);
recipients.set("6adedebcee969ed94ad33062",["hamburgerPatties","Hamburgere","Tulip",1800.0,"g","20x90 g","Tulip, fryst, 20x90 g","",false,"","SE"]);
// tortillaChips
recipients.set("6af002e4938fc5b93f2134e9",["tortillaChips","Tortillachips ost","Xtra",450.0,"g","450 g","","7340191141414",false,"","SE"]);
recipients.set("6add04310d48451d913300d5",["tortillaChips","Tortillachips Havssalt","Garant",200.0,"g","200 g","","7340083468070",false,"","SE"]);
recipients.set("6add04310d48451d913300d4",["tortillaChips","Tortillachips Chili","Garant",200.0,"g","200 g","","7340083467523",false,"","SE"]);
recipients.set("6add04310d48451d913300d3",["tortillaChips","Tortillachips Ost","Garant",200.0,"g","200 g","","7340083467516",false,"","SE"]);
recipients.set("6add03cda702c50eac13d64c",["tortillaChips","Tortillachips 450 g","",450.0,"g","450 g","","",false,"","NO"]);

const norm = v => String(v ?? "").trim().toLowerCase();
export function referenceImageFor(product) {
  if (!product || product.is_demo || product.is_sample ||
      product.is_variant_group || product.package_uncertain || norm(product.image_url)) return null;
  const row = recipients.get(product.id);
  if (!row) return null;
  const [donor,name,brand,qty,unit,pack,description,barcode,weight,packCount = "",country = "SE"] = row;
  if (product.country !== country) return null;
  if (norm(product.name) !== norm(name) || norm(product.brand) !== norm(brand) ||
      Number(product.quantity) !== qty || norm(product.unit) !== unit ||
      norm(product.package_label) !== norm(pack) || norm(product.variant_description) !== norm(description) ||
      norm(product.barcode) !== barcode || norm(product.pack_count) !== norm(packCount) || Boolean(product.sold_by_weight) !== weight) return null;
  const image = donors[donor];
  return image.exactPackage || image.license ? {...image} : { ...image, license:"CC BY-SA 3.0", licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0/" };
}

// One main image per compact comparison. The product on the selected side
// keeps its own label and link. Do not copy a photo to the other product.
// A specifically reviewed photo hold never changes the saved product record.
export function compactPhotoSides(no, se) {
  const sides = [no, se].filter(side => side?.product);
  const own = side => typeof side?.product?.image_url === "string" &&
    side.product.image_url.trim() && !isReviewedImageConflict(side.product);
  const photos = sides.filter(own);
  // Preserve the explicitly preferred Norwegian Prior package for this pair.
  const preferred = photos.find(side => side.product.id === "6ae2d397cf27009fc7bf960c" &&
    side.product.barcode === "7039610026233" &&
    side.product.image_url === "https://bilder.ngdata.no/7039610026233/meny/large.jpg");
  if (preferred) return [preferred];
  // No automatic quality score: prefer an existing documented credit/license,
  // then the Swedish side as a stable tie-breaker.
  const documented = photos.filter(side => norm(side.product.image_license) && norm(side.product.image_credit));
  if (documented.length) return [documented.at(-1)];
  if (photos.length) return [photos.at(-1)];
  const references = sides.filter(side => referenceImageFor(side.product));
  if (references.length) return [references.at(-1)];
  return sides.length ? [sides.at(-1)] : [];
}
