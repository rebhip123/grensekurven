// Filtreringen i katalogen ligger i URL-en. Ett sted avgjør hva som skal
// nullstilles når et filter endres: butikkvalget hører til ett lands utvalg og
// må derfor nullstilles når landet byttes, ellers står en svensk butikk igjen
// som filter på den norske listen.
export function changeFilter(params, name, value) {
  const next = new URLSearchParams(params || "");
  if (value) next.set(name, value);
  else next.delete(name);
  if (name === "land") next.delete("butikk");
  next.delete("fra");
  return next;
}