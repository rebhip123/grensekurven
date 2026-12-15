import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const card=readFileSync(new URL("../src/components/GroceryGroupCard.jsx",import.meta.url),"utf8");
const pilot=readFileSync(new URL("../src/components/MinceGroupPilot.jsx",import.meta.url),"utf8");
test("shared group card has exactly one neutral thumbnail and both unit prices",()=>{
 assert.equal((card.match(/<ProductThumb\b/g)||[]).length,1);
 assert.match(card,/money\(no\.kg,"NOK"\)/);
 assert.match(card,/money\(se\.kg,"SEK"\)/);
 assert.match(card,/Illustrasjonsbilde · tilsvarende varer/);
 assert.match(card,/Laveste registrerte pris, ikke hele markedet/);
});
test("group details retain source labels, date, conditions and both alternative lists",()=>{
 assert.match(card,/priceSourceLine\(se\.obs,"SE"\)/);
 assert.match(card,/fmtDate\(se\.obs\.confirmed_at\)/);
 assert.match(card,/row\.obs\.valid_until/);
 assert.match(card,/alternatives\.SE\.map/);
 assert.match(card,/alternatives\.NO\.map/);
 assert.match(card,/percent!=null/);
 assert.match(card,/percent>0\?"text-\[#165D39\]":"text-slate-700"/);
});
test("existing pilot retains reviewed IDs and delegates only the presentation",()=>{
 assert.match(pilot,/loadAll\(base44\.entities\.Products,\{id:\{\$in:MINCE_IDS\}/);
 assert.match(pilot,/minceGroup\(data\.products,data\.observations,data\.rate\)/);
 assert.match(pilot,/<GroceryGroupCard/);
 assert.match(pilot,/Fett ikke oppgitt/);
 assert.match(pilot,/Ikke identiske varer/);
 assert.doesNotMatch(pilot,/\.entities\.\w+\.(?:create|update|delete|bulkCreate)\(/);
});

test("compact card uses one details panel, visible offer dates and guarded list action",()=>{
 assert.match(card,/size=\{56\}/);
 assert.equal((card.match(/<details\b/g)||[]).length,1);
 assert.match(card,/Se flere priser/);
 assert.match(card,/se\.obs\.valid_until/);
 assert.match(card,/description\(no\)/);
 assert.match(card,/description\(se\)/);
 assert.match(card,/const quick=unit==="kg"\?groupQuickAdd\(se\):null/);
 assert.match(card,/quick \? <AddToListButton key=\{quick\.productId\}/);
 assert.match(card,/Handlelisten lagrer varen, ikke valgt butikk eller tilbudspris/);
});
test("home links to the optional groups without replacing ordinary comparisons",()=>{
 const home=readFileSync(new URL("../src/pages/Home.jsx",import.meta.url),"utf8");
 const page=readFileSync(new URL("../src/pages/Comparisons.jsx",import.meta.url),"utf8");
 assert.match(home,/to="\/sammenligninger\?visning=grupper"/);
 assert.match(home,/<HomeComparisons/);
 assert.match(page,/params\.get\("visning"\) === "grupper"/);
 assert.match(page,/choose\("visning", null\)/);
 assert.match(page,/Filtre gjelder enkeltvarer, ikke varegruppene/);
 assert.match(page,/<HomeComparisonCard/);
});

test("unified group view loads all reviewed IDs with one rate request and independent filters",()=>{
 const groups=readFileSync(new URL("../src/components/MeatGroupsPilot.jsx",import.meta.url),"utf8");
 const page=readFileSync(new URL("../src/pages/Comparisons.jsx",import.meta.url),"utf8");
 assert.match(groups,/new Set\(\[\.\.\.MINCE_IDS,\.\.\.MEAT_IDS,\.\.\.PANTRY_IDS,\.\.\.DRINK_IDS\]\)/);
 assert.equal((groups.match(/ExchangeRates\.filter\(/g)||[]).length,1);
 assert.match(groups,/minceGroup\(p,o,r,n\)/);
 assert.match(groups,/Fett ikke oppgitt/);
 assert.match(groups,/visibleGroceryGroups\(cards,\{query,category,sort,direction\}\)/);
 assert.match(groups,/shown\.map\(g=>\<GroceryGroupCard/);
 assert.match(groups,/Ingen varegrupper passer søket/);
 assert.match(page,/if \(groupView\) return;/);
 assert.doesNotMatch(page,/<MinceGroupPilot/);
 assert.doesNotMatch(groups,/\.entities\.\w+\.(?:create|update|delete|bulkCreate)\(/);
});

test("drink cards show liter prices and deposit basis, not kilo prices or unsafe quick-add",()=>{
 assert.match(card,/money\(se\.unitPrice,"SEK",unit\)/);
 assert.match(card,/se\.depositLabel/);
 assert.match(card,/no\.depositLabel/);
 assert.match(card,/før pant/);
 assert.match(card,/group\.missingReason/);
});

test("multi-buy campaign is displayed separately with quantity, total, pant and expiry",()=>{
 assert.match(card,/bundleOffers\.map/);
 assert.match(card,/offer\.packages/);
 assert.match(card,/offer\.total/);
 assert.match(card,/offer\.pant/);
 assert.match(card,/money\(offer\.unitPrice,"SEK","l"\)/);
 assert.match(card,/fmtDate\(offer\.obs\.valid_until\)/);
 assert.match(card,/Velg og bland/);
});

test("local filter uses recalculated results and preserves all-price mode",()=>{
 const groups=readFileSync(new URL("../src/components/MeatGroupsPilot.jsx",import.meta.url),"utf8");
 assert.match(groups,/borderGroupResult\(g\.result,now\)/);
 assert.match(groups,/filter\(g=>g\.result\.se\|\|g\.result\.coffeeCampaign\):all/);
 assert.match(groups,/Alle svenske priser/);
 assert.match(groups,/Nordby og Svinesund/);
 assert.match(groups,/Nettpriser og kjedereferanser er utelatt/);
 assert.match(groups,/setLocalOnly\(false\)/);
});

test("price-direction and kroner view distinguish estimates from checkout savings",()=>{
 const groups=readFileSync(new URL("../src/components/MeatGroupsPilot.jsx",import.meta.url),"utf8");
 assert.match(groups,/Norsk ref\. billigst/);
 assert.match(groups,/Spar mest \(kr\)/);
 assert.match(groups,/Veievarer uten fast pakning rangeres sist/);
 assert.match(groups,/setDirection\(""\)/);
 assert.match(card,/equivalentPackageSaving\(group\)/);
 assert.match(card,/ikke en garanti for faktisk kassabesparelse/);
 assert.match(card,/lik mengde/);
});

test("coffee campaign stays separate and does not change ordinary savings",()=>{
 const groups=readFileSync(new URL("../src/components/MeatGroupsPilot.jsx",import.meta.url),"utf8");
 assert.match(groups,/loadedIds=\[\.\.\.groupIds,COFFEE_CAMPAIGN_ID\]/);
 assert.match(groups,/coffeeCampaign:g\.key==="coffee"\?coffeeCampaign:null/);
 assert.match(card,/Maks \{campaign\.obs\.max_packages\} pakker per husholdning/);
 assert.match(card,/Ingen bestemt smak garanteres/);
 assert.match(card,/Ikke med i ordinær spareprosent eller sortering/);
 assert.doesNotMatch(card,/formatKr\((no|se)\.obs\.price\)\} (NOK|SEK)/);
});

test("group chunk is deferred and errors retain single-item mode",()=>{
 const page=readFileSync(new URL("../src/pages/Comparisons.jsx",import.meta.url),"utf8");
 assert.match(page,/const MeatGroupsPilot = lazy\(\(\) => import\("@\/components\/MeatGroupsPilot"\)\)/);
 assert.doesNotMatch(page,/import MeatGroupsPilot from/);
 assert.match(page,/<GroupViewBoundary onExit=\{\(\) => choose\("visning", null\)\}>/);
 assert.match(page,/<Suspense fallback=/);
 assert.match(page,/static getDerivedStateFromError\(\)/);
 assert.match(page,/Vis enkeltvarer/);
});
test("mobile group filters fit their columns and optional offers have distinct loading status",()=>{
 const groups=readFileSync(new URL("../src/components/MeatGroupsPilot.jsx",import.meta.url),"utf8");
 assert.match(groups,/grid min-w-0 grid-cols-2 gap-1\.5/);
 assert.equal((groups.match(/min-h-\[44px\] min-w-0 w-full rounded-lg/g)||[]).length,2);
 assert.match(groups,/Spar mest \(%\)/);
 assert.match(groups,/Spar mest \(kr\)/);
 assert.match(groups,/ordinære varegrupper/);
 assert.match(groups,/Henter separate tilbud/);
 assert.match(groups,/if\(cancelled\)return;/);
});

test("selected group prices show compact source and control date outside details",()=>{
 const before=card.split("<details")[0];
 assert.match(before,/compactPriceBasis\(no\.obs,"NO"\)/);
 assert.match(before,/compactPriceBasis\(se\.obs,"SE"\)/);
 assert.match(card,/Referanse- og nettpriser kan avvike fra butikkpriser/);
});
