# Mobile acceptance check – 2026-12-09
Owner-provided Base44 read-back: three additional image-only updates succeeded:
- NO Coca-Cola 10×330 ml 6b1301d9b52c2dee241cdab8
- SE Melange Original 500 g 6af15455262933aa958af54f (Norwegian packaging text explicitly noted)
- NO Pepsi Max 4×1.5 L 6b1301cd2a5d16d0b3f89c34 (exact saved URL not included in report)
All previously empty, CC BY-SA 3.0, attribution openfoodfacts-contributors per Open Food Facts. No barcode, price, match, other image or publication changes reported. Seven image-only updates in total since Products_export (15).csv; derived count 400/973 with image field, not fresh audit. Defer Ahlgrens load failures and Coca-Cola 6×330 ml absent from OFF. Do not repeat.
Original repository rebhip123/grensekurven, PR #40 draft, branch review/mobile-compact-20261208 stacked on feature/cola-pakninger-20261208 (#39). At head e1213783f113a40c4d930dde66366b3621d0445c all three workflows completed successfully. This document is subsequent docs-only commit. No merging/publishing authorized.
## Preview acceptance
Use only isolated original-app branch preview with test data, not a live build or test-app repo. If preview requires branch import that would overwrite live work, stop. Confirm branch/commit, preview uses isolated test data, and scheduled sync remains inactive. No database imports, new records, price sync or published changes.
At 375–390px viewport:
1. Home: no horizontal page overflow; weekly offers, comparisons and category links usable. First useful comparison and clear add action without excessive scrolling. Images retain proportions; generic illustrations recognizable and labelled. No clipping of price/pack.
2. Search Coca-Cola and Pepsi Max: categories, spelling, results; open product and back retains query, filters and reasonable scroll position. Compare country, package and unit price without confusing NOK and SEK.
3. Cola packs: switch variant; cheapest per liter only within actual eligible displayed products, correct variant and package, no misleading multibuy/member/expired price; pant and conditions accessible.
4. Add one ordinary Swedish package to shopping list, increment/decrement, remove, refresh persists in test environment only. No duplicate or wrong product on direct add.
5. Category shortcuts (coffee, meat, baby): open and back; no products vanish due to UI.
6. Product detail: ordinary price concise, full price and terms accessible; conditional and weight-based rows not simplified incorrectly; image credit accessible. Check missing/failing image fallback.
Report pass/fail/not tested for each, screenshots of home and cola/detail/search at mobile width, exact blocker and reproduction if any. Do not change code/data to make tests pass; no merge or publish. Real-device visual test, current live database availability and deploy permissions remain unverified.
