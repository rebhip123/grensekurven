# Priority gaps: meat, butter, Twist — 2026-12-11
Read-only owner CSV review (Products_export (20).csv, PriceObservations_export (16).csv). Public retailer pages inspected on Dec 11; web retrieval dates vary. All below are review candidates, not production import rows. Do not invent GTIN or refresh confirmed_at from a search snippet. No exact identity merge of generic placeholders.

## Lean beef mince — different composition matters
- NO Oda Vår Laveste Pris 400 g, nominal 5%: 75.50 NOK (188.75/kg); 94% beef, water, salt, measured label fat 4.7%. https://oda.com/no/products/63589-var-laveste-pris-karbonadedeig-av-storfe-5/
- NO Oda Gilde 400 g, 5%, beef only: 102.50 NOK (256.25/kg). https://oda.com/no/products/70184-gilde-karbonadedeig-100-storfe-uten-salt-og-vann-5/
- SE Mathem Garant Nötfärs 5%, 500 g, 92.95 SEK (185.90/kg), lean beef. https://www.mathem.se/se/products/33234-garant-notfars-5/
- Existing SE candidate 6af15452919441aaefff2bb8, Garant 500g barcode 7340045509933; verify barcode before linking Mathem source. Existing Willys 84.90 observation 6af154522c3b0d386e16e6a0 dated Dec 3, no longer fresh Dec 11. Generic NO 6add03cda702c50eac13d63a has no brand/GTIN; preserve, do not assign either Oda identity. Two SE loose-weight local records 6ae96abf89ed8eeeeb1c0828 and 6ae819d48d75b325268034d2 have no fresh offer. At illustrative FX 0.9581, SE 178.11 NOK/kg, ~6% below cheaper added-water NO, ~30% below pure-beef NO. Keep these distinctions visible; no broad 30% savings claim.

## Twist — seasonal candidate
- MaxiMat Svinesund 490g Marabou 59.95 SEK (122.35 SEK/kg), existing product 6b163df272ae8f61a58947e9 and observation 6b163df21aac56a7134abc9d, export valid to Dec 20. https://www.maximatsvinesund.se/ukens-tilbud?page=1
- Oda Freia Twist 300g 49.90 NOK (166.33/kg), limit 10, through Dec 13 or stock. https://oda.com/no/products/65713-freia-freia-twist/
- Oda 490g Freia 79.90 NOK explicitly unavailable; do not use as payable comparator. https://oda.com/no/products/252-freia-twist-stor-pose-partivare/
- NO export Twist Brødpinner 6ae1829f5510754a93d43036 is breadsticks, not confectionery. Need new exact NO product record, confirm assortment differences; compare similar chocolate mix per kg, not exact SKU. At historical FX, ~117.22 NOK/kg Swedish, ~30% below Norwegian limited offer; about 24 NOK per 490g equivalent. Do not insert limited offer as ordinary price.

## Butter — do not promote when Norway cheaper
- NO Tine Ekte meierismør 500g 45.50 NOK, max 3 at reduced price, then regular 61.40. No explicit end date on inspected page. 82% fat. https://oda.com/no/products/130-tine-ekte-meierismor/
- SE Arla salted butter 82%, 500g 49 SEK through Dec 12 or stock, former 58.95 SEK. https://www.mathem.se/se/products/9246-svenskt-smor-fran-arla-smor-normalsaltat-82/
- Existing NO Tine Setertype 500g 6ae576f3008310ea9e36dc15 is a different variant; don't use its 89 NOK price as sole reference. No exact Arla butter row found in scoped export. At historical FX, 49 SEK is 46.95 NOK vs 45.50 NO offer. No savings promotion; verify conditions and end date before use. Margarine remains separate.

## Pork
- NO Grilstad plain fresh variable-weight tenderloin, 155.80 NOK/kg, estimated 77.90 for ca 500g. https://oda.com/no/products/59489-grilstad-indrefilet-av-svin/
- NO Strøm-Larsen trimmed fresh variable-weight 266.78 NOK/kg; not cheapest reference. https://oda.com/no/products/32448-strom-larsen-as-svin-indrefilet-renskjaert/
- SE Scan trimmed variable-weight tenderloin 208 SEK/kg on retrieved page, older crawl; not a verified current border price. https://www.mathem.se/se/products/3196-scan-flaskfile-putsad/
- Existing SE Danish Crown frozen tenderloin 6adedeb8fdd13aa8acf42439, 6addf2a70bac1ab660d132c5 lack fresh local price. Fresh vs frozen explicitly distinguish. Do not manufacture saving from premium NO reference.
- Svinesund fresh Danish Crown skinkestek 59.95 SEK/kg, existing product 6adedebcee969ed94ad33067 / observation 6b163df21aac56a7134abca1; NO matching bone/skin/cut details missing. Not cooked ham, not ribbe or tenderloin.

## Important local coffee correction
Nordby Supermarket page currently shows Löfbergs filter coffee various flavours 450g 49.95 SEK, max 6 packs per household, through Dec 13. https://www.nordbysupermarket.se/ukens-tilbud
Existing SE variant group 6b03c9531e0c3518a474a8c5 / observation 6b163deeb379e39c78c7e520 lacks max_packages and conditions in export. Earlier review had a different limit; recheck at application. Keep excluded from ordinary comparison; stage correction with max 6, household condition and various flavours. No assumption that Kharisma or Mellanrost is specifically stocked. Current NO offers in earlier audit 95.12/99.20 NOK max 10; compare conditional only after recheck. Local coffee is priority for a separate conditional offer display.
No live changes, imports, new groups, credits, merges or publication. Existing 973 products, 115 reviewed group IDs and 17 groups unchanged. Source review, not new code/tests.
