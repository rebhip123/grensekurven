// Presentation-only group filter. Does not change membership, observations or winners.
const normalize=value=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ø/g,"o").replace(/æ/g,"ae").replace(/[^a-z0-9]+/g," ").trim();
export function visibleGroceryGroups(cards,{query="",category="",sort="saving"}={}) {
 const terms=normalize(query).split(" ").filter(Boolean);
 const shown=(cards||[]).filter(card=>{
  if(category&&card.category!==category)return false;
  const haystack=normalize([card.title,card.category,...(card.aliases||[])].join(" "));
  return terms.every(term=>haystack.includes(term));
 });
 const compareTitle=(a,b)=>a.title.localeCompare(b.title,"nb");
 return shown.sort((a,b)=>{
  if(sort==="name")return compareTitle(a,b);
  const ap=a.result?.percent,bp=b.result?.percent;
  const av=Number.isFinite(ap),bv=Number.isFinite(bp);
  if(av!==bv)return av?-1:1;
  if(av&&bv&&ap!==bp)return bp-ap;
  return compareTitle(a,b);
 });
}
