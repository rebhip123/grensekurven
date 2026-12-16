// Catalogue-only grouping: manually reviewed product snapshots, 16 Dec 2026.
// No product merges, new matches, or price writes. Preserve names, package sizes
// and every store-specific product. Capsule source checks:
// https://www.mathem.se/se/products/67709-starbucks-espresso-roast-kaffekapslar/
// https://www.mathem.se/se/products/67840-starbucks-espresso-roast-kaffekapslar/
// https://www.delitea.se/starbucks-espresso-roast-36-st (EAN 8445291367647).
// The Norwegian 10-pack is already an approved match for the Swedish 10-pack.
const specs = [
  // Reviewed coffee, real cheese and juice catalogue snapshots, 16 Dec 2026.
  {"key":"coffee","title":"Filterkaffe","note":"Filtermalt kaffe. Ulike merker og brenningsgrader.","unit":"kg","rows": [
    ["6ade5f5d0dd372777cb21ee2","NO","Mount Kenya","Jacobs utvalgte",200,"g","7040913336912",1,"Kjøp Mount Kenya. Filtermalt 200g Jacobs Utvalgte hos MENY - 109,00 kr | MENY","meny","7040913336912","https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/mount-kenya-7040913336912"],
    ["6ade5f5d0dd372777cb21ee1","NO","Løfbergs Lila","Löfbergs",450,"g","7310050001043",1,"Kjøp Løfbergs Lila. 450g Filtermalt hos MENY - 129,00 kr | MENY","meny","7310050001043","https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/lofbergs-lila-7310050001043"],
    ["6ade5f5d0dd372777cb21edb","NO","Blå Java","Jacobs utvalgte",200,"g","7040913336899",1,"Kjøp Blå Java. Filtermalt 200g Jacobs Utvalgte hos MENY - 119,00 kr | MENY","meny","7040913336899","https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/bla-java-7040913336899"],
    ["6ade5f5d0dd372777cb21ed9","NO","Tropisk Aroma","Jacobs utvalgte",200,"g","7040913336882",1,"Kjøp Tropisk Aroma. Filtermalt 200g Jacobs Utvalgte hos MENY - 109,00 kr | MENY","meny","7040913336882","https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/tropisk-aroma-7040913336882"],
    ["6ade5f5d0dd372777cb21ed8","NO","Guatemala","Jacobs utvalgte",200,"g","7040913336929",1,"Kjøp Guatemala. Filtermalt 200g Jacobs Utvalgte hos MENY - 119,00 kr | MENY","meny","7040913336929","https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/guatemala-7040913336929"],
    ["6ade5f5d0dd372777cb21ed6","NO","Evergood Classic","Evergood",500,"g","7040913336752",1,"Kjøp Evergood Classic. Filtermalt 500g hos MENY - 129,00 kr | MENY","meny","7040913336752","https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/evergood-classic-7040913336752"],
    ["6addd63f08825ef58d5e5ef1","NO","Evergood Classic","Evergood",250,"g","7040913336684",1,"Kjøp Evergood Classic. Filtermalt 250g hos MENY - 69,90 kr | MENY","meny","7040913336684","https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/evergood-classic-7040913336684"],
    ["6addd63f08825ef58d5e5eee","NO","Evergood Dark","Evergood",250,"g","7040913336790",1,"Kjøp Evergood Dark. Roast Filtermalt 250g hos MENY - 74,90 kr | MENY","meny","7040913336790","https://meny.no/varer/drikke/kaffe/filtermalt-kaffe/evergood-dark-7040913336790"]
  ]},
  {"key":"coffeeBeans","title":"Hele kaffebønner","note":"Hele bønner med koffein, ulike merker og brenningsgrader. Ikke filtermalt, pressmalt eller kapsler.","unit":"kg","rows": [
    ["6ade5f5d0dd372777cb21ee4","NO","Costa Rica Tres","Jacobs utvalgte",500,"g","7040913336974",1,"Kjøp Costa Rica Tres. Rios Hele Bønner 500g Jacobs hos MENY - 249,00 kr | MENY","meny","7040913336974","https://meny.no/varer/drikke/kaffe/hele-kaffebonner/costa-rica-tres-7040913336974"],
    ["6ade5f5d0dd372777cb21ee3","NO","Blå Java","Jacobs utvalgte",500,"g","7040913336950",1,"Kjøp Blå Java. Hele Bønner 500g Jacobs Utvalgte hos MENY - 269,00 kr | MENY","meny","7040913336950","https://meny.no/varer/drikke/kaffe/hele-kaffebonner/bla-java-7040913336950"],
    ["6ade5f5d0dd372777cb21ee0","NO","Espresso Italian","Jacobs utvalgte",500,"g","7040913337001",1,"Kjøp Espresso Italian. Hele Bønner 500g Jacobs Utvalgte hos MENY - 269,00 kr | MENY","meny","7040913337001","https://meny.no/varer/drikke/kaffe/hele-kaffebonner/espresso-italian-7040913337001"],
    ["6ade5f5d0dd372777cb21eda","NO","Tropisk Aroma","Jacobs utvalgte",500,"g","7040913336943",1,"Kjøp Tropisk Aroma. Hele Bønner 500g Jacobs Utvalgte hos MENY - 269,00 kr | MENY","meny","7040913336943","https://meny.no/varer/drikke/kaffe/hele-kaffebonner/tropisk-aroma-7040913336943"],
    ["6addf29866984aaed7dbaa10","NO","Evergood Classic","Evergood",500,"g","7040913336776",1,"Kjøp Evergood Classic. Hele Bønner 500g hos MENY - 129,00 kr | MENY","meny","7040913336776","https://meny.no/varer/drikke/kaffe/hele-kaffebonner/evergood-classic-7040913336776"],
    ["6addd63f08825ef58d5e5ef6","NO","Evergood Dark","Evergood",500,"g","7040913336813",1,"Kjøp Evergood Dark. Roast Hele Bønner 500g hos MENY - 135,00 kr | MENY","meny","7040913336813","https://meny.no/varer/drikke/kaffe/hele-kaffebonner/evergood-dark-7040913336813"],
    ["6adcd49ad03ba28fbf3783e2","SE","Kaffebönor Espresso Rossa","Lavazza",500,"g","8000070036321","","","primat","8000070036321",""],
    ["6adcd49ad03ba28fbf3783e1","SE","Kaffebönor Hazienda","ZOÉGAS",450,"g","7310731101840","","","primat","7310731101840",""]
  ]},
  {"key":"gratedTine","title":"Revet ost – TINE","note":"Ekte revet ost og osteblandinger. Smak og ostesorter varierer; ikke ren mozzarella eller pizzatopping.","unit":"kg","rows": [
    ["6b1336d79a17fe2d07b8a4ab","NO","Revet ost 4 oster","TINE",250,"g","",1,"","oda","","https://oda.com/no/products/8240-tine-revet-ost-4-oster/"],
    ["6b1336d5aa64961364885662","NO","Revet ost Original","TINE",300,"g","",1,"","oda","","https://oda.com/no/products/161-tine-revet-ost-original/"],
    ["6b1336d5a8aedcc6e4acfa00","NO","Ekte revet ost Økonomipakke","TINE",370,"g","",1,"","oda","","https://oda.com/no/products/63940-tine-ekte-revet-ost-okonomipakke/"]
  ]},
  {"key":"saladCheese","title":"Salatost","note":"Salatost fra ulike produsenter. Holdes adskilt fra ekte feta.","unit":"kg","rows": [
    ["6ade6eaee2397440f3bca7b0","SE","Salladsost","Coop",200,"g","7340191149182","","","primat","7340191149182",""],
    ["6ade6eaee2397440f3bca7af","SE","Salladsost","Xtra",250,"g","7340191179417","","","primat","7340191179417",""]
  ]},
  {"key":"bravoOrange","title":"Appelsinjuice","note":"Appelsinjuice fra ulike merker og pakninger. Fruktkjøtt, nypresset/fra konsentrat kan variere. Ikke nektar, saft eller andre smaker.","unit":"l","rows": [
    ["6add044aa1bbb99de4fbcefe","SE","Apelsinjuice","Bravo",2000,"ml","7310867561006","","","primat","1364740",""],
    ["6add044aa1bbb99de4fbcefc","SE","Apelsinjuice","Bravo",250,"ml","7310867000369","","","primat","2168267",""],
    ["6add044aa1bbb99de4fbcefa","SE","Apelsinjuice","Bravo",1000,"ml","7310867561402","","","primat","1437715",""],
    ["6addd63f08825ef58d5e5ef3","NO","Appelsinjuice","Tine",1,"l","7038010058721",1,"","meny","7038010058721","https://meny.no/varer/drikke/juice/appelsinjuice-7038010058721"],
    ["6addd63f08825ef58d5e5eeb","NO","Appelsinjuice","Cevita",1,"l","7040518510533",1,"","meny","7040518510533","https://meny.no/varer/drikke/juice/appelsinjuice-7040518510533"],
    ["6addd63f08825ef58d5e5ee9","NO","Appelsinjuice","Cevita",1,"l","7040518510441",1,"","meny","7040518510441","https://meny.no/varer/drikke/juice/appelsinjuice-7040518510441"],
    ["6addd63f08825ef58d5e5ee7","NO","Appelsinjuice","Tine",1.75,"l","7038010043642",1,"","meny","7038010043642","https://meny.no/varer/drikke/juice/appelsinjuice-7038010043642"],
    ["6addd63f08825ef58d5e5ee6","NO","Appelsinjuice","Cevita",0.33,"l","7040518510434",1,"","meny","7040518510434","https://meny.no/varer/drikke/juice/appelsinjuice-7040518510434"],
    ["6addd4150af6d1b60f868ff7","NO","Appelsinjuice","Tine",1,"l","7038010007231",1,"","meny","7038010007231","https://meny.no/varer/drikke/juice/appelsinjuice-7038010007231"],
    ["6addd4150af6d1b60f868ff6","NO","Appelsinjuice","Tine",1,"l","7038010043635",1,"","meny","7038010043635","https://meny.no/varer/drikke/juice/appelsinjuice-7038010043635"],
    ["6addd4150af6d1b60f868ff3","NO","Appelsinjuice","Cevita",1,"l","7040518510427",1,"","meny","7040518510427","https://meny.no/varer/drikke/juice/appelsinjuice-7040518510427"],
    ["6add044aa1bbb99de4fbceff","SE","Apelsinjuice med Fruktkött","Garant",1000,"ml","7311043019014","","","primat","101730188_ST",""],
    ["6add044aa1bbb99de4fbcefd","SE","Apelsinjuice","Innocent",330,"ml","5038862017022","","","primat","2974801",""],
    ["6add044aa1bbb99de4fbcefb","SE","Apelsinjuice","Fontana",1000,"ml","5290074002221","","","primat","2080451",""],
    ["6add044aa1bbb99de4fbcef5","SE","Apelsinjuice Nypressad","Brämhults",850,"ml","7313619002697","","","primat","101888749_ST",""],
    ["6add044aa1bbb99de4fbcef3","SE","Apelsinjuice Nypressad","Brämhults",850,"ml","7313619001539","","","primat","101324030_ST",""],
    ["6add044aa1bbb99de4fbceef","SE","Apelsinjuice","Coop",1000,"ml","7340191176225","","","primat","7340191176225",""],
    ["6add044aa1bbb99de4fbceed","SE","Apelsinjuice","Coop",1000,"ml","7340191150843","","","primat","7340191150843",""]
  ]},
  {"key":"garantApple","title":"Eplejuice – Garant","note":"Samme navngitte eplejuice, ulike pakninger.","unit":"l","rows": [
    ["6add044aa1bbb99de4fbcef9","SE","Äppeljuice","Garant",1000,"ml","7311043007219","","","primat","101543966_ST",""],
    ["6add044aa1bbb99de4fbcef8","SE","Äppeljuice","Garant",1750,"ml","7340083456701","","","primat","101263332_ST",""]
  ]},
  {"key":"potatoGratin","title":"Potetgrateng","note":"Samme merke, ulike pakninger. Ingredienser kan variere.","unit":"kg", "rows": [
    ["6addf2a3d060b75c12a50724","SE","Potetgrateng","Längta",2,"kg","","","Längta, 2 kg","store_offers","nordby-supermarket:potetgrateng:längta, 2 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6addf2a56417dd3d0c799482","SE","Potetgrateng","Längta",800,"g","","","Längta, 800 g","store_offers","maximat-nordby:potetgrateng:längta, 800 g","https://www.maximatnordby.se/ukens-tilbud"],
    ["6addf2a70bac1ab660d132c1","SE","Potetgrateng","Längta",800,"g","","","Längta, 800 g","store_offers","maximat-svinesund:potetgrateng:längta, 800 g","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6ae819d3cb35504ae6bd1964","SE","Potetgrateng","Längta",800,"g","","","Längta, 800 g","store_offers","nordby-supermarket:potetgrateng:längta, 800 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6af15458e97fffe652df51fd","SE","Potetgrateng","Längta",2,"kg","","","Längta, 2 kg (maks 2 stk)","store_offers","maximat-svinesund:potetgrateng:längta, 2 kg (maks 2 stk)","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6b03c95443a0f2fbf0762c33","SE","Potetgrateng","Längta",2,"kg","","","Längta, 2 kg","store_offers","maximat-nordby:potetgrateng:längta, 2 kg","https://www.maximatnordby.se/ukens-tilbud"],
    ["6b163df0f3832bbe70fd341f","SE","Potetgrateng","Längta",2,"kg","","","Längta, 2 kg (maks 2 stk)","store_offers","maximat-nordby:potetgrateng:längta, 2 kg (maks 2 stk)","https://www.maximatnordby.se/ukens-tilbud"]
  ]},
  {"key":"flour","title":"Hvetemel – Möllarens","note":"Möllarens hvetemel 5 kg, ulike butikkposter.","unit":"kg", "rows": [
    ["6af15455262933aa958af54c","SE","Hvetemel","Möllarens",5,"kg","","","Möllarens, 5 kg","store_offers","nordby-supermarket:hvetemel:möllarens, 5 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6af154576e8a94c2739bbe1f","SE","Hvetemel","Möllarens",5,"kg","","","Möllarens, 5 kg","store_offers","maximat-nordby:hvetemel:möllarens, 5 kg","https://www.maximatnordby.se/ukens-tilbud"],
    ["6af15458e97fffe652df51fe","SE","Hvetemel","Möllarens",5,"kg","","","Möllarens, 5 kg","store_offers","maximat-svinesund:hvetemel:möllarens, 5 kg","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"sugar","title":"Sukker – Dansukker","note":"Dansukker 2 kg, ulike butikkposter.","unit":"kg", "rows": [
    ["6af15455262933aa958af54d","SE","Sukker","Dansukker",2,"kg","","","Dansukker, 2 kg","store_offers","nordby-supermarket:sukker:dansukker, 2 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6af154576e8a94c2739bbe20","SE","Sukker","Dansukker",2,"kg","","","Dansukker, 2 kg","store_offers","maximat-nordby:sukker:dansukker, 2 kg","https://www.maximatnordby.se/ukens-tilbud"],
    ["6af15458e97fffe652df51ff","SE","Sukker","Dansukker",2,"kg","","","Dansukker, 2 kg","store_offers","maximat-svinesund:sukker:dansukker, 2 kg","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"melange","title":"Melange margarin","note":"Melange 500 g. Butikkposter uten strekkode er ikke bekreftet som identisk pakning.","unit":"kg", "rows": [
    ["6af15455262933aa958af54f","SE","Melange","",500,"g","","","500 g","store_offers","nordby-supermarket:melange:500 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6af154576e8a94c2739bbe22","SE","Melange","",500,"g","","","500 g","store_offers","maximat-nordby:melange:500 g","https://www.maximatnordby.se/ukens-tilbud"],
    ["6af15458e97fffe652df5201","SE","Melange","",500,"g","","","500 g","store_offers","maximat-svinesund:melange:500 g","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6b129f4ebea9e04792c1a946","NO","Melange margarin","Melange",500,"g","7036110009698",1,"Fast margarin, 500 g","oda","1741","https://oda.com/no/products/1741-melange-melange-margarin/"]
  ]},
  {"key":"condensedMilk","title":"Kondensert melk – Tørsleffs","note":"Samme navngitte variant og pakningsvekt; GTIN ikke oppgitt.","unit":"kg", "rows": [
    ["6af15455262933aa958af550","SE","Kondensert melk","Tørsleffs",397,"g","","","Tørsleffs, 397 g","store_offers","nordby-supermarket:kondensert melk:tørsleffs, 397 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6af154576e8a94c2739bbe23","SE","Kondensert melk","Tørsleffs",397,"g","","","Tørsleffs, 397 g","store_offers","maximat-nordby:kondensert melk:tørsleffs, 397 g","https://www.maximatnordby.se/ukens-tilbud"],
    ["6af15458e97fffe652df5202","SE","Kondensert melk","Tørsleffs",397,"g","","","Tørsleffs, 397 g","store_offers","maximat-svinesund:kondensert melk:tørsleffs, 397 g","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"grillChips","title":"Grillchips","note":"Vanlige grillchips. Ulike merker, krydder og pakninger.","unit":"kg", "rows": [
    ["6add04310d48451d913300cb","SE","Grillchips","ESTRELLA",40,"g","7310531022901","","","primat","100601323_ST",""],
    ["6add04310d48451d913300cf","SE","Grillchips","ESTRELLA",160,"g","7310532305959","","","primat","101884361_ST",""],
    ["6add04310d48451d913300d0","SE","Grillchips","ESTRELLA",275,"g","7310532106495","","","primat","101250970_ST",""],
    ["6add04310d48451d913300d1","SE","Grillchips","OLW",275,"g","7340005403592","","","primat","101235685_ST",""],
    ["6add04310d48451d913300d2","SE","Grillchips","GARANT",250,"g","7311043008216","","","primat","101547474_ST",""]
  ]},
  {"key":"mixedMince","title":"Blandet kjøttdeig","note":"Blandfärs av ulike merker. Fettprosent og kjøttblanding kan variere; ikke ren storfekjøttdeig.","unit":"kg", "rows": [
    ["6add04183bc06e0c9aca4eff","SE","Blandfärs","Scan",500,"g","7300206866008","","","primat","7300206866008",""],
    ["6add04183bc06e0c9aca4f00","SE","Blandfärs","Scan",800,"g","7300206871002","","","primat","7300206871002",""],
    ["6add04183bc06e0c9aca4f07","SE","Blandfärs 18%","Scan",1000,"g","7300206089001","","","primat","101776552_ST",""],
    ["6ae96ab9a2a212db20f07457","SE","Blandfärs","John's",500,"g","7392055078824","","","primat","7392055078824",""],
    ["6af002e4938fc5b93f2134d9","SE","Blandfärs 20% Sverige","Garant",1000,"g","2355021900005","","","primat","101203648_KG",""],
    ["6af002e4938fc5b93f2134da","SE","Blandfärs 20% Sverige","Garant",800,"g","7311043001583","","","primat","101476172_ST",""],
    ["6af002e4938fc5b93f2134db","SE","Blandfärs 20% Sverige","Garant",500,"g","7340045504228","","","primat","101106143_ST",""],
    ["6af3f7811ee38df462fa2be6","SE","Blandfärs 20% Irland/danmark","",1000,"g","2355022800007","","","primat","101203649_KG",""],
    ["6b0e54b54dca8735e2a70d35","SE","Blandfärs","GARANT",500,"g","","","","primat","101106152_ST",""]
  ]},
  {"key":"carrots","title":"Gulrøtter","note":"Svenske gulrøtter i 1 kg-pakning, ulike butikkposter.","unit":"kg", "rows": [
    ["6addf2a3d060b75c12a5072c","SE","Gulrøtter","Sverige",1,"kg","","","Sverige, 1 kg","store_offers","nordby-supermarket:gulrøtter:sverige, 1 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6addf2a56417dd3d0c79948c","SE","Gulrøtter","Sverige",1,"kg","","","Sverige, 1 kg","store_offers","maximat-nordby:gulrøtter:sverige, 1 kg","https://www.maximatnordby.se/ukens-tilbud"],
    ["6addf2a70bac1ab660d132cb","SE","Gulrøtter","Sverige",1,"kg","","","Sverige, 1 kg","store_offers","maximat-svinesund:gulrøtter:sverige, 1 kg","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"partyWings","title":"Partyvinger – Kronfågel","note":"Fryste partyvinger 1,5 kg, ulike butikkposter.","unit":"kg", "rows": [
    ["6addf2a3d060b75c12a50726","SE","Partyvinger","Kronfågel",1.5,"kg","","","Kronfågel, fryst, 1,5 kg","store_offers","nordby-supermarket:partyvinger:kronfågel, fryst, 1,5 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6ae819d936e32d785efb1fb3","SE","Partyvinger","Kronfågel",1.5,"kg","","","Kronfågel, fryst, 1,5 kg","store_offers","maximat-svinesund:partyvinger:kronfågel, fryst, 1,5 kg","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6b03c9531e0c3518a474a8c9","SE","Partyvinger","Kronfågel",1.5,"kg","","","Kronfågel, fryst, 1,5 kg (maks 2 stk)","store_offers","nordby-supermarket:partyvinger:kronfågel, fryst, 1,5 kg (maks 2 stk)","https://www.nordbysupermarket.se/ukens-tilbud"]
  ]},
  {"key":"nuggets","title":"Kyllingnuggets","note":"Panering, kyllingandel og pakninger kan variere.","unit":"kg", "rows": [
    ["6addf2a3d060b75c12a50727","SE","Kyllingnuggets","Kronfågel",2.5,"kg","","","Kronfågel, fryst, 2,5 kg","store_offers","nordby-supermarket:kyllingnuggets:kronfågel, fryst, 2,5 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6ae819d48d75b325268034cf","SE","Kyllingnuggets","Kronfågel",2.5,"kg","","","Kronfågel, fryst, 2,5 kg (maks 2 stk)","store_offers","maximat-nordby:kyllingnuggets:kronfågel, fryst, 2,5 kg (maks 2 stk)","https://www.maximatnordby.se/ukens-tilbud"],
    ["6b1336e905a0ed33d38aa5bf","NO","Kyllingnuggets XXL","REMA 1000",900,"g","",1,"","oda","","https://oda.com/no/products/69512-rema-1000-kyllingnuggets-xxl/"]
  ]},
  {"key":"drumsticks","title":"Kyllingklubber – Guldfågeln","note":"Fryste kyllingklubber 2 kg, ulike butikkposter.","unit":"kg", "rows": [
    ["6ae819d3cb35504ae6bd196a","SE","Kyllingklubber","Guldfågeln",2,"kg","","","Guldfågeln, fryst, 2 kg","store_offers","nordby-supermarket:kyllingklubber:guldfågeln, fryst, 2 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6b03c95443a0f2fbf0762c37","SE","Kyllingklubber","Guldfågeln",2,"kg","","","Guldfågeln, fryst, 2 kg","store_offers","maximat-nordby:kyllingklubber:guldfågeln, fryst, 2 kg","https://www.maximatnordby.se/ukens-tilbud"],
    ["6b163df272ae8f61a58947e5","SE","Kyllingklubber","Guldfågeln",2,"kg","","","Guldfågeln, fryst, 2 kg (maks 2 stk)","store_offers","maximat-svinesund:kyllingklubber:guldfågeln, fryst, 2 kg (maks 2 stk)","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"chickenLegs","title":"Kyllingben – Kronfågel","note":"Fryste kyllingben 2 kg, ulike butikkposter.","unit":"kg", "rows": [
    ["6addf2a56417dd3d0c799485","SE","Kyllingben","Kronfågel",2,"kg","","","Kronfågel, fryst, 2 kg","store_offers","maximat-nordby:kyllingben:kronfågel, fryst, 2 kg","https://www.maximatnordby.se/ukens-tilbud"],
    ["6b03c95694320956e95e9fd9","SE","Kyllingben","Kronfågel",2,"kg","","","Kronfågel, fryst, 2 kg","store_offers","maximat-svinesund:kyllingben:kronfågel, fryst, 2 kg","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"meatballs","title":"Kjøttboller – Tulip","note":"Fryste Tulip kjøttboller 2 kg, ulike butikkposter.","unit":"kg", "rows": [
    ["6adedebcee969ed94ad33069","SE","Kjøttboller","Tulip",2,"kg","","","Tulip, 2 kg, fryst","store_offers","maximat-svinesund:kjøttboller:tulip, 2 kg, fryst","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6b03c95694320956e95e9fde","SE","Kjøttboller","Tulip",2,"kg","","","Tulip, 2 kg, fryst (maks 2 stk)","store_offers","maximat-svinesund:kjøttboller:tulip, 2 kg, fryst (maks 2 stk)","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6b1f79031ed33d0912e8fea8","SE","Kjøttboller","Tulip",2,"kg","","","Tulip, 2 kg, fryst (maks 2 stk)","store_offers","maximat-nordby:kjøttboller:tulip, 2 kg, fryst (maks 2 stk)","https://www.maximatnordby.se/ukens-tilbud"]
  ]},
  {"key":"turkeyMeatballs","title":"Kalkunkjøttboller","note":"Fryste Ingelsta kalkunkjøttboller 400 g. Ikke andre kjøttboller.","unit":"kg", "rows": [
    ["6b03c9531e0c3518a474a8c6","SE","Kalkunkjøttboller","Ingelsta Kalkon",400,"g","","","Ingelsta Kalkon, fryst, 400 g","store_offers","nordby-supermarket:kalkunkjøttboller:ingelsta kalkon, fryst, 400 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6b0d03b5ffa5c9afdef1e6bf","SE","Kalkunkjøttboller","Ingelsta Kalkon",400,"g","","","Ingelsta Kalkon, fryst, 400 g","store_offers","maximat-nordby:kalkunkjøttboller:ingelsta kalkon, fryst, 400 g","https://www.maximatnordby.se/ukens-tilbud"]
  ]},
  {"key":"espressoRoast","title":"Starbucks Espresso Roast","note":"Mørkbrente Nespresso-kapsler, ulike pakninger. Ikke Blonde, koffeinfri eller Vertuo. Kontroller maskintype.","unit":"stk", "rows": [
    ["6ae122a065e1c2602a6b1f8f","NO","Starbucks","Starbucks",10,"stk","8445291366329",10,"Kjøp Starbucks. Espresso Roast 10x55g hos MENY - 63,90 kr | MENY","meny","8445291366329","https://meny.no/varer/drikke/kaffe/kaffekapsler/starbucks-8445291366329"],
    ["6aeabd0d9b7104496fa15aeb","SE","Espresso Roast Kaffekapslar","Starbucks",36,"st","8445291367647","","","primat","101841014_ST",""],
    ["6b1d08fc3106bdd0f8fa7a33","SE","Espresso Roast Kaffekapslar","Starbucks",10,"stk","",10,"Espresso Roast Kaffekapslar 10 st, STARBUCKS","mathem","67709","https://www.mathem.se/se/products/67709-starbucks-espresso-roast-kaffekapslar/"]
  ]},
  {"key":"brie","title":"Brie","note":"Vanlig brie. Ulike merker og pakninger.","unit":"kg", "rows": [
    ["6addf2a56417dd3d0c799486","SE","Brie","Mon Ami",200,"g","","","Mon Ami, 200 g","store_offers","maximat-nordby:brie:mon ami, 200 g","https://www.maximatnordby.se/ukens-tilbud"],
    ["6adedeb8fdd13aa8acf4243d","SE","Brie","Mon Ami",200,"g","","","Mon Ami, 200 g (maks 2 stk)","store_offers","nordby-supermarket:brie:mon ami, 200 g (maks 2 stk)","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6ae819d936e32d785efb1fb5","SE","Brie","Mon Ami",200,"g","","","Mon Ami, 200 g","store_offers","maximat-svinesund:brie:mon ami, 200 g","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6b0d03b77e79729d475b2f03","SE","Brie","Mon Ami",200,"g","","","Mon Ami, 200 g (maks 2 stk)","store_offers","maximat-svinesund:brie:mon ami, 200 g (maks 2 stk)","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"plainChickenStrips","title":"Kyllingfilet i strimler","note":"Naturelle/vanlige filetsstrimler. Fersk/fryst og kjøttinnhold kan variere; ikke krydret eller ferdigstekt kylling.","unit":"kg", "rows": [
    ["6b1301d50990aadd7e566442","NO","Kyllingfilet naturell strimlet","Ytterøy",450,"g","",1,"","oda","","https://oda.com/no/products/64316-ytteroy-kyllingfilet-naturell-strimlet-saktevoksen/"],
    ["6ae3416c92f7b4d0f7cffa55","NO","Kyllingfilet","Kyllinggården",600,"g","7035620069598",1,"Kjøp Kyllingfilet. Strimlet 600g Kyllinggården hos MENY - 119,00 kr | MENY","meny","7035620069598","https://meny.no/varer/kylling-og-fjaerkre/kylling/kyllingfilet/kyllingfilet-7035620069598"],
    ["6add04183bc06e0c9aca4f1b","SE","Kycklingfilé minutstrimlor","Kronfågel",550,"g","7300328592007","","","primat","7300328592007",""],
    ["6add04183bc06e0c9aca4f1a","SE","Kycklingfilé Strimlad","GARANT",300,"g","7340083452093","","","primat","101258401_ST",""]
  ]},
  {"key":"chicken","title":"Kyllingfilet","note":"Fryst eller fersk; kjøttinnhold kan variere.","unit":"kg", "rows": [
    ["6adedeb8fdd13aa8acf4243c","SE","Kyllingbrystfilet","Emsland",2,"kg","","","Emsland, fryst, 2 kg","store_offers","nordby-supermarket:kyllingbrystfilet:emsland, fryst, 2 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6ae96abf89ed8eeeeb1c0827","SE","Kyllingbrystfilet","Emsland",2,"kg","","","Emsland, fryst, 2 kg","store_offers","maximat-nordby:kyllingbrystfilet:emsland, fryst, 2 kg","https://www.maximatnordby.se/ukens-tilbud"],
    ["6add04183bc06e0c9aca4f24","SE","Kyckling Filé Fryst","Eldorado",900,"g","7340083410956","","","primat","101266950_ST",""],
    ["6add04183bc06e0c9aca4f1d","SE","Kycklingfilé 2-delad Frysta","Eldorado",800,"g","7340083488467","","","primat","101337918_ST",""]
  ]},
  // Additional exact catalogue snapshots reviewed from the app on 16 Dec 2026.
  {"key":"soyKikkoman","title":"Soyasaus – Kikkoman","note":"Naturlig brygget original soyasaus; ulike pakninger.","unit":"l", "rows": [
    ["6b1d426a2c37d940f43e25a9","NO","Soyasaus","Kikkoman",1,"l","",1,"Kikkoman Soyasaus, naturlig brygget, 1 l. Vann, soyabønner, hvete, salt. 16,9 g salt per 100 g. Produsert i Nederland.","oda","12964","https://oda.com/no/products/12964-kikkoman-soyasaus/"],
    ["6b1d426a34717b96b3ea4d72","NO","Soyasaus","Kikkoman",150,"ml","",1,"Kikkoman Soyasaus, naturlig brygget, 150 ml. Vann, soyabønner, hvete, salt. 16,9 g salt per 100 g. Produsert i Nederland.","oda","548","https://oda.com/no/products/548-kikkoman-soyasaus/"],
    ["6b1d426a7856512b7757d9cd","SE","Soyasaus","Kikkoman",150,"ml","",1,"Kikkoman Soja, naturligt bryggd, 150 ml. Vatten, sojabönor, vete, salt. 16,9 g salt per 100 g. Tillverkad i Nederländerna.","mathem","8765","https://www.mathem.se/se/products/8765-kikkoman-soja/"],
    ["6b1d426ac4e22342fb1ad277","SE","Soyasaus","Kikkoman",1,"l","",1,"Kikkoman Japansk Soja, naturligt bryggd, 1 l. Vatten, sojabönor, vete, salt. 16,9 g salt per 100 g. Tillverkad i Nederländerna.","mathem","3916","https://www.mathem.se/se/products/3916-kikkoman-japansk-soja/"]
  ]},
  {"key":"serrano","title":"Serranoskinke","note":"Serranoskinke fra Porxas og Espuña; ulike merker og pakninger.","unit":"kg", "rows": [
    ["6addf2a70bac1ab660d132ca","SE","Serranoskinke","Porxas",400,"g","","","Porxas, 400 g","store_offers","maximat-svinesund:serranoskinke:porxas, 400 g","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6adedeb8fdd13aa8acf4243f","SE","Serranoskinke","Porxas",400,"g","","","Porxas, 400 g","store_offers","nordby-supermarket:serranoskinke:porxas, 400 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6af15455262933aa958af549","SE","Serranoskinke","Porxas",400,"g","","","Porxas, 400 g (maks 2 stk)","store_offers","nordby-supermarket:serranoskinke:porxas, 400 g (maks 2 stk)","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6adedeba2012d3943144a03b","SE","Serranoskinke","Espuña",250,"g","","","Espuña, 250 g","store_offers","maximat-nordby:serranoskinke:espuña, 250 g","https://www.maximatnordby.se/ukens-tilbud"],
    ["6af154576e8a94c2739bbe1c","SE","Serranoskinke","Espuña",250,"g","","","Espuña, 250 g (maks 2 stk)","store_offers","maximat-nordby:serranoskinke:espuña, 250 g (maks 2 stk)","https://www.maximatnordby.se/ukens-tilbud"]
  ]},
  {"key":"goudaLangta","title":"Gouda – Längta","note":"Samme navngitte ost og pakningsvekt.","unit":"kg", "rows": [
    ["6addf2a3d060b75c12a50722","SE","Gouda","Längta",900,"g","","","Längta, 900 g","store_offers","nordby-supermarket:gouda:längta, 900 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6b0d03b5ffa5c9afdef1e6c1","SE","Gouda","Längta",900,"g","","","Längta, 900 g","store_offers","maximat-nordby:gouda:längta, 900 g","https://www.maximatnordby.se/ukens-tilbud"]
  ]},
  {"key":"turkishYoghurt","title":"Tyrkisk yoghurt – Salakis","note":"Naturell 10 % fett, 1 kg. Tilbudsbegrensninger beholdes.","unit":"kg", "rows": [
    ["6addf2a3d060b75c12a5072b","SE","Tyrkisk yoghurt","Salakis",1,"kg","","","Salakis, Naturell 10%, 1 kg (maks 2 stk)","store_offers","nordby-supermarket:tyrkisk yoghurt:salakis, naturell 10%, 1 kg (maks 2 stk)","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6ae819d936e32d785efb1fba","SE","Tyrkisk Yoghurt","Salakis",1,"kg","","","Salakis, Naturell 10%, 1 kg (maks 2 stk)","store_offers","maximat-svinesund:tyrkisk yoghurt:salakis, naturell 10%, 1 kg (maks 2 stk)","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"saltPork","title":"Stekeflesk – Tulip","note":"Lettsaltet stekeflesk, 1 kg; skjæring kan variere.","unit":"kg", "rows": [
    ["6addf2a3d060b75c12a5072d","SE","Stekeflesk","Tulip",1,"kg","","","Tulip, lettsaltet, skivet, 1 kg","store_offers","nordby-supermarket:stekeflesk:tulip, lettsaltet, skivet, 1 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6adedebcee969ed94ad33068","SE","Stekeflesk","Tulip",1,"kg","","","Tulip, lettsaltet, 1 kg","store_offers","maximat-svinesund:stekeflesk:tulip, lettsaltet, 1 kg","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"jarlsbergSliced","title":"Jarlsberg – skivet","note":"Skivet 600 g. Holdes adskilt fra Jarlsberg i hel bit.","unit":"kg", "rows": [
    ["6addf2a70bac1ab660d132c8","SE","Jarlsberg","Skivet",600,"g","","","Skivet, 600 g","store_offers","maximat-svinesund:jarlsberg:skivet, 600 g","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6ae819d48d75b325268034d4","SE","Jarlsberg","Skivet",600,"g","","","Skivet, 600 g","store_offers","maximat-nordby:jarlsberg:skivet, 600 g","https://www.maximatnordby.se/ukens-tilbud"]
  ]},
  {"key":"tulipBurgers","title":"Hamburgere – Tulip","note":"Fryste hamburgere, 20 × 90 g. Kjøttinnhold ikke oppgitt.","unit":"kg", "rows": [
    ["6adedebcee969ed94ad33062","SE","Hamburgere","Tulip",1800,"g","","","Tulip, fryst, 20x90 g","store_offers","maximat-svinesund:hamburgere:tulip, fryst, 20x90 g","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6b03c95443a0f2fbf0762c35","SE","Hamburgere","Tulip",1800,"g","","","Tulip, 20 x 90 g, fryst","store_offers","maximat-nordby:hamburgere:tulip, 20 x 90 g, fryst","https://www.maximatnordby.se/ukens-tilbud"]
  ]},
  {"key":"chickenStrips","title":"Strimlet kylling – Easy Menu","note":"Fryst, 2 kg. Kjøttinnhold ikke oppgitt.","unit":"kg", "rows": [
    ["6ae819d3cb35504ae6bd196b","SE","Strimlet kylling","Easy Menu",2,"kg","","","Easy Menu, fryst, 2 kg","store_offers","nordby-supermarket:strimlet kylling:easy menu, fryst, 2 kg","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6b0d03b77e79729d475b2f04","SE","Strimlet kylling","Easy Menu",2,"kg","","","Easy Menu, fryst, 2 kg","store_offers","maximat-svinesund:strimlet kylling:easy menu, fryst, 2 kg","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"angusBurgers","title":"Angusburgere – Lindströms","note":"Fryste burgere, 10 × 113 g. Separat fra andre burgere.","unit":"kg", "rows": [
    ["6ae819d936e32d785efb1fb0","SE","Angusburgere","Lindströms",1130,"g","","","Lindströms, 10 x 113 g, fryst","store_offers","maximat-svinesund:angusburgere:lindströms, 10 x 113 g, fryst","https://www.maximatsvinesund.se/ukens-tilbud"],
    ["6b03c95443a0f2fbf0762c31","SE","Angusburgere","Lindströms",1130,"g","","","Lindströms, 10 x 113 g, fryst (maks 2 stk)","store_offers","maximat-nordby:angusburgere:lindströms, 10 x 113 g, fryst (maks 2 stk)","https://www.maximatnordby.se/ukens-tilbud"]
  ]},
  {"key":"kolibrie","title":"Kolibrie – Wernersson","note":"Kolibrie, 500 g; holdes adskilt fra vanlig brie.","unit":"kg", "rows": [
    ["6af15455262933aa958af543","SE","Kolibrie","Wernersson",500,"g","","","Wernersson, 500 g","store_offers","nordby-supermarket:kolibrie:wernersson, 500 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6af154576e8a94c2739bbe19","SE","Kolibrie","Wernersson",500,"g","","","Wernersson, 500 g","store_offers","maximat-nordby:kolibrie:wernersson, 500 g","https://www.maximatnordby.se/ukens-tilbud"],
    ["6b03c95694320956e95e9fdc","SE","Kolibrie","Wernersson Ost",500,"g","","","Wernersson Ost, 500 g","store_offers","maximat-svinesund:kolibrie:wernersson ost, 500 g","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"twist","title":"Twist – Marabou","note":"Twist 490 g, ulike butikkposter.","unit":"kg", "rows": [
    ["6b163deedafcbdf2cbc2162c","SE","Twist","Marabou",490,"g","","","Marabou, 490 g","store_offers","nordby-supermarket:twist:marabou, 490 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6b163df272ae8f61a58947e9","SE","Twist","Marabou",490,"g","","","Marabou, 490 g","store_offers","maximat-svinesund:twist:marabou, 490 g","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]},
  {"key":"organicOats","title":"Økologiske havregryn – Änglamark","note":"Økologiske havregryn, ulike pakninger. Ikke vanlige eller glutenfrie havregryn.","unit":"kg", "rows": [
    ["6add044aa1bbb99de4fbcec0","SE","Havregryn Eko","Änglamark",1500,"g","7300156480620","","","primat","7300156480620",""],
    ["6add044aa1bbb99de4fbcec1","SE","Havregryn Eko","Änglamark",750,"g","7300156481870","","","primat","7300156481870",""]
  ]},
  {"key":"ghee","title":"Ghee – Khanum","note":"Samme navngitte smørolje, ulike pakninger.","unit":"kg", "rows": [
    ["6adcd49ad03ba28fbf3783e9","SE","Smörolja Pure Ghee","Khanum",500,"g","5019124058052","","","primat","2314668",""],
    ["6adcd49ad03ba28fbf3783ea","SE","Smörolja Pure Ghee","Khanum",1000,"g","5019124057055","","","primat","2202851",""]
  ]},
  {"key":"ostkaka","title":"Ostkaka – Frödinge","note":"Svensk ostekakedessert, ulike pakninger.","unit":"kg", "rows": [
    ["6add04183bc06e0c9aca4f25","SE","Ostkaka","Frödinge",600,"g","7310890100685","","","primat","100177265_ST",""],
    ["6add04183bc06e0c9aca4f26","SE","Ostkaka","Frödinge",300,"g","7310890100333","","","primat","100689266_ST",""]
  ]},
  // Additional product snapshots from the 15 Dec catalogue export. Only presentation is grouped.
  {"key":"lightMilk","title":"Lättmjölk – Coop","note":"Lättmjölk fra Coop i ulike pakninger. Andre melketyper og laktosefrie produkter holdes utenfor.","unit":"l","rows": [
    ["6adcd456424bde2709f0f6c1","SE","Lättmjölk","Coop",1000,"ml","7300156596833","","","primat","7300156596833",""],
    ["6adcd4563092d106ddfea543","SE","Lättmjölk","Coop",1000,"ml","7300156578105","","","primat","7300156578105",""],
    ["6adcd4558c792b15c87034fc","SE","Lättmjölk","Coop",1000,"ml","7300156486301","","","primat","7300156486301",""]
  ]},
  {"key":"middleMilk","title":"Mellanmjölk – Coop","note":"Mellanmjölk fra Coop i ulike pakninger. Andre melketyper og laktosefrie produkter holdes utenfor.","unit":"l","rows": [
    ["6adcd44fe9d8c5a2c78bb36f","SE","Mellanmjölk","Coop",1000,"ml","7300156486318","","","primat","7300156486318",""],
    ["6adcd44eb034baca89d9f5c7","SE","Mellanmjölk","Coop",1000,"ml","7300156578129","","","primat","7300156578129",""],
    ["6adcd44daafd1f71e9b99623","SE","Mellanmjölk","COOP",1500,"ml","7300156578167","","","primat","7300156578167",""]
  ]},
  {"key":"standardMilk","title":"Standardmjölk – Coop","note":"Standardmjölk fra Coop i ulike pakninger. Andre melketyper og laktosefrie produkter holdes utenfor.","unit":"l","rows": [
    ["6adcd4515ffcbd4fadd3e230","SE","Standardmjölk","COOP",1500,"ml","7300156578211","","","primat","7300156578211",""],
    ["6adcd450600b58acff05e74c","SE","Standardmjölk","Coop",1000,"ml","7300156486325","","","primat","7300156486325",""],
    ["6adcd44f523a8aa6488dd7c0","SE","Standardmjölk","Coop",1000,"ml","7300156578143","","","primat","7300156578143",""]
  ]},
  {"key":"coffeeFilter102","title":"Kaffefilter 102","note":"Filterstørrelse 102. Ulike merker, materialer og pakningsstørrelser; 1x4 holdes adskilt.","unit":"stk","rows": [
    ["6adcd49ad03ba28fbf3783da","SE","Kaffefilter 102","MELITTA",80,"st","4006508114863","","","primat","100220075_ST",""],
    ["6adcd45fb35b8ecfac06e0e5","SE","Kaffefilter 102","ELDORADO",200,"st","7311043006854","","","primat","101549929_ST",""],
    ["6adcd45ed7f30da5d9e517d3","SE","Kaffefilter 102","MELITTA",80,"st","4006508122400","","","primat","101381954_ST",""]
  ]},
  {"key":"coffeeFilter1x4","title":"Kaffefilter 1x4","note":"Filterstørrelse 1x4. Ulike merker, materialer og pakningsstørrelser; 102 holdes adskilt.","unit":"stk","rows": [
    ["6adcd49ad03ba28fbf3783d9","SE","Kaffefilter 1X4","ELDORADO",200,"st","7311043006861","","","primat","101549925_ST",""],
    ["6adcd49ad03ba28fbf3783d8","SE","Kaffefilter 1X4","MELITTA",80,"st","4006508208821","","","primat","101218009_ST",""],
    ["6adcd49ad03ba28fbf3783d5","SE","Kaffefilter 1X4","MELITTA",80,"st","4006508122394","","","primat","100220093_ST",""],
    ["6adcd45fa929146f5c8c4926","SE","Kaffefilter 1X4","MELITTA",80,"st","4006508200450","","","primat","100220413_ST",""]
  ]},
  {"key":"tineLatteProtein","title":"Iskaffe Latte – TINE Protein uten","note":"Samme navngitte proteinvariant uten i ulike pakninger. Vanlig Latte og andre smaker holdes adskilt.","unit":"l","rows": [
    ["6ade5f5d0dd372777cb21ee5","NO","Iskaffe Latte","Tine",1,"l","7038010073182",1,"Kjøp Iskaffe Latte. Protein uten 1l Tine hos MENY - 55,90 kr | MENY","meny","7038010073182","https://meny.no/varer/drikke/iskaffe/iskaffe-latte-7038010073182"],
    ["6addd63f08825ef58d5e5eda","NO","Iskaffe Latte","Tine",330,"ml","7038010072291",1,"Kjøp Iskaffe Latte. Protein uten 330ml Tine hos MENY - 22,90 kr | MENY","meny","7038010072291","https://meny.no/varer/drikke/iskaffe/iskaffe-latte-7038010072291"]
  ]},
  {"key":"tineCappuccino","title":"Iskaffe Cappuccino – TINE","note":"Vanlig Cappuccino fra TINE, ulike pakninger. Varianten «uten» og andre smaker holdes adskilt.","unit":"l","rows": [
    ["6ade5f5d0dd372777cb21edc","NO","Iskaffe Cappuccino","Tine",1,"l","7038010042454",1,"Kjøp Iskaffe Cappuccino. 1l Tine hos MENY - 48,90 kr | MENY","meny","7038010042454","https://meny.no/varer/drikke/iskaffe/iskaffe-cappuccino-7038010042454"],
    ["6addd4150af6d1b60f868ffd","NO","Iskaffe Cappuccino","Tine",330,"ml","7038010003813",1,"Kjøp Iskaffe Cappuccino. 330ml Tine hos MENY - 22,90 kr | MENY","meny","7038010003813","https://meny.no/varer/drikke/iskaffe/iskaffe-cappuccino-7038010003813"]
  ]},
  {"key":"tineMochaUten","title":"Iskaffe Mocha – TINE uten","note":"Samme navngitte Mocha uten, ulike pakninger. Andre smaker og varianter holdes adskilt.","unit":"l","rows": [
    ["6ade5f5d0dd372777cb21ede","NO","Iskaffe Mocha","Tine",1,"l","7038010066115",1,"Kjøp Iskaffe Mocha. uten 1l Tine hos MENY - 48,90 kr | MENY","meny","7038010066115","https://meny.no/varer/drikke/iskaffe/iskaffe-mocha-7038010066115"],
    ["6addd4150af6d1b60f869005","NO","Iskaffe Mocha","Tine",330,"ml","7038010062988",1,"Kjøp Iskaffe Mocha. uten 330ml Tine hos MENY - 22,90 kr | MENY","meny","7038010062988","https://meny.no/varer/drikke/iskaffe/iskaffe-mocha-7038010062988"]
  ]},
  {"key":"freiaMilkChocolate","title":"Freia melkesjokolade","note":"Samme navngitte melkesjokolade, ulike pakninger. Andre smaker holdes utenfor.","unit":"kg","rows": [
    ["6b1336e6e642f7d4b4ca38fb","NO","Melkesjokolade","Freia",100,"g","",1,"","oda","","https://oda.com/no/products/66162-freia-melkesjokolade/"],
    ["6b1336e5649359ef88f5b3d3","NO","Melkesjokolade","Freia",200,"g","",1,"","oda","","https://oda.com/no/products/269-freia-melkesjokolade/"]
  ]},
  {"key":"tulipBaconPack","title":"Bacon – Tulip 5 × 125 g","note":"Tulip bacon 5 × 125 g, ulike butikkposter. Kontrollér varen og eventuelle tilbudsvilkår.","unit":"kg","rows": [
    ["6ae819d3cb35504ae6bd1968","SE","Bacon","Tulip",625,"g","","","Tulip, 5 x 125 g","store_offers","nordby-supermarket:bacon:tulip, 5 x 125 g","https://www.nordbysupermarket.se/ukens-tilbud"],
    ["6adedebcee969ed94ad33063","SE","Bacon","Tulip",625,"g","","","Tulip, 5x125 g","store_offers","maximat-svinesund:bacon:tulip, 5x125 g","https://www.maximatsvinesund.se/ukens-tilbud"]
  ]}
];
const norm=value=>String(value??"").trim().toLowerCase();
const variant=value=>norm(value).replace(/ - [\d,.]+ kr \| meny$/, " - pris | meny");
export const EXTRA_CATALOG_GROUPS = specs.map(({rows,...spec})=>spec);
export function extraCatalogIdentity(key,p){
  const r=specs.find(spec=>spec.key===key)?.rows.find(row=>row[0]===p?.id);
  if(!r||p.is_demo||p.is_sample||p.package_uncertain||p.is_variant_group||p.sold_by_weight||
     p.country!==r[1]||norm(p.name)!==norm(r[2])||norm(p.brand)!==norm(r[3])||
     Number(p.quantity)!==r[4]||norm(p.unit)!==r[5]||norm(p.barcode)!==norm(r[6])||
     norm(p.pack_count)!==norm(r[7])||variant(p.variant_description)!==variant(r[8])||
     norm(p.source)!==norm(r[9])||norm(p.source_product_id)!==norm(r[10])||norm(p.source_url)!==norm(r[11])) return null;
  return {rankable:!/(?:maks|max)\s*\d+/i.test(String(p.variant_description||"")),detail:key==="chicken"?"Fryst · kjøttinnhold ikke oppgitt":key==="mixedMince"?(p.name.match(/\d+\s*%/)?.[0]??"Fettprosent ikke oppgitt"):null};
}
