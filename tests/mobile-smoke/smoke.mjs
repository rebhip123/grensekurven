import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
const root="http://127.0.0.1:4173";
await mkdir("mobile-smoke-results",{recursive:true});
try{
 for(const width of [320,375,390]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true,serviceWorkers:"block"});
  // No application request is permitted outside the disposable local server.
  await context.route("**/*",route=>route.request().url().startsWith(root+"/")?route.continue():route.abort());
  const page=await context.newPage();
  const errors=[];page.on("pageerror",err=>errors.push(err.message));
  const within=async label=>{
   const bounds=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
   assert.ok(bounds.scroll<=bounds.client+1,label+": horizontal overflow "+JSON.stringify(bounds));
   await page.screenshot({path:"mobile-smoke-results/"+width+"-"+label+".png",fullPage:true});
  };
  try{
   await page.goto(root+"/");
   await page.getByRole("heading",{name:"Grensekurven",exact:true}).waitFor();
   await page.getByTestId("home-compact-card").first().waitFor();
   await within("home");
   assert.equal(await page.getByTestId("home-compact-card").count(),2);
   const extra=page.getByTestId("home-more-picks");
   const summary=extra.getByText("Flere gode kjøp",{exact:true});
   assert.equal(await extra.evaluate(el=>el.open),false);
   assert.equal(await extra.getByRole("heading",{name:"Kaffe og te",exact:true}).isVisible(),false);
   await summary.click();
   assert.equal(await extra.evaluate(el=>el.open),true);
   await extra.getByRole("heading",{name:"Kaffe og te",exact:true}).waitFor();
   assert.equal(await extra.getByRole("link",{name:"Se alle",exact:true}).count(),6);
   await within("home-expanded");
   await summary.click();
   assert.equal(await extra.evaluate(el=>el.open),false);
   await page.evaluate(()=>window.scrollTo(0,0));
   const shortcuts=page.getByTestId("home-category-shortcuts");
   const links=shortcuts.getByRole("link");
   assert.equal(await links.count(),4);
   const destinations=await links.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")));
   assert.deepEqual(destinations,["/sok?kategori=meat","/sok?kategori=drinks","/sok?kategori=dairy","/sok?kategori=coffee"]);
   assert.ok(await shortcuts.evaluate(el=>el.getBoundingClientRect().bottom < window.innerHeight));
   await shortcuts.getByText("Flere kategorier",{exact:true}).click();
   assert.equal(await links.count(),8);
   await shortcuts.getByText("Flere kategorier",{exact:true}).click();
   const offerLink=page.getByRole("link",{name:/Tilbud og kundeaviser/});
   assert.ok(await offerLink.evaluate(el=>el.getBoundingClientRect().bottom < window.innerHeight));
   await offerLink.click();
   await page.waitForURL("**/tilbud");
   await page.getByRole("heading",{name:"Tilbud og kundeaviser",exact:true}).waitFor();
   const areaButtons=page.getByRole("group",{name:"Handelsområde"});
   const storeLinks=page.getByTestId("store-offer-link");
   for(const [area,count] of [["Nordby",3],["Svinesund",2],["Strömstad",1],["Charlottenberg",2],["Töcksfors",3]]){
    await areaButtons.getByRole("button",{name:area,exact:true}).click();
    assert.equal(await storeLinks.count(),count);
    assert.ok(await storeLinks.evaluateAll(nodes=>nodes.every(n=>n.href.startsWith("https://")&&n.target==="_blank"&&n.rel.includes("noopener"))));
    await within("offers-"+area);
   }
   await page.reload();
   await page.getByRole("heading",{name:"Töcksfors",exact:true}).waitFor();
   assert.equal(await areaButtons.getByRole("button",{name:"Töcksfors",exact:true}).getAttribute("aria-pressed"),"true");
   await page.goto(root+"/");
   await page.getByTestId("home-compact-card").first().waitFor();
   await page.getByRole("button",{name:"Ukens tilbud",exact:true}).click();
   assert.equal(await page.evaluate(()=>document.activeElement.id),"ukens-tilbud");
   await page.evaluate(()=>window.scrollTo(0,0));
   const count=await page.getByTestId("home-compact-card").evaluateAll(cards=>cards.map(c=>Math.round(c.getBoundingClientRect().height)));
   console.log(width+"px compact card heights:",count);
   await page.getByRole("textbox",{name:"Søk etter vare eller merke"}).fill("Starbucks");
   await page.getByRole("button",{name:"Søk",exact:true}).click();
   await page.getByRole("button",{name:"Espresso Roast mot Espresso Roast"}).first().waitFor();
   await within("search");
   await page.getByRole("link",{name:/Se varegrupper/}).click();
   await page.waitForURL(url=>url.pathname==="/sammenligninger"&&url.searchParams.get("gruppesok")==="Starbucks");
   const groupSearch=page.getByRole("searchbox",{name:"Søk i varegrupper"});
   await groupSearch.waitFor();
   assert.equal(await groupSearch.inputValue(),"Starbucks");
   await groupSearch.fill("bacon");
   const baconCard=page.getByTestId("grocery-group-card").filter({has:page.getByRole("heading",{name:"Baconterninger",exact:true})});
   await baconCard.waitFor();
   await baconCard.getByText("Mangler grunnlag for besparelse",{exact:true}).waitFor();
   await within("groups");
   await page.goto(root+"/sok?q=Starbucks");
   await page.getByRole("button",{name:"Espresso Roast mot Espresso Roast"}).first().waitFor();
   await page.getByRole("button",{name:"Tøm søket",exact:true}).click();
   await page.waitForURL(url=>!url.searchParams.has("q"));
   assert.equal(await page.getByRole("textbox",{name:"Søk etter matvarer"}).inputValue(),"");
   await page.goto(root+"/sok?land=SE&kategori=coffee&q=Starbucks");
   await page.getByTestId("active-catalog-filters").waitFor();
   await page.getByRole("button",{name:"Fjern filtre",exact:true}).click();
   await page.waitForURL(url=>!url.searchParams.has("kategori")&&url.searchParams.get("q")==="Starbucks"&&url.searchParams.get("land")==="SE");
   await page.getByRole("button",{name:"Espresso Roast mot Espresso Roast"}).first().waitFor();
   assert.equal(await page.getByRole("textbox",{name:"Søk etter matvarer"}).inputValue(),"Starbucks");
   await page.goto(root+"/produkt/coffee-no");
   await page.getByRole("button",{name:"Legg i handleliste",exact:true}).waitFor();
   const more=page.getByText("Andre godkjente sammenligninger (1)",{exact:true});
   await more.waitFor();
   await more.click();
   await page.getByRole("link",{name:"Åpne denne varen"}).waitFor();
   assert.match(await page.getByRole("link",{name:"Åpne denne varen"}).getAttribute("href"),/coffee-se10$/);
   await within("detail");
   await page.getByRole("button",{name:"Legg i handleliste",exact:true}).click();
   await page.getByRole("button",{name:"Lagt til",exact:true}).waitFor();
   await page.getByRole("link",{name:"Handleliste",exact:true}).click();
   await page.getByRole("button",{name:"Flere pakker"}).waitFor();
   await page.getByRole("button",{name:"Flere pakker"}).click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")||"[]")[0]?.quantity===2);
   await page.reload();
   await page.getByRole("button",{name:"Flere pakker"}).waitFor();
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")));
   assert.equal(saved.length,1);assert.equal(saved[0].product_id,"coffee-no");assert.equal(saved[0].quantity,2);
   await within("shopping");
   const check=page.getByRole("checkbox",{name:/Handlet Espresso Roast/});
   const progress=page.getByTestId("shopping-progress");
   assert.equal(await check.isChecked(),false);
   await check.check();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")||"[]")[0]?.checked===true);
   await page.waitForFunction(()=>document.querySelector('[data-testid="shopping-progress"]')?.textContent==="1 av 1 handlet");
   await page.reload();
   await check.waitFor();
   assert.equal(await check.isChecked(),true);
   await within("shopping-checked");
   await page.getByRole("button",{name:"Skjul handlet",exact:true}).click();
   assert.equal(await check.count(),0);
   await page.getByText("Alle varer handlet!",{exact:true}).waitFor();
   await page.getByText("Handlet er skjult, men inngår fortsatt i totalprisen.",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Vis etter butikk",exact:true}).click();
   assert.equal(await check.count(),0);
   await page.getByRole("button",{name:"Vis alle varer",exact:true}).click();
   await check.waitFor();
   assert.equal(await check.isChecked(),true);
   await page.getByRole("button",{name:"Skjul handlet",exact:true}).click();
   await page.getByRole("button",{name:"Nullstill avkryssing",exact:true}).click();
   await check.waitFor();
   await page.waitForFunction(()=>{const rows=JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")||"[]");return rows.length===1&&rows[0].checked===false&&rows[0].quantity===2});
   assert.equal(await check.isChecked(),false);
   await page.getByRole("button",{name:"Vis vanlig liste",exact:true}).click();
   await page.reload();
   await check.waitFor();
   assert.equal(await check.isChecked(),false);
   await check.check();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")||"[]")[0]?.checked===true);
   await check.uncheck();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")||"[]")[0]?.checked===false);
   await check.check();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")||"[]")[0]?.checked===true);
   await page.getByRole("button",{name:"Flere pakker"}).click();
   await page.waitForFunction(()=>{const row=JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")||"[]")[0];return row?.quantity===3&&row.checked===false});
   assert.equal(await check.isChecked(),false);
   await page.getByRole("button",{name:/Fjern Espresso Roast/}).click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-ci-fixture-items")||"[]").length===0);
   assert.deepEqual(errors,[]);
   console.log(width+"px smoke passed: home, search, alternatives, add/increment/reload/remove");
  }catch(error){await page.screenshot({path:"mobile-smoke-results/"+width+"-failure.png",fullPage:true}).catch(()=>{});throw error}
  finally{await context.close()}
 }
 // Independently test a first-time guest, without touching authenticated fixture storage.
 const guestContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true,serviceWorkers:"block"});
 await guestContext.addInitScript(()=>{if(sessionStorage.getItem("grensekurven-ci-guest")===null)sessionStorage.setItem("grensekurven-ci-guest","1");});
 await guestContext.route("**/*",route=>route.request().url().startsWith(root+"/")?route.continue():route.abort());
 const guestPage=await guestContext.newPage();
 const guestErrors=[];
 guestPage.on("pageerror",e=>guestErrors.push(e.message));
 try{
  await guestPage.goto(root+"/");
  await guestPage.getByRole("heading",{name:"Grensekurven",exact:true}).waitFor();
  await guestPage.getByTestId("home-compact-card").first().waitFor();
  assert.equal(new URL(guestPage.url()).pathname,"/");
  await guestPage.screenshot({path:"mobile-smoke-results/390-guest-home.png",fullPage:true});
  await guestPage.getByRole("link",{name:/Tilbud og kundeaviser/}).click();
  await guestPage.waitForURL("**/tilbud");
  assert.equal(await guestPage.getByTestId("store-offer-link").count(),3);
  await guestPage.goto(root+"/");
  await guestPage.getByTestId("home-compact-card").first().waitFor();
  await guestPage.getByRole("textbox",{name:"Søk etter vare eller merke"}).fill("Starbucks");
  await guestPage.getByRole("button",{name:"Søk",exact:true}).click();
  await guestPage.getByRole("button",{name:"Espresso Roast mot Espresso Roast"}).first().waitFor();
  assert.equal(new URL(guestPage.url()).pathname,"/sok");
  await guestPage.goto(root+"/produkt/coffee-no");
  await guestPage.getByRole("button",{name:"Legg i handleliste",exact:true}).waitFor();
  assert.equal(new URL(guestPage.url()).pathname,"/produkt/coffee-no");
  await guestPage.getByRole("button",{name:"Legg i handleliste",exact:true}).click();
  await guestPage.getByRole("button",{name:"Lagt til",exact:true}).waitFor();
  await guestPage.goto(root+"/");
  const guestSummary=guestPage.getByTestId("home-list-summary");
  await guestSummary.getByText("1 vare i listen",{exact:true}).waitFor();
  await guestSummary.click();
  await guestPage.waitForURL("**/handleliste");
  const guestCheck=guestPage.getByRole("checkbox",{name:/Handlet Espresso Roast/});
  await guestCheck.waitFor();
  await guestCheck.check();
  await guestPage.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-guest-list-v1")||"[]")[0]?.checked===true);
  await guestPage.reload();
  await guestCheck.waitFor();
  assert.equal(await guestCheck.isChecked(),true);
  await guestPage.getByRole("button",{name:"Flere pakker"}).click();
  await guestPage.waitForFunction(()=>{const row=JSON.parse(localStorage.getItem("grensekurven-guest-list-v1")||"[]")[0];return row?.quantity===2&&row.checked===false});
  // Simulate a checked authenticated session in the same browser. No guest
  // data may be imported or shown in the private account automatically.
  const beforeSwitch=await guestPage.evaluate(()=>localStorage.getItem("grensekurven-guest-list-v1"));
  await guestPage.evaluate(()=>sessionStorage.setItem("grensekurven-ci-guest","0"));
  await guestPage.reload();
  await guestPage.getByText("Listen er tom",{exact:true}).waitFor();
  assert.equal(await guestPage.evaluate(()=>localStorage.getItem("grensekurven-guest-list-v1")),beforeSwitch);
  await guestPage.evaluate(()=>sessionStorage.setItem("grensekurven-ci-guest","1"));
  await guestPage.reload();
  await guestCheck.waitFor();
  assert.equal(await guestPage.evaluate(()=>localStorage.getItem("grensekurven-guest-list-v1")),beforeSwitch);
  await guestPage.getByRole("button",{name:/Fjern Espresso Roast/}).click();
  await guestPage.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-guest-list-v1")||"[]").length===0);
  // The compact front page button must use the same guest storage.
  await guestPage.goto(root+"/");
  const quick=guestPage.getByTestId("home-compact-card").first().getByRole("button",{name:/Legg til 1 pakke/});
  await quick.click();
  await guestPage.getByTestId("home-list-summary").getByText("1 vare i listen",{exact:true}).waitFor();
  await guestPage.getByTestId("home-list-summary").click();
  await guestPage.getByRole("checkbox",{name:/Handlet /}).waitFor();
  await guestPage.getByRole("button",{name:/Fjern /}).click();
  await guestPage.waitForFunction(()=>JSON.parse(localStorage.getItem("grensekurven-guest-list-v1")||"[]").length===0);
  for(const route of ["/admin","/pristest"]){
   await guestPage.goto(root+route);
   await guestPage.waitForURL(url=>url.pathname==="/login" && url.searchParams.get("returnTo")===route);
   await guestPage.getByRole("button",{name:"Logg inn",exact:true}).waitFor();
  }
  const privacy=await guestPage.evaluate(()=>({
   attempted:sessionStorage.getItem("grensekurven-ci-private-attempt"),
   items:localStorage.getItem("grensekurven-ci-fixture-items")
  }));
  assert.deepEqual(privacy,{attempted:null,items:null});
  assert.deepEqual(guestErrors,[]);
  console.log("390px guest smoke passed: public browsing, local guest checklist, private route protection, no private reads or writes");
 }catch(error){
  await guestPage.screenshot({path:"mobile-smoke-results/390-guest-failure.png",fullPage:true}).catch(()=>{});
  throw error;
 }finally{await guestContext.close()}
}finally{await browser.close()}
