// Official links checked 2026-12-14; ICA Kvantum checked 2026-12-15. No campaign content copied or fetched.
export const OFFER_AREAS = [
 {id:"nordby",name:"Nordby",stores:[
  {id:"nordby-supermarket",name:"Nordby Supermarket",kind:"Ukens mattilbud",url:"https://www.nordbysupermarket.se/ukens-tilbud"},
  {id:"maximat-nordby",name:"MaxiMat Nordby",kind:"Ukens mattilbud",url:"https://www.maximatnordby.se/ukens-tilbud"},
  {id:"nordby-center",name:"Nordby Shoppingcenter",kind:"Sentertilbud",url:"https://nordby.se/erbjudanden/"},
 ]},
 {id:"svinesund",name:"Svinesund",stores:[
  {id:"maximat-svinesund",name:"MaxiMat Svinesund",kind:"Ukens mattilbud",url:"https://www.maximatsvinesund.se/ukens-tilbud"},
  {id:"eurocash-svinesund",name:"Eurocash Svinesund",kind:"Butikkside med tilbud",url:"https://www.eurocash.se/no/butiker/svinesund/"},
 ]},
 {id:"stromstad",name:"Strömstad",stores:[
  {id:"ica-kvantum-stromstad",name:"ICA Kvantum Strömstad",kind:"Ukens mattilbud",url:"https://www.ica.se/erbjudanden/ica-kvantum-stromstad-1003740/"},
  {id:"eurocash-stromstad",name:"Eurocash Strömstad",kind:"Butikkside med tilbud",url:"https://www.eurocash.se/no/butiker/stromstad"},
 ]},
 {id:"charlottenberg",name:"Charlottenberg",stores:[
  {id:"maximat-charlottenberg",name:"MaxiMat Charlottenberg",kind:"Felles kampanjeblad",url:"https://www.granskop.se/"},
  {id:"eurocash-charlottenberg",name:"Eurocash Charlottenberg",kind:"Butikkside med tilbud",url:"https://www.eurocash.se/butiker/eda-charlottenberg/"},
 ]},
 {id:"tocksfors",name:"Töcksfors",stores:[
  {id:"maximat-tocksfors",name:"MaxiMat Töcksfors",kind:"Felles kampanjeblad",url:"https://www.granskop.se/"},
  {id:"eurocash-tocksfors",name:"Eurocash Handelspark",kind:"Butikkside med tilbud",url:"https://www.eurocash.se/no/butiker/tocksfors-handelspark/"},
  {id:"tocksfors-center",name:"Töcksfors Shoppingcenter",kind:"Sentertilbud",url:"https://tocksforsshopping.se/erbjudanden/"},
 ]},
];
export const OFFER_AREA_KEY = "grensekurven-offer-area";
export function resolveOfferArea(id) {
 return OFFER_AREAS.find(a=>a.id===id) || OFFER_AREAS[0];
}


// "Alle områder" er et eksplisitt valg, ikke en butikk eller en antatt lokasjon.
export const ALL_OFFER_AREAS = "all";
export function resolveOfferAreaSelection(id) {
 return id === ALL_OFFER_AREAS ? id : resolveOfferArea(id).id;
}

// Only assign offers whose verified store name explicitly identifies a place.
// Ambiguous or unrecognised names stay available under "Alle områder".
const normalizePlace = value => String(value || "").normalize("NFD")
 .replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function registeredOfferArea(obs) {
 const name = normalizePlace(obs?.store_name);
 const hits = OFFER_AREAS.filter(area =>
  new RegExp("(^|[^a-z0-9])" + normalizePlace(area.name) + "($|[^a-z0-9])").test(name));
 return hits.length === 1 ? hits[0].id : null;
}

export function offersForArea(observations = [], areaId) {
 return areaId === ALL_OFFER_AREAS ? observations :
  observations.filter(obs => registeredOfferArea(obs) === areaId);
}
