// Curated shortcuts, not sales rankings or claims of current availability.
export const BORDER_SHOPPING_LINKS=[
  {label:"Kjøttdeig",query:"kjøttdeig",icon:"meat"},
  {label:"Bacon",query:"bacon",icon:"meat"},
  {label:"Ost",query:"ost",icon:"dairy"},
  {label:"Pepsi Max",query:"Pepsi Max",icon:"drinks"},
  {label:"Kaffe",query:"kaffe",icon:"coffee"},
  {label:"Godteri",query:"godteri",icon:"sweets"},
  {label:"Bleier",query:"bleier",icon:"baby"},
  {label:"Pasta",query:"pasta",icon:"pantry"},
];
export function borderShoppingUrl(query){
  return "/sok?"+new URLSearchParams({land:"SE",q:query}).toString();
}
